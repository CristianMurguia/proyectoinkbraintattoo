# services/imagenes.py
# Copia dentro de la cita la imagen que generó la IA, para no depender de que el servicio externo
# la siga sirviendo cuando el tatuador la revise.
import base64
import io
import os
from urllib.parse import urlsplit

import requests
from PIL import Image, UnidentifiedImageError

# Solo se descargan imágenes de estos servidores: así nadie puede usar la API para pedir otras URL.
HOSTS_IMAGENES_IA = {
    h.strip().lower() for h in os.getenv("HOSTS_IMAGENES_IA", "image.pollinations.ai").split(",") if h.strip()
}
MAX_BYTES_DESCARGA = 8 * 1024 * 1024
LADO_MAXIMO = 1024
MAX_DATA_URL = 1_500_000


def es_url_permitida(url: str) -> bool:
    partes = urlsplit(url)
    return partes.scheme in ("http", "https") and partes.netloc.lower() in HOSTS_IMAGENES_IA


def _a_jpeg(contenido: bytes) -> str | None:
    with Image.open(io.BytesIO(contenido)) as img:
        img.thumbnail((LADO_MAXIMO, LADO_MAXIMO))
        lienzo = Image.new("RGB", img.size, "white")  # las transparencias quedan sobre papel blanco
        lienzo.paste(img.convert("RGBA"), mask=img.convert("RGBA"))
    for calidad in (88, 70):
        salida = io.BytesIO()
        lienzo.save(salida, format="JPEG", quality=calidad, optimize=True)
        data_url = "data:image/jpeg;base64," + base64.b64encode(salida.getvalue()).decode()
        if len(data_url) <= MAX_DATA_URL:
            return data_url
    return None


def copiar_imagen_ia(url: str) -> str | None:
    """La imagen como data:image/jpeg en base64, o None si no se pudo descargar o no es una imagen."""
    if not es_url_permitida(url):
        return None
    try:
        with requests.get(url, timeout=(5, 60), stream=True, allow_redirects=False) as respuesta:
            if respuesta.status_code != 200 or not respuesta.headers.get("content-type", "").startswith("image/"):
                return None
            contenido = b""
            for bloque in respuesta.iter_content(64 * 1024):
                contenido += bloque
                if len(contenido) > MAX_BYTES_DESCARGA:
                    return None
        return _a_jpeg(contenido)
    except (requests.RequestException, UnidentifiedImageError, OSError, ValueError) as e:
        print(f"[IMAGEN] No se pudo copiar la imagen del diseño: {e}")
        return None
