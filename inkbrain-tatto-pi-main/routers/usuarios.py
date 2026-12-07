# routers/usuarios.py
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from database import get_db_connection
from services.correo import enviar_correo_verificacion, normalizar_correo
from services.seguridad import (
    crear_token_sesion,
    hash_token,
    HORAS_VALIDEZ_ENLACE,
    hashear_contrasena,
    nuevo_token_verificacion,
    usuario_actual,
    usuario_publico,
    verificar_contrasena,
)

router = APIRouter(
    prefix="/usuarios",
    tags=["Módulo de Usuarios"]
)

SEGUNDOS_ENTRE_REENVIOS = 60


# --- MODELOS DE DATOS ---
class PeticionRegistrarUsuario(BaseModel):
    nombre: str = Field(min_length=2, max_length=80)
    email: str = Field(max_length=254)
    contrasena: str = Field(min_length=8)
    rol: Literal["cliente", "tatuador"]

    @field_validator("nombre")
    @classmethod
    def nombre_limpio(cls, valor: str) -> str:
        valor = " ".join(valor.split())
        if len(valor) < 2:
            raise ValueError("Escribe tu nombre.")
        return valor

    @field_validator("contrasena")
    @classmethod
    def contrasena_segura(cls, valor: str) -> str:
        # bcrypt solo usa los primeros 72 bytes
        if len(valor.encode("utf-8")) > 72:
            raise ValueError("La contraseña es demasiado larga (máximo 72 caracteres).")
        if valor.isdigit() or valor.isalpha():
            raise ValueError("La contraseña debe combinar letras y números.")
        return valor


class PeticionLogin(BaseModel):
    email: str = Field(max_length=254)
    contrasena: str = Field(max_length=200)


class PeticionVerificar(BaseModel):
    token: str = Field(min_length=20, max_length=200)


class PeticionReenviar(BaseModel):
    email: str = Field(max_length=254)


def _sesion(usuario: dict) -> dict:
    return {"status": "success", "token": crear_token_sesion(usuario), "usuario": usuario_publico(usuario)}


# --- ENDPOINTS ---

@router.post("/registrar", status_code=201)
def registrar_usuario(usuario: PeticionRegistrarUsuario):
    """
    Crea la cuenta sin activar y envía un enlace de confirmación al correo.
    Solo acepta correos bien escritos de dominios que existen y reciben mensajes.
    La cuenta no puede iniciar sesión hasta confirmar el correo.
    """
    email = normalizar_correo(usuario.email)
    token, token_hash = nuevo_token_verificacion()

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM usuarios WHERE LOWER(email) = %s;", (email,))
        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail="Ese correo ya tiene una cuenta. Inicia sesión o pide un nuevo enlace de confirmación.",
            )

        cursor.execute(
            """
            INSERT INTO usuarios (nombre, email, password_hash, rol, email_verificado,
                                  verificacion_token_hash, verificacion_expira, verificacion_enviada_en)
            VALUES (%s, %s, %s, %s, FALSE, %s, NOW() + %s * INTERVAL '1 hour', NOW()) RETURNING id;
            """,
            (usuario.nombre, email, hashear_contrasena(usuario.contrasena), usuario.rol, token_hash, HORAS_VALIDEZ_ENLACE),
        )
        nuevo_id = cursor.fetchone()["id"]

        # Si el correo no se puede enviar, no se guarda la cuenta: así la persona puede volver a intentarlo.
        enviar_correo_verificacion(email, usuario.nombre, token)
        conn.commit()

        return {
            "status": "success",
            "mensaje": "Cuenta creada. Te enviamos un enlace para confirmar tu correo.",
            "usuario_id": str(nuevo_id),
            "email": email,
        }
    except HTTPException:
        conn.rollback()
        raise
    except Exception as e:
        conn.rollback()
        print(f"Error al registrar usuario: {e}", flush=True)
        raise HTTPException(status_code=400, detail="No se pudo crear la cuenta.")
    finally:
        cursor.close()
        conn.close()


