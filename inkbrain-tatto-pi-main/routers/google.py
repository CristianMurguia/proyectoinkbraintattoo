# routers/google.py
# Inicio de sesión con Google (OpenID Connect, flujo "Authorization Code" con PKCE).
#
#   1. /auth/google/iniciar   -> redirige a Google con state, nonce y code_challenge. Los valores
#                                secretos viajan en una cookie HttpOnly firmada, solo para esta API.
#   2. Google -> /auth/google/callback?code&state  -> se comprueba state, se canjea el código por un
#                                id_token (con el client_secret, que nunca llega al navegador) y se
#                                verifica: firma RSA con las claves públicas de Google, emisor,
#                                audiencia, vigencia, nonce y que el correo esté verificado.
#   3. Se vuelve al frontend con un código de un solo uso (60 s) en el fragmento (#google=...),
#      que el frontend canjea en /auth/google/canjear por la sesión (o por el paso del segundo factor).
import base64
import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import jwt
import requests
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from database import get_db_connection
from routers.usuarios import _entrar
from services.firmas import sesiones
from services import limites
from services.seguridad import contrasena_inutilizable, hash_token, origen_permitido

router = APIRouter(prefix="/auth/google", tags=["Inicio de sesión con Google"])

CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
API_URL_PUBLICA = os.getenv("API_URL_PUBLICA", "http://localhost:8000").rstrip("/")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").split(",")[0].rstrip("/")
REDIRECT_URI = f"{API_URL_PUBLICA}/auth/google/callback"

# Direcciones de Google (se pueden cambiar solo para las pruebas automáticas)
URL_AUTORIZACION = os.getenv("GOOGLE_AUTH_URL", "https://accounts.google.com/o/oauth2/v2/auth")
URL_TOKEN = os.getenv("GOOGLE_TOKEN_URL", "https://oauth2.googleapis.com/token")
URL_CLAVES = os.getenv("GOOGLE_JWKS_URL", "https://www.googleapis.com/oauth2/v3/certs")
EMISORES = tuple(os.getenv("GOOGLE_ISSUERS", "https://accounts.google.com,accounts.google.com").split(","))

COOKIE = "inkbrain_google"
MINUTOS_COOKIE = 10
SEGUNDOS_CANJE = 60
_claves_google = jwt.PyJWKClient(URL_CLAVES, cache_keys=True, lifespan=3600, timeout=10)


def disponible() -> bool:
    return bool(CLIENT_ID and CLIENT_SECRET)


def _b64url(datos: bytes) -> str:
    return base64.urlsafe_b64encode(datos).rstrip(b"=").decode("ascii")


def _volver_con_error(codigo: str) -> RedirectResponse:
    respuesta = RedirectResponse(f"{FRONTEND_URL}/?{urlencode({'google_error': codigo})}", status_code=302)
    respuesta.delete_cookie(COOKIE, path="/auth/google")
    return respuesta


@router.get("/disponible")
def google_disponible():
    """El frontend solo muestra el botón si el estudio configuró las credenciales de Google."""
    return {"disponible": disponible()}


@router.get("/iniciar")
def iniciar():
    if not disponible():
        return _volver_con_error("no_configurado")
    state, nonce, verificador = secrets.token_urlsafe(24), secrets.token_urlsafe(24), secrets.token_urlsafe(48)
    desafio_pkce = _b64url(hashlib.sha256(verificador.encode("ascii")).digest())
    ahora = datetime.now(timezone.utc)
    cookie = jwt.encode(
        {"state": state, "nonce": nonce, "verificador": verificador, "alcance": "google_estado",
         "iat": ahora, "exp": ahora + timedelta(minutes=MINUTOS_COOKIE)},
        sesiones().privada, algorithm="EdDSA",
    )
    parametros = {
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "response_type": "code",
        "scope": "openid email profile",
        "state": state,
        "nonce": nonce,
        "code_challenge": desafio_pkce,
        "code_challenge_method": "S256",
        "prompt": "select_account",
    }
    respuesta = RedirectResponse(f"{URL_AUTORIZACION}?{urlencode(parametros)}", status_code=302)
    respuesta.set_cookie(
        COOKIE, cookie, max_age=MINUTOS_COOKIE * 60, path="/auth/google", httponly=True,
        # Lax (no Strict): la cookie debe llegar cuando Google redirige de vuelta a esta API
        secure=API_URL_PUBLICA.startswith("https://"), samesite="lax",
    )
    return respuesta


def _verificar_id_token(id_token: str, nonce: str) -> dict:
    clave = _claves_google.get_signing_key_from_jwt(id_token).key
    datos = jwt.decode(
        id_token, clave, algorithms=["RS256"], audience=CLIENT_ID, issuer=EMISORES,
        options={"require": ["iss", "aud", "exp", "iat", "sub"]}, leeway=30,
    )
    if not secrets.compare_digest(str(datos.get("nonce", "")), nonce):
        raise jwt.InvalidTokenError("nonce distinto")
    if datos.get("email_verified") is not True or not datos.get("email"):
        raise jwt.InvalidTokenError("correo sin verificar")
    return datos


