# services/seguridad.py
# Contraseñas (bcrypt), sesiones (JWT) y dependencias para proteger endpoints.
import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from database import get_db_connection
from services.firmas import sesiones

# Los tokens se firman con Ed25519 (firma digital): ver services/firmas.py
JWT_ALGORITMO = "EdDSA"
HORAS_SESION = int(os.getenv("HORAS_SESION", "8"))
HORAS_VALIDEZ_ENLACE = 24  # Se aplica en SQL (NOW() + INTERVAL) para usar el reloj de la BD
HORAS_VALIDEZ_INVITACION = 72

NOMBRES_ROL = {"cliente": "clientes", "tatuador": "tatuadores", "admin": "el administrador"}


def error_con_codigo(status: int, codigo: str, mensaje: str) -> HTTPException:
    """Error que el frontend distingue por 'codigo' (p. ej. correo sin confirmar vs. cuenta dada de baja)."""
    return HTTPException(status_code=status, detail={"codigo": codigo, "mensaje": mensaje})


def correo_sin_confirmar() -> HTTPException:
    return error_con_codigo(403, "correo_sin_confirmar", "Confirma tu correo para entrar. Revisa tu bandeja de entrada o pide un enlace nuevo.")


def cuenta_de_baja() -> HTTPException:
    return error_con_codigo(403, "cuenta_de_baja", "Tu cuenta fue dada de baja. Si crees que es un error, contacta al estudio.")

# Las citas se guardan con la hora local del estudio (sin zona). Para saber si una fecha ya pasó
# se compara contra la hora actual en esa zona, sin depender de la zona del servidor (Render usa UTC).
ZONA_ESTUDIO = ZoneInfo(os.getenv("ZONA_HORARIA", "America/Mexico_City"))


def ahora_estudio() -> datetime:
    return datetime.now(ZONA_ESTUDIO).replace(tzinfo=None)


def a_hora_estudio(fecha: datetime) -> datetime:
    """Quita la zona a una fecha de la BD (si la trae) llevándola antes a la hora del estudio."""
    if fecha.tzinfo is not None:
        return fecha.astimezone(ZONA_ESTUDIO).replace(tzinfo=None)
    return fecha



def validar_contrasena(valor: str) -> str:
    """Reglas para contraseñas nuevas (registro y activación de invitaciones)."""
    if len(valor) < 8:
        raise ValueError("La contraseña debe tener al menos 8 caracteres.")
    # bcrypt solo usa los primeros 72 bytes
    if len(valor.encode("utf-8")) > 72:
        raise ValueError("La contraseña es demasiado larga (máximo 72 caracteres).")
    if valor.isdigit() or valor.isalpha():
        raise ValueError("La contraseña debe combinar letras y números.")
    return valor


def contrasena_inutilizable() -> str:
    """Hash de una contraseña aleatoria que nadie conoce: para cuentas invitadas que aún no eligen la suya."""
    return hashear_contrasena(secrets.token_urlsafe(32))


