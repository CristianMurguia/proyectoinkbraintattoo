# routers/citas.py
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database import get_db_connection
from services.cotizador import calcular_precio_y_tiempo
from services.seguridad import a_hora_estudio, ahora_estudio, requiere_rol, usuario_actual

router = APIRouter(
    prefix="/citas",
    tags=["Módulo de Citas e Historial"]
)

FORMATO_FECHA = "%Y-%m-%d %H:%M"

# Estados que ocupan la agenda del tatuador. Una cita cancelada o rechazada libera su horario.
ESTADOS_ACTIVOS = ("pendiente", "confirmada", "reagendada")


# --- MODELOS DE DATOS ---
# El cliente y el tatuador que hacen cada acción salen del token de sesión, nunca del cuerpo
# de la petición: así nadie puede agendar, cancelar o reagendar en nombre de otra persona.
class PeticionAgendarCita(BaseModel):
    tatuador_id: str                # Obligatorio: sin tatuador no se puede revisar su agenda
    diseno_id: str
    fecha_cita: str                 # 'YYYY-MM-DD HH:MM'
    ancho_cm: float
    alto_cm: float
    complejidad: str
    notas_adicionales: str | None = None


class PeticionCancelarCita(BaseModel):
    motivo: str | None = None


class PeticionReagendarCita(BaseModel):
    nueva_fecha: str                # 'YYYY-MM-DD HH:MM'
    motivo: str | None = None


# --- FUNCIONES DE APOYO ---
def _validar_fecha_futura(texto: str) -> datetime:
    try:
        fecha = datetime.strptime(texto, FORMATO_FECHA)
    except ValueError:
        raise HTTPException(status_code=400, detail="Formato inválido. Use 'YYYY-MM-DD HH:MM'")
    if fecha <= ahora_estudio():
        raise HTTPException(status_code=400, detail="La fecha de la cita debe ser posterior al momento actual.")
    return fecha


def _bloquear_agenda(cursor, tatuador_id: str):
    """
    Bloquea la agenda del tatuador hasta el final de la transacción. Así, si dos clientes
    intentan reservar el mismo horario al mismo tiempo, el segundo espera y luego ve
    la cita del primero, en lugar de que ambos pasen la validación.
    """
    cursor.execute("SELECT pg_advisory_xact_lock(hashtext(%s));", (str(tatuador_id),))


def _buscar_choque(cursor, tatuador_id: str, inicio: datetime, horas: float, excluir_cita_id=None):
    """
    Devuelve la primera cita activa del tatuador cuyo horario se cruza con [inicio, inicio + horas).
    Dos citas chocan si una empieza antes de que la otra termine.
    """
    fin = inicio + timedelta(hours=float(horas))
    query = """
        SELECT id, fecha_cita, horas_duracion
        FROM citas
        WHERE tatuador_id = %s
          AND LOWER(estado) IN %s
          AND fecha_cita < %s
          AND fecha_cita + (horas_duracion * INTERVAL '1 hour') > %s
    """
    params = [tatuador_id, ESTADOS_ACTIVOS, fin, inicio]
    if excluir_cita_id is not None:
        query += " AND id <> %s"
        params.append(excluir_cita_id)
    query += " ORDER BY fecha_cita LIMIT 1;"
    cursor.execute(query, params)
    return cursor.fetchone()


def _error_choque(choque) -> HTTPException:
    inicio = choque["fecha_cita"]
    fin = inicio + timedelta(hours=float(choque["horas_duracion"]))
    return HTTPException(
        status_code=409,
        detail=(
            "El tatuador ya tiene una cita en ese horario "
            f"({inicio.strftime(FORMATO_FECHA)} a {fin.strftime('%H:%M')}). Elige otra fecha u hora."
        ),
    )


# --- ENDPOINTS ---

