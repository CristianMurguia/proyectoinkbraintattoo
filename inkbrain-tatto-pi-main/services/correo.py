# services/correo.py
# Envío del correo de confirmación por SMTP (Gmail) y validación de direcciones.
import os
import smtplib
from email.message import EmailMessage
from html import escape

from email_validator import EmailNotValidError, validate_email
from fastapi import HTTPException

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
MAIL_FROM = os.getenv("MAIL_FROM") or SMTP_USER
# 'smtp' envía correos reales. 'consola' solo imprime el enlace en los logs (para desarrollo).
CORREO_MODO = os.getenv("CORREO_MODO", "smtp").lower()
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").split(",")[0].rstrip("/")
# Desactivable solo para pruebas sin internet: la revisión de dominio usa DNS.
REVISAR_DOMINIO = os.getenv("REVISAR_DOMINIO_CORREO", "1") != "0"


def normalizar_correo(email: str) -> str:
    """
    Acepta solo direcciones bien escritas cuyo dominio exista y pueda recibir correo (registros MX/A).
    Devuelve la dirección normalizada (dominio en minúsculas).
    """
    try:
        resultado = validate_email(email.strip(), check_deliverability=REVISAR_DOMINIO)
    except EmailNotValidError:
        raise HTTPException(
            status_code=400,
            detail="El correo no es válido o su dominio no puede recibir mensajes. Revisa que esté bien escrito.",
        )
    return resultado.normalized.lower()


def enviar_correo_verificacion(destino: str, nombre: str, token: str) -> None:
    enlace = f"{FRONTEND_URL}/?verificar={token}"

    if CORREO_MODO == "consola":
        print(f"[CORREO_MODO=consola] Enlace de verificación para {destino}: {enlace}", flush=True)
        return

    if not (SMTP_USER and SMTP_PASSWORD):
        print("ERROR: faltan SMTP_USER y SMTP_PASSWORD en el archivo .env", flush=True)
        raise HTTPException(status_code=503, detail="El envío de correos no está configurado. Avisa al administrador.")

    mensaje = EmailMessage()
    mensaje["Subject"] = "Confirma tu correo en InkBrain Tattoo"
    mensaje["From"] = f"InkBrain Tattoo <{MAIL_FROM}>"
    mensaje["To"] = destino
    mensaje.set_content(
        f"Hola {nombre}:\n\n"
        f"Para activar tu cuenta de InkBrain Tattoo abre este enlace:\n{enlace}\n\n"
        "El enlace vence en 24 horas. Si no creaste esta cuenta, ignora este mensaje.\n"
    )
    mensaje.add_alternative(
        f"""<p>Hola {escape(nombre)}:</p>
<p>Para activar tu cuenta de InkBrain Tattoo confirma tu correo:</p>
<p><a href="{escape(enlace)}" style="display:inline-block;padding:12px 20px;background:#ff9f0a;color:#000;border-radius:10px;text-decoration:none;font-weight:600">Confirmar mi correo</a></p>
<p style="color:#666;font-size:13px">El enlace vence en 24 horas. Si no creaste esta cuenta, ignora este mensaje.</p>""",
        subtype="html",
    )

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as smtp:
            smtp.starttls()
            smtp.login(SMTP_USER, SMTP_PASSWORD)
            smtp.send_message(mensaje)
    except (smtplib.SMTPException, OSError) as e:
        print(f"ERROR al enviar correo a {destino}: {e}", flush=True)
        raise HTTPException(status_code=502, detail="No pudimos enviar el correo de confirmación. Inténtalo de nuevo.")