def hashear_contrasena(contrasena: str) -> str:
    return bcrypt.hashpw(contrasena.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


# Hash de relleno: cuando el correo no existe también se ejecuta bcrypt, para que el tiempo de
# respuesta no revele qué correos tienen cuenta.
_HASH_DE_RELLENO = bcrypt.hashpw(b"inkbrain", bcrypt.gensalt()).decode("utf-8")


def verificar_contrasena(contrasena: str, guardada: str | None) -> bool:
    """Compara contra el hash bcrypt guardado. Cualquier otro formato se rechaza."""
    if not guardada or not guardada.startswith(("$2a$", "$2b$", "$2y$")):
        guardada = _HASH_DE_RELLENO
        valida = False
    else:
        valida = True
    try:
        return bcrypt.checkpw(contrasena.encode("utf-8"), guardada.encode("utf-8")) and valida
    except ValueError:
        return False


def nuevo_token_verificacion() -> tuple[str, str]:
    """Token para el enlace del correo. En la BD solo se guarda su hash."""
    token = secrets.token_urlsafe(32)
    return token, hash_token(token)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


# Alcance del token: "sesion" da acceso a la app. "mfa" (tras la contraseña, falta el código) y
# "configurar_mfa" (administrador que aún no activa su segundo factor) solo sirven para terminar
# de entrar: el resto de la API los rechaza.
ALCANCE_SESION = "sesion"
ALCANCE_MFA = "mfa"
ALCANCE_CONFIGURAR_MFA = "configurar_mfa"
MINUTOS_DESAFIO = {ALCANCE_MFA: 5, ALCANCE_CONFIGURAR_MFA: 15}


def _crear_token(usuario: dict, alcance: str, duracion: timedelta, csrf: str | None = None) -> str:
    ahora = datetime.now(timezone.utc)
    datos = {
        "sub": str(usuario["id"]),
        "rol": str(usuario["rol"]).lower(),
        "alcance": alcance,
        "iat": ahora,
        "exp": ahora + duracion,
    }
    if csrf:
        datos["csrf"] = csrf
    return jwt.encode(datos, sesiones().privada, algorithm=JWT_ALGORITMO, headers={"kid": sesiones().kid})


def crear_token_sesion(usuario: dict, csrf: str | None = None) -> str:
    return _crear_token(usuario, ALCANCE_SESION, timedelta(hours=HORAS_SESION), csrf)


def crear_token_desafio(usuario: dict, alcance: str) -> str:
    return _crear_token(usuario, alcance, timedelta(minutes=MINUTOS_DESAFIO[alcance]))


def leer_token(token: str, alcances: tuple[str, ...]) -> dict | None:
    """Los datos del token si la firma es válida, no venció y su alcance es uno de los pedidos."""
    try:
        datos = jwt.decode(token, sesiones().publica, algorithms=[JWT_ALGORITMO])
    except jwt.PyJWTError:
        return None
    # Los tokens emitidos antes del segundo factor no traen alcance: eran sesiones normales
    return datos if datos.get("alcance", ALCANCE_SESION) in alcances else None


def usuario_publico(usuario: dict) -> dict:
    return {
        "id": str(usuario["id"]),
        "nombre": usuario["nombre"],
        "email": usuario["email"],
        "rol": str(usuario["rol"]).lower(),
        "mfa_activo": bool(usuario.get("mfa_activo")),
    }


_bearer = HTTPBearer(auto_error=False)

# --- Sesión en cookie + protección CSRF ------------------------------------------------------------
# El navegador guarda la sesión en una cookie HttpOnly (el JavaScript de la página no la puede leer,
# así un XSS no puede robarla), Secure (solo por HTTPS) y SameSite=Strict (no se envía en peticiones
# que empiezan en otro sitio). El frontend llama a la API por /api/* desde su mismo dominio.
#
# CSRF: "doble envío firmado". Al iniciar sesión se crea un token aleatorio que va (1) dentro del JWT
# firmado de la cookie de sesión y (2) en una cookie legible por el frontend. En cada petición que
# cambia datos (POST, PATCH, PUT, DELETE) el frontend lo copia en la cabecera X-CSRF-Token y el
# servidor comprueba que coincide con el del JWT. Otro sitio no puede leerlo ni poner esa cabecera.
# Además se rechaza cualquier Origin que no sea el del frontend.
#
# Los clientes que no son navegador (scripts, pruebas) pueden seguir usando "Authorization: Bearer":
# esa cabecera nunca la agrega el navegador por su cuenta, así que no necesita token CSRF.
COOKIE_SESION = "inkbrain_sesion"
COOKIE_CSRF = "inkbrain_csrf"
CABECERA_CSRF = "X-CSRF-Token"
COOKIES_SEGURAS = os.getenv("COOKIES_SEGURAS", "1") != "0"
RUTA_COOKIE_SESION = os.getenv("RUTA_COOKIE_SESION", "/api")
METODOS_SEGUROS = {"GET", "HEAD", "OPTIONS"}
ORIGENES_PERMITIDOS = {o.strip().rstrip("/") for o in os.getenv("FRONTEND_URL", "http://localhost:5173").split(",") if o.strip()}


def nuevo_token_csrf() -> str:
    return secrets.token_urlsafe(32)


def poner_cookies_sesion(respuesta: Response, token: str, csrf: str) -> None:
    duracion = HORAS_SESION * 3600
    respuesta.set_cookie(COOKIE_SESION, token, max_age=duracion, path=RUTA_COOKIE_SESION,
                         httponly=True, secure=COOKIES_SEGURAS, samesite="strict")
    # Legible por el frontend (no HttpOnly) para copiarla en la cabecera; sola no sirve de nada
    respuesta.set_cookie(COOKIE_CSRF, csrf, max_age=duracion, path="/",
                         httponly=False, secure=COOKIES_SEGURAS, samesite="strict")


def borrar_cookies_sesion(respuesta: Response) -> None:
    respuesta.delete_cookie(COOKIE_SESION, path=RUTA_COOKIE_SESION, httponly=True, secure=COOKIES_SEGURAS, samesite="strict")
    respuesta.delete_cookie(COOKIE_CSRF, path="/", secure=COOKIES_SEGURAS, samesite="strict")


def _error_csrf() -> HTTPException:
    return error_con_codigo(403, "csrf_invalido", "La solicitud no pasó la verificación de seguridad. Recarga la página e inténtalo de nuevo.")


def _token_de_la_peticion(request: Request, credenciales: HTTPAuthorizationCredentials | None) -> tuple[str | None, bool]:
    """(token, viene_de_cookie)."""
    if credenciales:
        return credenciales.credentials, False
    return request.cookies.get(COOKIE_SESION), True


def origen_permitido(request: Request) -> None:
    """Para los endpoints que abren sesión: rechaza peticiones que vienen de otra página (login CSRF)."""
    origen = request.headers.get("origin")
    if origen and origen.rstrip("/") not in ORIGENES_PERMITIDOS:
        raise _error_csrf()


def _comprobar_csrf(request: Request, datos: dict) -> None:
    if request.method in METODOS_SEGUROS:
        return
    origen_permitido(request)
    enviado, esperado = request.headers.get(CABECERA_CSRF, ""), datos.get("csrf") or ""
    if not esperado or not secrets.compare_digest(enviado, esperado):
        raise _error_csrf()

_NO_AUTORIZADO = HTTPException(
    status_code=401,
    detail="Inicia sesión para continuar.",
    headers={"WWW-Authenticate": "Bearer"},
)


def _usuario_del_token(request: Request, credenciales: HTTPAuthorizationCredentials | None, alcances: tuple[str, ...]) -> dict:
    """
    Valida el token (de la cookie o de la cabecera Authorization) y vuelve a leer al usuario de la BD,
    así una cuenta borrada, dada de baja o sin correo confirmado deja de tener acceso aunque su token
    siga vigente. Con la cookie, las peticiones que cambian datos deben traer el token CSRF.
    """
    token, de_cookie = _token_de_la_peticion(request, credenciales)
    datos = leer_token(token, alcances) if token else None
    if not datos:
        raise _NO_AUTORIZADO
    if de_cookie:
        _comprobar_csrf(request, datos)

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, nombre, email, rol, email_verificado, activo, mfa_activo FROM usuarios WHERE id::text = %s;",
            (datos.get("sub"),),
        )
        usuario = cursor.fetchone()
    finally:
        cursor.close()
        conn.close()

    if not usuario:
        raise _NO_AUTORIZADO
    if not usuario["activo"]:
        raise cuenta_de_baja()
    if not usuario["email_verificado"]:
        raise correo_sin_confirmar()
    # Un administrador sin segundo factor no puede usar la app: primero debe activarlo
    if alcances == (ALCANCE_SESION,) and str(usuario["rol"]).lower() == "admin" and not usuario["mfa_activo"]:
        raise error_con_codigo(403, "mfa_obligatorio", "El administrador debe activar la verificación en dos pasos.")
    return {**usuario_publico(usuario), "alcance": datos.get("alcance", ALCANCE_SESION)}


def usuario_actual(request: Request, credenciales: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    """Dependencia para endpoints protegidos: solo acepta tokens de sesión completa."""
    return _usuario_del_token(request, credenciales, (ALCANCE_SESION,))


def usuario_configurando_mfa(request: Request, credenciales: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    """Para activar el segundo factor: con sesión completa o con el token del administrador que aún no lo tiene."""
    return _usuario_del_token(request, credenciales, (ALCANCE_SESION, ALCANCE_CONFIGURAR_MFA))


def requiere_rol(*roles: str):
    def dependencia(usuario: dict = Depends(usuario_actual)) -> dict:
        if usuario["rol"] not in roles:
            nombres = " o ".join(NOMBRES_ROL.get(r, r) for r in roles)
            raise HTTPException(status_code=403, detail=f"Esta sección es solo para {nombres}.")
        return usuario
    return dependencia
