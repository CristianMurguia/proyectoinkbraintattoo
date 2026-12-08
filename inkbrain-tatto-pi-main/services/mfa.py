# services/mfa.py
# Segundo factor de autenticación: códigos TOTP de 6 dígitos (RFC 6238), los que generan
# Google Authenticator, Microsoft Authenticator, Authy, 1Password, etc.
#
# - El secreto se crea en el servidor y se guarda cifrado (AES-256-GCM, services/cifrado.py).
# - Cada código sirve una sola vez: se guarda el último intervalo usado y no se acepta uno igual o anterior.
# - Se aceptan el intervalo actual y el anterior/siguiente (±30 s) por si el reloj del teléfono va desfasado.
# - Los códigos de respaldo (para cuando se pierde el teléfono) se guardan como hash SHA-256 y se borran al usarse.
import base64
import hashlib
import hmac
import io
import json
import secrets
import struct
import time
from urllib.parse import quote, urlencode

import segno

EMISOR = "InkBrain Tattoo"
PERIODO = 30
DIGITOS = 6
VENTANA = 1
TOTAL_RESPALDO = 8
ALFABETO_RESPALDO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # sin 0/O ni 1/I para no confundirlos


def nuevo_secreto() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii")


def _codigo(secreto: str, paso: int) -> str:
    clave = base64.b32decode(secreto)
    digest = hmac.new(clave, struct.pack(">Q", paso), hashlib.sha1).digest()
    desplazamiento = digest[-1] & 0x0F
    numero = struct.unpack(">I", digest[desplazamiento:desplazamiento + 4])[0] & 0x7FFFFFFF
    return str(numero % 10 ** DIGITOS).zfill(DIGITOS)


def paso_actual(ahora: float | None = None) -> int:
    return int((time.time() if ahora is None else ahora) // PERIODO)


def verificar_totp(secreto: str, codigo: str, ultimo_paso_usado: int, ahora: float | None = None) -> int | None:
    """El intervalo del código si es válido y no se usó antes; si no, None."""
    codigo = "".join(codigo.split())
    if len(codigo) != DIGITOS or not codigo.isdigit():
        return None
    actual = paso_actual(ahora)
    for paso in range(actual - VENTANA, actual + VENTANA + 1):
        if paso > ultimo_paso_usado and hmac.compare_digest(_codigo(secreto, paso), codigo):
            return paso
    return None


def uri_otpauth(secreto: str, email: str) -> str:
    etiqueta = quote(f"{EMISOR}:{email}")
    parametros = urlencode({"secret": secreto, "issuer": EMISOR, "algorithm": "SHA1", "digits": DIGITOS, "period": PERIODO})
    return f"otpauth://totp/{etiqueta}?{parametros}"


def qr_svg(texto: str) -> str:
    """Código QR como data:image/svg+xml para mostrarlo en un <img>."""
    salida = io.BytesIO()
    segno.make(texto, error="m").save(salida, kind="svg", scale=6, border=2, dark="#000", light="#fff")
    return "data:image/svg+xml;base64," + base64.b64encode(salida.getvalue()).decode("ascii")


def _normalizar_respaldo(codigo: str) -> str:
    return "".join(c for c in codigo.upper() if c.isalnum())


def _hash_respaldo(codigo: str) -> str:
    return hashlib.sha256(_normalizar_respaldo(codigo).encode()).hexdigest()


def nuevos_codigos_respaldo() -> tuple[list[str], str]:
    """(códigos para mostrar una sola vez, JSON con sus hashes para guardar)."""
    codigos = []
    for _ in range(TOTAL_RESPALDO):
        crudo = "".join(secrets.choice(ALFABETO_RESPALDO) for _ in range(8))
        codigos.append(f"{crudo[:4]}-{crudo[4:]}")
    return codigos, json.dumps([_hash_respaldo(c) for c in codigos])


def usar_codigo_respaldo(codigo: str, guardados: str | None) -> str | None:
    """Si el código es uno de los de respaldo, el JSON de hashes sin él; si no, None."""
    hashes = json.loads(guardados or "[]")
    buscado = _hash_respaldo(codigo)
    for h in hashes:
        if hmac.compare_digest(h, buscado):
            hashes.remove(h)
            return json.dumps(hashes)
    return None


def respaldo_restantes(guardados: str | None) -> int:
    return len(json.loads(guardados or "[]"))