@router.post("/agendar")
def agendar_cita(pedido: PeticionAgendarCita, cliente: dict = Depends(requiere_rol("cliente"))):
    """
    Registra la cita solo si el horario está libre en la agenda del tatuador elegido.
    Responde 409 si se cruza con otra cita pendiente, confirmada o reagendada.
    """
    fecha_validada = _validar_fecha_futura(pedido.fecha_cita)
    cotizacion = calcular_precio_y_tiempo(pedido.ancho_cm, pedido.alto_cm, pedido.complejidad)
    horas = cotizacion["horas_estimadas_sesion"]

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT id FROM disenos_ia WHERE id = %s;", (pedido.diseno_id,))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="El diseno_id proporcionado no existe.")

        cursor.execute("SELECT rol FROM usuarios WHERE id = %s;", (pedido.tatuador_id,))
        tatuador = cursor.fetchone()
        if not tatuador or str(tatuador["rol"]).lower() != "tatuador":
            raise HTTPException(status_code=404, detail="El tatuador seleccionado no existe.")

        _bloquear_agenda(cursor, pedido.tatuador_id)
        choque = _buscar_choque(cursor, pedido.tatuador_id, fecha_validada, horas)
        if choque:
            raise _error_choque(choque)

        cursor.execute(
            """
            INSERT INTO citas (cliente_id, tatuador_id, diseno_id, fecha_cita, precio_pactado, horas_duracion, estado, notas_adicionales)
            VALUES (%s, %s, %s, %s, %s, %s, 'pendiente', %s) RETURNING id;
            """,
            (
                cliente["id"],
                pedido.tatuador_id,
                pedido.diseno_id,
                fecha_validada,
                cotizacion["precio_sugerido_final"],
                horas,
                pedido.notas_adicionales,
            ),
        )
        nueva_cita_id = cursor.fetchone()["id"]
        conn.commit()

        return {
            "status": "success",
            "mensaje": "¡Cita agendada con éxito y cotización guardada!",
            "cita_id": nueva_cita_id,
            "agenda_confirmada": {
                "cliente_id": cliente["id"],
                "tatuador_id": pedido.tatuador_id,
                "fecha_reserva": pedido.fecha_cita,
                "horas_bloqueadas": horas,
                "notas_adicionales": pedido.notas_adicionales,
            },
            "detalles_financieros": {
                "precio_guardado": cotizacion["precio_sugerido_final"],
                "moneda": "MXN",
            },
        }
    except HTTPException:
        conn.rollback()
        raise
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error al registrar en BD: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/tatuador/{tatuador_id}/agenda")
def agenda_del_tatuador(tatuador_id: str, fecha: str | None = None, _: dict = Depends(usuario_actual)):
    """
    Horarios ocupados del tatuador (citas activas), para que el frontend marque qué horas no
    están disponibles. Con ?fecha=YYYY-MM-DD devuelve solo ese día.
    Solo expone inicio, fin y estado: no datos del cliente.
    """
    query = """
        SELECT id AS cita_id, fecha_cita AS inicio,
               fecha_cita + (horas_duracion * INTERVAL '1 hour') AS fin,
               horas_duracion, estado
        FROM citas
        WHERE tatuador_id = %s AND LOWER(estado) IN %s
    """
    params = [tatuador_id, ESTADOS_ACTIVOS]
    if fecha:
        try:
            dia = datetime.strptime(fecha, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=400, detail="Formato de fecha inválido. Use 'YYYY-MM-DD'")
        # Incluye citas que empezaron el día anterior y siguen ocupando este día
        query += " AND fecha_cita < %s AND fecha_cita + (horas_duracion * INTERVAL '1 hour') > %s"
        params += [dia + timedelta(days=1), dia]
    query += " ORDER BY fecha_cita ASC;"

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(query, params)
        ocupados = cursor.fetchall()
    finally:
        cursor.close()
        conn.close()

    return {"status": "success", "tatuador_id": tatuador_id, "total": len(ocupados), "horarios_ocupados": ocupados}