@router.post("/verificar")
def verificar_correo(peticion: PeticionVerificar):
    """
    Activa la cuenta con el token del enlace enviado por correo e inicia la sesión.
    El enlace sirve una sola vez y vence a las 24 horas.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            UPDATE usuarios
            SET email_verificado = TRUE, verificacion_token_hash = NULL, verificacion_expira = NULL
            WHERE verificacion_token_hash = %s AND verificacion_expira > NOW()
            RETURNING id, nombre, email, rol;
            """,
            (hash_token(peticion.token),),
        )
        usuario = cursor.fetchone()
        if not usuario:
            raise HTTPException(
                status_code=400,
                detail="El enlace no es válido o ya venció. Pide uno nuevo desde la pantalla de inicio de sesión.",
            )
        conn.commit()
        return {**_sesion(usuario), "mensaje": "¡Correo confirmado! Tu cuenta ya está activa."}
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


@router.post("/reenviar-verificacion")
def reenviar_verificacion(peticion: PeticionReenviar):
    """
    Envía un enlace nuevo si la cuenta existe y no está confirmada. Responde lo mismo en todos los
    casos para no revelar qué correos están registrados, y limita a un envío por minuto.
    """
    respuesta = {
        "status": "success",
        "mensaje": "Si ese correo tiene una cuenta pendiente de confirmar, te enviamos un enlace nuevo.",
    }
    try:
        email = normalizar_correo(peticion.email)
    except HTTPException:
        return respuesta

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT id, nombre, email_verificado,
                   COALESCE(verificacion_enviada_en > NOW() - %s * INTERVAL '1 second', FALSE) AS muy_pronto
            FROM usuarios WHERE LOWER(email) = %s FOR UPDATE;
            """,
            (SEGUNDOS_ENTRE_REENVIOS, email),
        )
        usuario = cursor.fetchone()
        if not usuario or usuario["email_verificado"] or usuario["muy_pronto"]:
            return respuesta

        token, token_hash = nuevo_token_verificacion()
        cursor.execute(
            """
            UPDATE usuarios SET verificacion_token_hash = %s, verificacion_expira = NOW() + %s * INTERVAL '1 hour',
                                verificacion_enviada_en = NOW()
            WHERE id = %s;
            """,
            (token_hash, HORAS_VALIDEZ_ENLACE, usuario["id"]),
        )
        enviar_correo_verificacion(email, usuario["nombre"], token)
        conn.commit()
        return respuesta
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


@router.post("/login")
def iniciar_sesion(peticion: PeticionLogin):
    """
    Devuelve un token de sesión (válido 8 horas) solo si la contraseña es correcta y el correo
    ya fue confirmado.
    """
    credenciales_invalidas = HTTPException(status_code=401, detail="Correo o contraseña incorrectos.")
    email = peticion.email.strip().lower()

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, nombre, email, rol, password_hash, email_verificado FROM usuarios WHERE LOWER(email) = %s;",
            (email,),
        )
        usuario = cursor.fetchone()
        if not usuario:
            raise credenciales_invalidas

        correcta, rehashear = verificar_contrasena(peticion.contrasena, usuario["password_hash"])
        if not correcta:
            raise credenciales_invalidas
        if rehashear:
            cursor.execute(
                "UPDATE usuarios SET password_hash = %s WHERE id = %s;",
                (hashear_contrasena(peticion.contrasena), usuario["id"]),
            )
            conn.commit()

        if not usuario["email_verificado"]:
            raise HTTPException(
                status_code=403,
                detail="Confirma tu correo para entrar. Revisa tu bandeja de entrada o pide un enlace nuevo.",
            )
        return _sesion(usuario)
    finally:
        cursor.close()
        conn.close()


@router.get("/yo")
def mi_usuario(usuario: dict = Depends(usuario_actual)):
    """Datos de la sesión actual. El frontend lo usa para saber si el token guardado sigue siendo válido."""
    return {"status": "success", "usuario": usuario}


@router.get("/obtener")
def obtener_usuarios(_: dict = Depends(usuario_actual)):
    """Lista de usuarios (requiere sesión iniciada)."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, nombre, email, rol FROM usuarios;")
    usuarios = cursor.fetchall()
    cursor.close()
    conn.close()
    return {"status": "success", "usuarios": usuarios}
