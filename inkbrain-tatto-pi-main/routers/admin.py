# routers/admin.py
# Panel del administrador del estudio: alta, edición, baja y eliminación de tatuadores.
# Solo con una cuenta de rol 'admin' (la primera se crea con crear_admin.py).
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from database import get_db_connection
from services.correo import enviar_aviso_alta_tatuador, enviar_invitacion, normalizar_correo
from services.seguridad import (
    HORAS_VALIDEZ_INVITACION,
    ZONA_ESTUDIO,
    contrasena_inutilizable,
    nuevo_token_verificacion,
    requiere_rol,
)

router = APIRouter(
    prefix="/admin",
    tags=["Administración"],
    dependencies=[Depends(requiere_rol("admin"))],
)


def _nombre(valor: str) -> str:
    valor = " ".join(valor.split())
    if len(valor) < 2:
        raise ValueError("Escribe el nombre del tatuador.")
    return valor


def _opcional(valor: str | None) -> str | None:
    return " ".join((valor or "").split()) or None


class PeticionAltaTatuador(BaseModel):
    nombre: str = Field(max_length=80)
    email: str = Field(max_length=254)
    especialidad: str | None = Field(default=None, max_length=120)
    tarifa_base: float | None = Field(default=None, ge=0, le=100000)  # MXN; la usa la cotización

    _nombre = field_validator("nombre")(_nombre)
    _especialidad = field_validator("especialidad")(_opcional)


class PeticionEditarTatuador(BaseModel):
    """Reemplaza los datos visibles del tatuador. Especialidad y tarifa vacías quedan sin definir."""
    nombre: str = Field(max_length=80)
    especialidad: str | None = Field(default=None, max_length=120)
    tarifa_base: float | None = Field(default=None, ge=0, le=100000)

    _nombre = field_validator("nombre")(_nombre)
    _especialidad = field_validator("especialidad")(_opcional)


# citas_pendientes: activas y futuras (las fechas de las citas están en hora del estudio);
# si el tatuador se da de baja, hay que reasignarlas.
AHORA_EN_ESTUDIO = "timezone('{}', NOW())".format(ZONA_ESTUDIO.key.replace("'", ""))
COLUMNAS = f"""
    u.id, u.nombre, u.email, u.activo, u.invitacion_pendiente, u.email_verificado, u.fecha_registro,
    p.especialidad, p.tarifa_base,
    (SELECT COUNT(*) FROM citas c
      WHERE c.tatuador_id = u.id AND LOWER(c.estado) IN ('pendiente', 'confirmada', 'reagendada')
        AND c.fecha_cita > {AHORA_EN_ESTUDIO}) AS citas_pendientes
"""


def _estado(fila: dict) -> str:
    if not fila["activo"]:
        return "baja"
    if fila["invitacion_pendiente"]:
        return "invitacion"
    if not fila["email_verificado"]:
        return "sin_confirmar"
    return "activo"


def _tatuador(fila: dict) -> dict:
    return {
        "id": str(fila["id"]),
        "nombre": fila["nombre"],
        "email": fila["email"],
        "especialidad": fila["especialidad"],
        "tarifa_base": float(fila["tarifa_base"]) if fila["tarifa_base"] is not None else None,
        "citas_pendientes": fila["citas_pendientes"],
        "estado": _estado(fila),
        "fecha_registro": fila["fecha_registro"].isoformat() if fila["fecha_registro"] else None,
    }


def _leer_tatuador(cursor, tatuador_id: str) -> dict:
    cursor.execute(
        f"""
        SELECT {COLUMNAS} FROM usuarios u LEFT JOIN perfiles_tatuadores p ON p.usuario_id = u.id
        WHERE u.id::text = %s AND u.rol = 'tatuador';
        """,
        (tatuador_id,),
    )
    fila = cursor.fetchone()
    if not fila:
        raise HTTPException(status_code=404, detail="No encontramos a ese tatuador.")
    return fila