def _vincular_cuenta(cursor, datos: dict) -> dict | str:
    """La cuenta de InkBrain para esa cuenta de Google (la crea como cliente si no existe), o un código de error."""
    sub, email = str(datos["sub"]), datos["email"].strip().lower()
    nombre = " ".join(str(datos.get("name") or email.split("@")[0]).split())[:80]
    cursor.execute(
        "SELECT id, nombre, email, rol, activo, google_sub FROM usuarios WHERE google_sub = %s OR LOWER(email) = %s "
        "ORDER BY (google_sub = %s) DESC NULLS LAST LIMIT 1 FOR UPDATE;",
        (sub, email, sub),
    )
    usuario = cursor.fetchone()
    if usuario and usuario["google_sub"] and usuario["google_sub"] != sub:
        return "otra_cuenta_google"
    if usuario and not usuario["activo"]:
        return "cuenta_de_baja"
    if usuario:
        # Google ya comprobó que el correo es suyo: queda confirmado. Si la cuenta nunca se había
        # confirmado (o era una invitación sin aceptar), su contraseña anterior deja de servir, porque
        # pudo elegirla alguien que no era el dueño del correo.
        cursor.execute(
            """
            UPDATE usuarios
            SET google_sub = %s,
                password_hash = CASE WHEN email_verificado AND NOT invitacion_pendiente THEN password_hash ELSE %s END,
                email_verificado = TRUE, invitacion_pendiente = FALSE,
                verificacion_token_hash = NULL, verificacion_expira = NULL
            WHERE id = %s RETURNING id, nombre, email, rol;
            """,
            (sub, contrasena_inutilizable(), usuario["id"]),
        )
        return cursor.fetchone()
    cursor.execute(
        """
        INSERT INTO usuarios (nombre, email, password_hash, rol, email_verificado, google_sub)
        VALUES (%s, %s, %s, 'cliente', TRUE, %s) RETURNING id, nombre, email, rol;
        """,
        (nombre or "Cliente", email, contrasena_inutilizable(), sub),
    )
    return cursor.fetchone()


@router.get("/callback")
def callback(request: Request, code: str | None = None, state: str | None = None, error: str | None = None):
    if error:
        return _volver_con_error("cancelado")
    try:
        guardado = jwt.decode(request.cookies.get(COOKIE, ""), sesiones().publica, algorithms=["EdDSA"])
    except jwt.PyJWTError:
        return _volver_con_error("sesion_vencida")
    if guardado.get("alcance") != "google_estado" or not state or not code or not secrets.compare_digest(state, guardado["state"]):
        return _volver_con_error("sesion_vencida")

    try:
        r = requests.post(URL_TOKEN, timeout=15, data={
            "code": code, "client_id": CLIENT_ID, "client_secret": CLIENT_SECRET,
            "redirect_uri": REDIRECT_URI, "grant_type": "authorization_code", "code_verifier": guardado["verificador"],
        })
        if r.status_code != 200 or "id_token" not in r.json():
            print(f"[GOOGLE] Google rechazó el código: {r.status_code} {r.text[:200]}", flush=True)
            return _volver_con_error("google_rechazo")
        datos = _verificar_id_token(r.json()["id_token"], guardado["nonce"])
    except (requests.RequestException, ValueError, jwt.PyJWTError) as e:
        print(f"[GOOGLE] id_token no válido: {e}", flush=True)
        return _volver_con_error("token_invalido")

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        usuario = _vincular_cuenta(cursor, datos)
        if isinstance(usuario, str):
            conn.rollback()
            return _volver_con_error(usuario)
        canje = secrets.token_urlsafe(32)
        cursor.execute(
            "UPDATE usuarios SET google_canje_hash = %s, google_canje_expira = NOW() + %s * INTERVAL '1 second' WHERE id = %s;",
            (hash_token(canje), SEGUNDOS_CANJE, usuario["id"]),
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()
    # En el fragmento (#): el navegador no lo envía a ningún servidor ni queda en los registros
    respuesta = RedirectResponse(f"{FRONTEND_URL}/#{urlencode({'google': canje})}", status_code=302)
    respuesta.delete_cookie(COOKIE, path="/auth/google")
    return respuesta


class PeticionCanje(BaseModel):
    codigo: str = Field(min_length=20, max_length=200)


@router.post("/canjear")
def canjear(peticion: PeticionCanje, request: Request, respuesta_http: Response, _: None = Depends(origen_permitido)):
    """Cambia el código de un solo uso por la sesión (o por el paso del segundo factor, si lo tiene)."""
    ip = limites.ip_de(request)
    limites.comprobar((limites.ENLACES_IP, ip))
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            UPDATE usuarios SET google_canje_hash = NULL, google_canje_expira = NULL
            WHERE google_canje_hash = %s AND google_canje_expira > NOW() AND activo
            RETURNING id, nombre, email, rol;
            """,
            (hash_token(peticion.codigo),),
        )
        usuario = cursor.fetchone()
        if not usuario:
            limites.anotar((limites.ENLACES_IP, ip))
            raise HTTPException(status_code=400, detail="El inicio de sesión con Google venció. Inténtalo de nuevo.")
        resultado = _entrar(cursor, usuario, respuesta_http)
        conn.commit()
        return resultado
    finally:
        cursor.close()
        conn.close()
