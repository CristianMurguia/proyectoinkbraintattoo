# services/cifrado.py
# Cifrado simétrico (AES-256-GCM) de los datos sensibles de las citas, y huellas SHA-256 para
# comprobar que una imagen no cambió.
#
# Cada valor cifrado se guarda como  "enc:v1:" + base64(nonce de 12 bytes + texto cifrado + etiqueta).
# GCM también autentica: si alguien modifica el valor en la base, descifrarlo falla en lugar de
# devolver datos alterados. El "contexto" (p. ej. "citas.notas") se firma junto con el valor, así
# que tampoco se puede copiar un valor cifrado de una columna a otra.
import base64
import hashlib
import os
import secrets

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

PREFIJO = "enc:v1:"


class DatoAlterado(Exception):
    """El valor cifrado no corresponde a la clave o fue modificado."""


def _clave() -> bytes:
    secreto = os.getenv("CLAVE_CIFRADO")
    if not secreto or len(secreto) < 32:
        raise RuntimeError(
            "Falta CLAVE_CIFRADO (mínimo 32 caracteres). Genera una con: "
            "python -c \"import secrets; print(secrets.token_urlsafe(32))\" y guárdala en .env"
        )
    # Deriva 256 bits exactos a partir del secreto, sea cual sea su formato.
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"inkbrain-citas-v1").derive(secreto.encode())


_AES = AESGCM(_clave())


def cifrar(texto: str | None, contexto: str) -> str | None:
    if texto is None:
        return None
    nonce = secrets.token_bytes(12)
    cifrado = _AES.encrypt(nonce, texto.encode("utf-8"), contexto.encode())
    return PREFIJO + base64.b64encode(nonce + cifrado).decode("ascii")


def esta_cifrado(valor: str | None) -> bool:
    return bool(valor) and valor.startswith(PREFIJO)


def descifrar(valor: str | None, contexto: str) -> str | None:
    """Los valores sin prefijo (guardados antes del cifrado) se devuelven tal cual."""
    if not esta_cifrado(valor):
        return valor
    try:
        crudo = base64.b64decode(valor[len(PREFIJO):], validate=True)
        return _AES.decrypt(crudo[:12], crudo[12:], contexto.encode()).decode("utf-8")
    except (InvalidTag, ValueError) as e:
        raise DatoAlterado(contexto) from e


def huella(texto: str | None) -> str | None:
    """SHA-256 en hexadecimal del valor original (antes de cifrar)."""
    return hashlib.sha256(texto.encode("utf-8")).hexdigest() if texto else None