@router.patch("/{cita_id}/cancelar")
def cancelar_cita(cita_id: str, peticion: PeticionCancelarCita, cliente: dict = Depends(requiere_rol("cliente"))):
    """
    El cliente cancela su propia cita. Solo se pueden cancelar citas activas y futuras.
    Al quedar 'cancelada', el horario vuelve a estar libre en la agenda del tatuador.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT cliente_id, estado, fecha_cita FROM citas WHERE id = %s FOR UPDATE;",
            (cita_id,),
        )
        cita = cursor.fetchone()
        if not cita:
            raise HTTPException(status_code=404, detail="La cita no existe.")
        if str(cita["cliente_id"]) != cliente["id"]:
            raise HTTPException(status_code=403, detail="Solo el cliente que agendó la cita puede cancelarla.")
        if str(cita["estado"]).lower() not in ESTADOS_ACTIVOS:
            raise HTTPException(status_code=409, detail=f"La cita ya está '{cita['estado']}' y no se puede cancelar.")
        if a_hora_estudio(cita["fecha_cita"]) <= ahora_estudio():
            raise HTTPException(status_code=409, detail="No se puede cancelar una cita que ya pasó.")

        notas = f"Cancelada por el cliente: {peticion.motivo}" if peticion.motivo else None
        cursor.execute(
            """
            UPDATE citas
            SET estado = 'cancelada',
                notas_adicionales = CASE WHEN %s::text IS NULL THEN notas_adicionales
                                         ELSE CONCAT_WS(E'\\n', notas_adicionales, %s::text) END
            WHERE id = %s;
            """,
            (notas, notas, cita_id),
        )
        conn.commit()
        return {"status": "success", "mensaje": "Cita cancelada. El horario quedó libre.", "cita_id": cita_id, "estado": "cancelada"}
    except HTTPException:
        conn.rollback()
        raise
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error al cancelar la cita: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.patch("/{cita_id}/reagendar")
def reagendar_cita(cita_id: str, peticion: PeticionReagendarCita, tatuador: dict = Depends(requiere_rol("tatuador"))):
    """
    El tatuador mueve una de sus citas a otra fecha y hora. La nueva fecha debe estar libre
    en su agenda (sin contar la propia cita). La cita queda en estado 'reagendada'.
    """
    nueva_fecha = _validar_fecha_futura(peticion.nueva_fecha)

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        _bloquear_agenda(cursor, tatuador["id"])
        cursor.execute("SELECT tatuador_id, horas_duracion, estado FROM citas WHERE id = %s FOR UPDATE;", (cita_id,))
        cita = cursor.fetchone()
        if not cita:
            raise HTTPException(status_code=404, detail="La cita no existe.")
        if str(cita["tatuador_id"]) != tatuador["id"]:
            raise HTTPException(status_code=403, detail="Solo el tatuador asignado puede reagendar esta cita.")
        if str(cita["estado"]).lower() not in ESTADOS_ACTIVOS:
            raise HTTPException(status_code=409, detail=f"La cita está '{cita['estado']}' y no se puede reagendar.")

        choque = _buscar_choque(cursor, tatuador["id"], nueva_fecha, cita["horas_duracion"], excluir_cita_id=cita_id)
        if choque:
            raise _error_choque(choque)

        notas = f"Reagendada por el tatuador: {peticion.motivo}" if peticion.motivo else None
        cursor.execute(
            """
            UPDATE citas
            SET fecha_cita = %s,
                estado = 'reagendada',
                notas_adicionales = CASE WHEN %s::text IS NULL THEN notas_adicionales
                                         ELSE CONCAT_WS(E'\\n', notas_adicionales, %s::text) END
            WHERE id = %s;
            """,
            (nueva_fecha, notas, notas, cita_id),
        )
        conn.commit()
        return {
            "status": "success",
            "mensaje": "Cita reagendada.",
            "cita_id": cita_id,
            "nueva_fecha": peticion.nueva_fecha,
            "estado": "reagendada",
        }
    except HTTPException:
        conn.rollback()
        raise
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error al reagendar la cita: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/")
def obtener_citas_combinadas(usuario: dict = Depends(usuario_actual)):
    """
    Citas de la sesión actual combinadas con los datos del diseño de la IA, el precio pactado y las
    horas de duración. Un cliente ve solo sus citas; un tatuador, solo las de su agenda.
    URL en Postman: GET http://127.0.0.1:8000/citas/  (con el encabezado Authorization: Bearer <token>)
    """
    conn = get_db_connection()
    cursor = conn.cursor()

    columna = "c.tatuador_id" if usuario["rol"] == "tatuador" else "c.cliente_id"
    query = f"""
        SELECT c.id as cita_id, c.cliente_id, c.tatuador_id, c.fecha_cita, c.precio_pactado, c.horas_duracion, c.estado, c.notas_adicionales,
               d.prompt_utilizado, d.s3_url_imagen as url_diseno_ia
        FROM citas c
        LEFT JOIN disenos_ia d ON c.diseno_id = d.id
        WHERE {columna}::text = %s
        ORDER BY c.fecha_cita ASC;
    """
    cursor.execute(query, (usuario["id"],))
    agenda = cursor.fetchall()

    cursor.close()
    conn.close()

    return {"status": "success", "total_citas": len(agenda), "citas_combinadas": agenda}
