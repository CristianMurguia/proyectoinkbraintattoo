# services/seguridad.py
# Contraseñas (bcrypt), sesiones (JWT) y dependencias para proteger endpoints.
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from database import get_db_connection

JWT_ALGORITMO = "HS256"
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

JWT_SECRET = os.getenv("JWT_SECRET")
if not JWT_SECRET:
    # Sin secreto fijo las sesiones se invalidan al reiniciar el servidor. Sirve para desarrollo,
    # pero en Render hay que definir JWT_SECRET.
    JWT_SECRET = secrets.token_urlsafe(48)
    print("AVISO: JWT_SECRET no está definido; se generó uno temporal. Defínelo en el archivo .env.")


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


def verificar_contrasena(contrasena: str, guardada: str | None) -> tuple[bool, bool]:
    """
    Devuelve (es_correcta, hay_que_rehashear). Las cuentas creadas antes de este cambio guardaron
    la contraseña en texto plano: se aceptan una vez y se convierten a bcrypt en ese mismo login.
    """
    if not guardada:
        return False, False
    if guardada.startswith(("$2a$", "$2b$", "$2y$")):
        try:
            return bcrypt.checkpw(contrasena.encode("utf-8"), guardada.encode("utf-8")), False
        except ValueError:
            return False, False
    correcta = hmac.compare_digest(contrasena.encode("utf-8"), guardada.encode("utf-8"))
    return correcta, correcta


def nuevo_token_verificacion() -> tuple[str, str]:
    """Token para el enlace del correo. En la BD solo se guarda su hash."""
    token = secrets.token_urlsafe(32)
    return token, hash_token(token)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def crear_token_sesion(usuario: dict) -> str:
    ahora = datetime.now(timezone.utc)
    datos = {
        "sub": str(usuario["id"]),
        "rol": str(usuario["rol"]).lower(),
        "iat": ahora,
        "exp": ahora + timedelta(hours=HORAS_SESION),
    }
    return jwt.encode(datos, JWT_SECRET, algorithm=JWT_ALGORITMO)


def usuario_publico(usuario: dict) -> dict:
    return {
        "id": str(usuario["id"]),
        "nombre": usuario["nombre"],
        "email": usuario["email"],
        "rol": str(usuario["rol"]).lower(),
    }


_bearer = HTTPBearer(auto_error=False)

_NO_AUTORIZADO = HTTPException(
    status_code=401,
    detail="Inicia sesión para continuar.",
    headers={"WWW-Authenticate": "Bearer"},
)


def usuario_actual(credenciales: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> dict:
    """
    Dependencia para endpoints protegidos: valida el token y vuelve a leer al usuario de la BD,
    así una cuenta borrada, dada de baja o sin correo confirmado deja de tener acceso aunque su token siga vigente.
    """
    if not credenciales:
        raise _NO_AUTORIZADO
    try:
        datos = jwt.decode(credenciales.credentials, JWT_SECRET, algorithms=[JWT_ALGORITMO])
    except jwt.PyJWTError:
        raise _NO_AUTORIZADO

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, nombre, email, rol, email_verificado, activo FROM usuarios WHERE id::text = %s;",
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
    return usuario_publico(usuario)


def requiere_rol(*roles: str):
    def dependencia(usuario: dict = Depends(usuario_actual)) -> dict:
        if usuario["rol"] not in roles:
            nombres = " o ".join(NOMBRES_ROL.get(r, r) for r in roles)
            raise HTTPException(status_code=403, detail=f"Esta sección es solo para {nombres}.")
        return usuario
    return dependencia
