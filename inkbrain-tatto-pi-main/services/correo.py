# services/correo.py
# Correos de confirmación e invitación (SMTP o API de Brevo) y validación de direcciones.
import os
import smtplib
from email.message import EmailMessage
from html import escape

import requests
from email_validator import EmailNotValidError, validate_email
from fastapi import HTTPException

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
MAIL_FROM = os.getenv("MAIL_FROM") or SMTP_USER
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "")
BREVO_API_URL = os.getenv("BREVO_API_URL", "https://api.brevo.com/v3/smtp/email")
# 'smtp': Gmail por SMTP (local o plan de pago de Render; el plan gratis bloquea los puertos SMTP).
# 'brevo': API de Brevo por HTTPS (funciona en el plan gratis). 'consola': solo escribe el enlace en los logs.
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


BOTON = (
    "display:inline-block;padding:12px 20px;background:#ff9f0a;color:#000;"
    "border-radius:10px;text-decoration:none;font-weight:600"
)


def _enviar_brevo(destino: str, asunto: str, texto: str, html: str) -> None:
    if not (BREVO_API_KEY and MAIL_FROM):
        print("ERROR: faltan BREVO_API_KEY y MAIL_FROM", flush=True)
        raise HTTPException(status_code=503, detail="El envío de correos no está configurado. Avisa al administrador.")
    try:
        respuesta = requests.post(
            BREVO_API_URL,
            headers={"api-key": BREVO_API_KEY, "accept": "application/json"},
            json={
                "sender": {"name": "InkBrain Tattoo", "email": MAIL_FROM},
                "to": [{"email": destino}],
                "subject": asunto,
                "textContent": texto,
                "htmlContent": html,
            },
            timeout=15,
        )
    except requests.RequestException as e:
        print(f"ERROR al enviar correo a {destino}: {e}", flush=True)
        raise HTTPException(status_code=502, detail="No pudimos enviar el correo. Inténtalo de nuevo.")
    if respuesta.status_code >= 300:
        print(f"ERROR al enviar correo a {destino}: Brevo respondió {respuesta.status_code} {respuesta.text[:300]}", flush=True)
        raise HTTPException(status_code=502, detail="No pudimos enviar el correo. Inténtalo de nuevo.")


def _enviar(destino: str, asunto: str, texto: str, html: str, enlace: str | None = None) -> None:
    """Envía un correo según CORREO_MODO. En modo consola solo escribe en los logs el enlace (o el asunto)."""
    if CORREO_MODO == "consola":
        print(f"[CORREO_MODO=consola] {asunto} -> {destino}: {enlace or '(sin enlace)'}", flush=True)
        return
    if CORREO_MODO == "brevo":
        _enviar_brevo(destino, asunto, texto, html)
        return

    if not (SMTP_USER and SMTP_PASSWORD):
        print("ERROR: faltan SMTP_USER y SMTP_PASSWORD en el archivo .env", flush=True)
        raise HTTPException(status_code=503, detail="El envío de correos no está configurado. Avisa al administrador.")

    mensaje = EmailMessage()
    mensaje["Subject"] = asunto
    mensaje["From"] = f"InkBrain Tattoo <{MAIL_FROM}>"
    mensaje["To"] = destino
    mensaje.set_content(texto)
    mensaje.add_alternative(html, subtype="html")

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as smtp:
            smtp.starttls()
            smtp.login(SMTP_USER, SMTP_PASSWORD)
            smtp.send_message(mensaje)
    except (smtplib.SMTPException, OSError) as e:
        print(f"ERROR al enviar correo a {destino}: {e}", flush=True)
        raise HTTPException(status_code=502, detail="No pudimos enviar el correo. Inténtalo de nuevo.")


def enviar_correo_verificacion(destino: str, nombre: str, token: str) -> None:
    enlace = f"{FRONTEND_URL}/?verificar={token}"
    _enviar(
        destino,
        "Confirma tu correo en InkBrain Tattoo",
        f"Hola {nombre}:\n\n"
        f"Para activar tu cuenta de InkBrain Tattoo abre este enlace:\n{enlace}\n\n"
        "El enlace vence en 24 horas. Si no creaste esta cuenta, ignora este mensaje.\n",
        f"""<p>Hola {escape(nombre)}:</p>
<p>Para activar tu cuenta de InkBrain Tattoo confirma tu correo:</p>
<p><a href="{escape(enlace)}" style="{BOTON}">Confirmar mi correo</a></p>
<p style="color:#666;font-size:13px">El enlace vence en 24 horas. Si no creaste esta cuenta, ignora este mensaje.</p>""",
        enlace,
    )


NOMBRE_ROL = {"tatuador": "tatuador", "admin": "administrador"}


def enviar_invitacion(destino: str, nombre: str, token: str, horas: int, rol: str = "tatuador") -> None:
    """Para una cuenta creada por el estudio (tatuador o administrador): elige su contraseña con el enlace."""
    enlace = f"{FRONTEND_URL}/?invitacion={token}"
    como = NOMBRE_ROL.get(rol, rol)
    _enviar(
        destino,
        f"Te dieron de alta como {como} en InkBrain Tattoo",
        f"Hola {nombre}:\n\n"
        f"El estudio te dio de alta como {como} en InkBrain Tattoo. Para activar tu cuenta "
        f"y elegir tu contraseña abre este enlace:\n{enlace}\n\n"
        f"El enlace vence en {horas} horas. Si no esperabas este correo, ignóralo.\n",
        f"""<p>Hola {escape(nombre)}:</p>
<p>El estudio te dio de alta como <strong>{como}</strong> en InkBrain Tattoo. Activa tu cuenta y elige tu contraseña:</p>
<p><a href="{escape(enlace)}" style="{BOTON}">Activar mi cuenta</a></p>
<p style="color:#666;font-size:13px">El enlace vence en {horas} horas. Si no esperabas este correo, ignóralo.</p>""",
        enlace,
    )


def enviar_aviso_alta_tatuador(destino: str, nombre: str) -> None:
    """Para quien ya tenía cuenta de cliente: ahora entra al espacio del tatuador con su misma contraseña."""
    _enviar(
        destino,
        "Ya tienes acceso al espacio del tatuador en InkBrain Tattoo",
        f"Hola {nombre}:\n\n"
        "El estudio te dio de alta como tatuador. Inicia sesión con tu correo y tu contraseña de "
        f"siempre para ver tu agenda:\n{FRONTEND_URL}\n",
        f"""<p>Hola {escape(nombre)}:</p>
<p>El estudio te dio de alta como <strong>tatuador</strong>. Inicia sesión con tu correo y tu contraseña de siempre para ver tu agenda.</p>
<p><a href="{escape(FRONTEND_URL)}" style="{BOTON}">Ir a InkBrain</a></p>""",
    )
