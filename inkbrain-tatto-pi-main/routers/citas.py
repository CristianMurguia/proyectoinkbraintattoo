# routers/citas.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db_connection
from datetime import datetime
from services.cotizador import calcular_precio_y_tiempo 

router = APIRouter(
    prefix="/citas",
    tags=["Módulo de Citas e Historial"]
)

# --- MODELO DE DATOS ---
class PeticionAgendarCita(BaseModel):
    cliente_id: str
    tatuador_id: str | None = None  
    diseno_id: str                  
    fecha_cita: str                 
    ancho_cm: float                 
    alto_cm: float
    complejidad: str                
    notas_adicionales: str | None = None  

# --- ENDPOINTS ---

@router.post("/agendar")
def agendar_cita(pedido: PeticionAgendarCita):
    """
    Flujo Comercial Completo: Registra la cita usando los nombres exactos
    de tu tabla, ejecutando el cotizador asíncrono en el proceso.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Validar que el diseño de la IA realmente exista
    cursor.execute("SELECT id FROM disenos_ia WHERE id = %s;", (pedido.diseno_id,))
    diseno_existe = cursor.fetchone()
    
    if not diseno_existe:
        cursor.close()
        conn.close()
        raise HTTPException(status_code=404, detail="El diseno_id proporcionado no existe.")

    # 2. Validar el formato de la fecha
    try:
        fecha_validada = datetime.strptime(pedido.fecha_cita, "%Y-%m-%d %H:%M")
    except ValueError:
        cursor.close()
        conn.close()
        raise HTTPException(status_code=400, detail="Formato inválido. Use 'YYYY-MM-DD HH:MM'")

    # 3. Calcular la cotización con el servicio refactorizado
    try:
        cotizacion = calcular_precio_y_tiempo(pedido.ancho_cm, pedido.alto_cm, pedido.complejidad)
    except HTTPException as e:
        cursor.close()
        conn.close()
        raise e

    # 4. Insertar usando los campos, el estado en minúscula y las notas adicionales
    try:
        # <-- 2. Agregada la columna y el marcador %s al final de la consulta SQL
        query = """
            INSERT INTO citas (cliente_id, tatuador_id, diseno_id, fecha_cita, precio_pactado, horas_duracion, estado, notas_adicionales)
            VALUES (%s, %s, %s, %s, %s, %s, 'pendiente', %s) RETURNING id;
        """
        
        cursor.execute(query, (
            pedido.cliente_id,
            pedido.tatuador_id,
            pedido.diseno_id,
            fecha_validada,
            cotizacion["precio_sugerido_final"],  
            cotizacion["horas_estimadas_sesion"],
            pedido.notas_adicionales  # <-- 3. Pasamos el valor a la base de datos
        ))
        
        nueva_cita_id = cursor.fetchone()['id']
        conn.commit()

        return {
            "status": "success",
            "mensaje": "¡Cita agendada con éxito y cotización guardada!",
            "cita_id": nueva_cita_id,
            "agenda_confirmada": {
                "cliente_id": pedido.cliente_id,
                "fecha_reserva": pedido.fecha_cita,
                "horas_bloqueadas": cotizacion["horas_estimadas_sesion"],
                "notas_adicionales": pedido.notas_adicionales  # Se muestra en la respuesta del JSON
            },
            "detalles_financieros": {
                "precio_guardado": cotizacion["precio_sugerido_final"],
                "moneda": "MXN"
            }
        }

    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error al registrar en BD: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/")
def obtener_citas_combinadas():
    """
    Ruta Original Restaurada: Devuelve la lista completa de citas combinadas 
    con los datos del diseño de la IA, el precio pactado y las horas de duración.
    URL en Postman: GET http://127.0.0.1:8000/citas/
    """
    conn = get_db_connection()
    cursor = cursor = conn.cursor()
    
    # <-- 5. columna c.notas_adicionales
    query = """
        SELECT c.id as cita_id, c.cliente_id, c.tatuador_id, c.fecha_cita, c.precio_pactado, c.horas_duracion, c.estado, c.notas_adicionales,
               d.prompt_utilizado, d.s3_url_imagen as url_diseno_ia
        FROM citas c
        LEFT JOIN disenos_ia d ON c.diseno_id = d.id
        ORDER BY c.fecha_cita ASC;
    """
    cursor.execute(query)
    agenda = cursor.fetchall()
    
    cursor.close()
    conn.close()
    
    return {"status": "success", "total_citas": len(agenda), "citas_combinadas": agenda}