# routers/pagos.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db_connection
from datetime import datetime

router = APIRouter(
    prefix="/pagos",
    tags=["Módulo de Pagos y Facturación"]
)

# --- MODELO DE DATOS ---
class PeticionRegistrarPago(BaseModel):
    cita_id: str
    monto_total: float
    monto_anticipo: float
    estado_pago: str      
    metodo_pago: str      

# --- ENDPOINTS ---

@router.post("/registrar")
def registrar_pago(peticion: PeticionRegistrarPago):
    # --- 1. VALIDACIONES DE INTEGRIDAD FINANCIERA (ANTI-NEGATIVOS) ---
    if peticion.monto_total <= 0:
        raise HTTPException(status_code=400, detail="El monto total del tatuaje debe ser mayor a cero.")
        
    if peticion.monto_anticipo < 0:
        raise HTTPException(status_code=400, detail="El monto del anticipo no puede ser un número negativo.")
        
    if peticion.monto_anticipo > peticion.monto_total:
        raise HTTPException(status_code=400, detail="Fraude detectado: El anticipo no puede ser mayor que el monto total.")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # --- 2. VALIDACIÓN: BLOQUEO DE PAGOS DUPLICADOS PARA UNA MISMA CITA ---
        cursor.execute("SELECT id FROM pagos WHERE cita_id = %s;", (peticion.cita_id,))
        pago_existente = cursor.fetchone()
        
        if pago_existente:
            raise HTTPException(
                status_code=400, 
                detail="Error: Ya existe un registro de pago/anticipo para esta cita. No se permiten duplicados."
            )

        # --- 3. VALIDAR QUE LA CITA EXISTA EN EL SISTEMA ---
        cursor.execute("SELECT id FROM citas WHERE id = %s;", (peticion.cita_id,))
        cita = cursor.fetchone()
        
        if not cita:
            raise HTTPException(status_code=404, detail="La cita especificada no existe.")
            
        # --- 4. CAPTURAR FECHA Y HORA ACTUAL ---
        fecha_actual = datetime.now()
            
        # --- 5. INSERTAR EL REGISTRO EN LA TABLA PAGOS ---
        query_pago = """
            INSERT INTO pagos (cita_id, monto_total, monto_anticipo, estado_pago, metodo_pago, fecha_pago)
            VALUES (%s, %s, %s, %s, %s, %s) RETURNING id, fecha_pago;
        """
        cursor.execute(query_pago, (
            peticion.cita_id,
            peticion.monto_total,
            peticion.monto_anticipo,
            peticion.estado_pago,
            peticion.metodo_pago,
            fecha_actual
        ))
        nuevo_pago = cursor.fetchone()

        # --- 6. ACTUALIZAR EL ESTADO DE LA CITA AUTOMÁTICAMENTE ---
        query_actualizar_cita = """
            UPDATE citas 
            SET estado = 'confirmada' 
            WHERE id = %s;
        """
        cursor.execute(query_actualizar_cita, (peticion.cita_id,))
        
        # Si todo marchó bien en ambos pasos, confirmamos la transacción
        conn.commit()

        return {
            "status": "success",
            "mensaje": "¡Pago registrado y cita confirmada exitosamente!",
            "detalle_pago": {
                "pago_id": nuevo_pago['id'],
                "cita_id": peticion.cita_id,
                "monto_total": peticion.monto_total,
                "monto_anticipo": peticion.monto_anticipo,
                "estado_pago": peticion.estado_pago,
                "metodo_pago": peticion.metodo_pago,
                "fecha_pago": nuevo_pago['fecha_pago']
            }
        }

    except HTTPException as http_err:
        # Si es un error controlado por nosotros (como el duplicado), relanzarlo directamente
        conn.rollback()
        raise http_err
    except Exception as e:
        # Si es un colapso de la base de datos, hacer rollback e informar
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error en la transacción: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/{cita_id}")
def obtener_pagos_por_cita(cita_id: str):
    """
    Devuelve todo el historial de pagos asociados a una cita.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    query = """
        SELECT id, monto_total, monto_anticipo, estado_pago, metodo_pago, fecha_pago 
        FROM pagos 
        WHERE cita_id = %s
        ORDER BY fecha_pago DESC;
    """
    cursor.execute(query, (cita_id,))
    historial_pagos = cursor.fetchall()
    
    cursor.close()
    conn.close()
    
    return {"status": "success", "total_registros": len(historial_pagos), "pagos": historial_pagos}