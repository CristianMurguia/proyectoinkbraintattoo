# services/firmas.py
# Firmas digitales con Ed25519 (clave privada para firmar, clave pública para verificar).
#
# Se usan dos pares de claves, derivados de CLAVE_FIRMA:
#   - "sesiones":     firma los JWT de inicio de sesión (algoritmo EdDSA).
#   - "comprobantes": firma los comprobantes de cita que descarga el cliente.
# Las claves públicas se publican en /.well-known/jwks.json: cualquiera puede comprobar que un token
# o un comprobante lo emitió InkBrain y que nadie lo modificó, pero solo el servidor puede firmar.
import base64
import hashlib
import json
import os
from functools import cache

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat


def _b64url(datos: bytes) -> str:
    return base64.urlsafe_b64encode(datos).rstrip(b"=").decode("ascii")


def _de_b64url(texto: str) -> bytes:
    return base64.urlsafe_b64decode(texto + "=" * (-len(texto) % 4))


def _secreto() -> bytes:
    secreto = os.getenv("CLAVE_FIRMA")
    if not secreto or len(secreto) < 32:
        raise RuntimeError(
            "Falta CLAVE_FIRMA (mínimo 32 caracteres). Genera una con: "
            "python -c \"import secrets; print(secrets.token_urlsafe(32))\" y guárdala en .env"
        )
    return secreto.encode()


class ParDeClaves:
    def __init__(self, uso: str):
        semilla = HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=f"inkbrain-{uso}-ed25519".encode()).derive(_secreto())
        self.privada = Ed25519PrivateKey.from_private_bytes(semilla)
        self.publica: Ed25519PublicKey = self.privada.public_key()
        publica_cruda = self.publica.public_bytes(Encoding.Raw, PublicFormat.Raw)
        self.kid = f"{uso}-{hashlib.sha256(publica_cruda).hexdigest()[:12]}"
        self.jwk = {"kty": "OKP", "crv": "Ed25519", "x": _b64url(publica_cruda), "kid": self.kid, "use": "sig", "alg": "EdDSA"}


# Se crean al primer uso (la API las carga al arrancar; los scripts que no firman no necesitan la clave).
@cache
def sesiones() -> ParDeClaves:
    return ParDeClaves("sesiones")


@cache
def comprobantes() -> ParDeClaves:
    return ParDeClaves("comprobantes")


def jwks() -> dict:
    return {"keys": [sesiones().jwk, comprobantes().jwk]}


def _canonico(datos: dict) -> bytes:
    """Mismo JSON siempre para los mismos datos: claves ordenadas y sin espacios."""
    return json.dumps(datos, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def firmar_comprobante(datos: dict) -> dict:
    return {
        "comprobante": datos,
        "firma": _b64url(comprobantes().privada.sign(_canonico(datos))),
        "algoritmo": "Ed25519",
        "kid": comprobantes().kid,
    }


def verificar_comprobante(documento: dict) -> tuple[bool, str]:
    """(es_valido, motivo). Válido solo si la firma corresponde exactamente a los datos."""
    datos, firma = documento.get("comprobante"), documento.get("firma")
    if not isinstance(datos, dict) or not isinstance(firma, str):
        return False, "El archivo no es un comprobante de InkBrain."
    if documento.get("kid") != comprobantes().kid:
        return False, "El comprobante no fue firmado con la clave de InkBrain."
    try:
        comprobantes().publica.verify(_de_b64url(firma), _canonico(datos))
        return True, "La firma es auténtica: InkBrain emitió este comprobante y nadie lo modificó."
    except (InvalidSignature, ValueError):
        return False, "La firma no coincide: el comprobante fue modificado o no lo emitió InkBrain."