def _guardar_perfil(cursor, usuario_id, peticion: "PeticionAltaTatuador") -> None:
    cursor.execute(
        """
        INSERT INTO perfiles_tatuadores (usuario_id, especialidad, tarifa_base) VALUES (%s, %s, %s)
        ON CONFLICT (usuario_id) DO UPDATE
            SET especialidad = COALESCE(EXCLUDED.especialidad, perfiles_tatuadores.especialidad),
                tarifa_base = COALESCE(EXCLUDED.tarifa_base, perfiles_tatuadores.tarifa_base);
        """,
        (usuario_id, peticion.especialidad, peticion.tarifa_base),
    )


@router.get("/tatuadores")
def listar_tatuadores():
    """Todos los tatuadores, activos primero."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            f"""
            SELECT {COLUMNAS} FROM usuarios u LEFT JOIN perfiles_tatuadores p ON p.usuario_id = u.id
            WHERE u.rol = 'tatuador'
            ORDER BY u.activo DESC, LOWER(u.nombre);
            """
        )
        return {"status": "success", "tatuadores": [_tatuador(f) for f in cursor.fetchall()]}
    finally:
        cursor.close()
        conn.close()


@router.post("/tatuadores", status_code=201)
def dar_de_alta_tatuador(peticion: PeticionAltaTatuador):
    """
    Da de alta a un tatuador por su correo.
    - Si ya tiene cuenta de cliente, se convierte en tatuador y entra con su misma contraseña.
    - Si no tiene cuenta, se crea y le llega una invitación para elegir su contraseña.
    """
    email = normalizar_correo(peticion.email)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, nombre, rol, activo FROM usuarios WHERE LOWER(email) = %s FOR UPDATE;",
            (email,),
        )
        existente = cursor.fetchone()

        if existente:
            if existente["rol"] == "admin":
                raise HTTPException(status_code=409, detail="Ese correo es de una cuenta de administrador.")
            if existente["rol"] == "tatuador":
                detalle = (
                    "Ese tatuador ya está dado de alta."
                    if existente["activo"]
                    else "Ese tatuador está dado de baja. Usa «Reactivar» en la lista."
                )
                raise HTTPException(status_code=409, detail=detalle)
            if not existente["activo"]:
                raise HTTPException(status_code=409, detail="Esa cuenta está dada de baja.")

            cursor.execute("UPDATE usuarios SET rol = 'tatuador' WHERE id = %s;", (existente["id"],))
            _guardar_perfil(cursor, existente["id"], peticion)
            tatuador = _tatuador(_leer_tatuador(cursor, str(existente["id"])))
            conn.commit()
            try:
                enviar_aviso_alta_tatuador(email, existente["nombre"])
            except HTTPException:
                pass  # El alta ya quedó hecha; el aviso por correo es solo informativo.
            return {
                "status": "success",
                "mensaje": f"{existente['nombre']} ya tenía cuenta: ahora es tatuador y entra con su misma contraseña.",
                "tatuador": tatuador,
            }

        token, token_hash = nuevo_token_verificacion()
        cursor.execute(
            """
            INSERT INTO usuarios (nombre, email, password_hash, rol, email_verificado, invitacion_pendiente,
                                  verificacion_token_hash, verificacion_expira, verificacion_enviada_en)
            VALUES (%s, %s, %s, 'tatuador', FALSE, TRUE, %s, NOW() + %s * INTERVAL '1 hour', NOW())
            RETURNING id;
            """,
            (peticion.nombre, email, contrasena_inutilizable(), token_hash, HORAS_VALIDEZ_INVITACION),
        )
        nuevo_id = cursor.fetchone()["id"]
        _guardar_perfil(cursor, nuevo_id, peticion)
        tatuador = _tatuador(_leer_tatuador(cursor, str(nuevo_id)))
        # Si la invitación no se puede enviar, no se guarda nada y el administrador puede reintentar.
        enviar_invitacion(email, peticion.nombre, token, HORAS_VALIDEZ_INVITACION)
        conn.commit()
        return {
            "status": "success",
            "mensaje": f"Enviamos a {email} una invitación para que active su cuenta.",
            "tatuador": tatuador,
        }
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


@router.post("/tatuadores/{tatuador_id}/reenviar-invitacion")
def reenviar_invitacion(tatuador_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        fila = _leer_tatuador(cursor, tatuador_id)
        if _estado(fila) != "invitacion":
            raise HTTPException(status_code=409, detail="Ese tatuador ya activó su cuenta o está dado de baja.")
        token, token_hash = nuevo_token_verificacion()
        cursor.execute(
            """
            UPDATE usuarios SET verificacion_token_hash = %s, verificacion_expira = NOW() + %s * INTERVAL '1 hour',
                                verificacion_enviada_en = NOW()
            WHERE id = %s;
            """,
            (token_hash, HORAS_VALIDEZ_INVITACION, fila["id"]),
        )
        enviar_invitacion(fila["email"], fila["nombre"], token, HORAS_VALIDEZ_INVITACION)
        conn.commit()
        return {"status": "success", "mensaje": f"Invitación reenviada a {fila['email']}."}
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def _cambiar_activo(tatuador_id: str, activo: bool) -> dict:
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        _leer_tatuador(cursor, tatuador_id)
        cursor.execute("UPDATE usuarios SET activo = %s WHERE id::text = %s;", (activo, tatuador_id))
        tatuador = _tatuador(_leer_tatuador(cursor, tatuador_id))
        conn.commit()
        return tatuador
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


@router.patch("/tatuadores/{tatuador_id}/baja")
def dar_de_baja_tatuador(tatuador_id: str):
    """El tatuador ya no puede entrar ni recibir citas nuevas. Su historial se conserva."""
    tatuador = _cambiar_activo(tatuador_id, False)
    pendientes = tatuador["citas_pendientes"]
    aviso = f" Tiene {pendientes} {'cita pendiente' if pendientes == 1 else 'citas pendientes'} por reasignar." if pendientes else ""
    return {"status": "success", "mensaje": f"{tatuador['nombre']} quedó dado de baja.{aviso}", "tatuador": tatuador}


@router.patch("/tatuadores/{tatuador_id}/reactivar")
def reactivar_tatuador(tatuador_id: str):
    tatuador = _cambiar_activo(tatuador_id, True)
    return {"status": "success", "mensaje": f"{tatuador['nombre']} puede volver a entrar.", "tatuador": tatuador}


@router.patch("/tatuadores/{tatuador_id}")
def editar_tatuador(tatuador_id: str, peticion: PeticionEditarTatuador):
    """Cambia nombre, especialidad y tarifa base. El correo no se edita: es con el que inicia sesión."""
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        fila = _leer_tatuador(cursor, tatuador_id)
        cursor.execute("UPDATE usuarios SET nombre = %s WHERE id = %s;", (peticion.nombre, fila["id"]))
        cursor.execute(
            """
            INSERT INTO perfiles_tatuadores (usuario_id, especialidad, tarifa_base) VALUES (%s, %s, %s)
            ON CONFLICT (usuario_id) DO UPDATE
                SET especialidad = EXCLUDED.especialidad, tarifa_base = EXCLUDED.tarifa_base;
            """,
            (fila["id"], peticion.especialidad, peticion.tarifa_base),
        )
        tatuador = _tatuador(_leer_tatuador(cursor, tatuador_id))
        conn.commit()
        return {"status": "success", "mensaje": f"Datos de {tatuador['nombre']} actualizados.", "tatuador": tatuador}
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


@router.delete("/tatuadores/{tatuador_id}")
def eliminar_tatuador(tatuador_id: str):
    """
    Borra definitivamente la cuenta de un tatuador. Solo si antes se dio de baja, para que no se
    borre a alguien activo por error. Las citas que atendió se conservan sin tatuador asignado.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        fila = _leer_tatuador(cursor, tatuador_id)
        if fila["activo"]:
            raise HTTPException(status_code=409, detail="Primero da de baja al tatuador; luego podrás eliminarlo.")
        if fila["citas_pendientes"]:
            raise HTTPException(status_code=409, detail="Primero reasigna sus citas pendientes; luego podrás eliminarlo.")
        cursor.execute("SELECT COUNT(*) AS total FROM citas WHERE tatuador_id = %s;", (fila["id"],))
        citas = cursor.fetchone()["total"]
        cursor.execute("DELETE FROM usuarios WHERE id = %s;", (fila["id"],))
        conn.commit()
        detalle = f" Sus {citas} citas se conservan en el historial." if citas else ""
        return {"status": "success", "mensaje": f"{fila['nombre']} fue eliminado definitivamente.{detalle}", "id": str(fila["id"])}
    except HTTPException:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()
