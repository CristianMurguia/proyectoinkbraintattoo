# routers/gamificacion_puntos.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db_connection
from datetime import datetime

router = APIRouter(
    prefix="/gamificacion",
    tags=["Módulo de Gamificación y Puntos"]
)

# --- MODELO DE DATOS ---
class PeticionSumarPuntos(BaseModel):
    usuario_id: str
    puntos_a_sumar: int

# --- LÓGICA AUXILIAR PARA DETERMINAR EL NIVEL ---
def calcular_nivel(total_puntos: int) -> str:
    if total_puntos < 500:
        return "Bronce"
    elif total_puntos < 1500:
        return "Plata"
    else:
        return "Oro"

# --- ENDPOINTS ---

@router.post("/sumar")
def sumar_puntos_usuario(peticion: PeticionSumarPuntos):
    # --- NUEVA VALIDACIÓN ANTI-NEGATIVOS ---
    if peticion.puntos_a_sumar <= 0:
        raise HTTPException(
            status_code=400, 
            detail="Operación inválida. Los puntos a sumar deben ser un número mayor a cero."
        )
    conn = get_db_connection()
    cursor = conn.cursor()
    fecha_ahora = datetime.now()
    
    try:
        # 1. Validar que el usuario exista en el sistema
        cursor.execute("SELECT id FROM usuarios WHERE id = %s;", (peticion.usuario_id,))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="El usuario especificado no existe.")
            
        # 2. Verificar si ya tiene un registro en la tabla de gamificación
        cursor.execute(
            "SELECT puntos_acumulados FROM gamificacion_puntos WHERE usuario_id = %s;", 
            (peticion.usuario_id,)
        )
        registro_existente = cursor.fetchone()
        
        if registro_existente:
            # CASO A: El usuario ya tiene historial, sumamos y actualizamos
            puntos_actuales = registro_existente['puntos_acumulados']
            nuevos_puntos_totales = puntos_actuales + peticion.puntos_a_sumar
            nuevo_nivel = calcular_nivel(nuevos_puntos_totales)
            
            query_update = """
                UPDATE gamificacion_puntos 
                SET puntos_acumulados = %s, nivel_actual = %s, ultima_actualizacion = %s
                WHERE usuario_id = %s;
            """
            cursor.execute(query_update, (nuevos_puntos_totales, nuevo_nivel, fecha_ahora, peticion.usuario_id))
            mensaje_status = "Puntos acumulados actualizados con éxito."
        else:
            # CASO B: Es la primera vez que el usuario gana puntos, hacemos INSERT
            nuevos_puntos_totales = peticion.puntos_a_sumar
            nuevo_nivel = calcular_nivel(nuevos_puntos_totales)
            
            query_insert = """
                INSERT INTO gamificacion_puntos (usuario_id, puntos_acumulados, nivel_actual, ultima_actualizacion)
                VALUES (%s, %s, %s, %s);
            """
            cursor.execute(query_insert, (peticion.usuario_id, nuevos_puntos_totales, nuevo_nivel, fecha_ahora))
            mensaje_status = "Primer registro de gamificación creado para este usuario."
            
        conn.commit()
        
        return {
            "status": "success",
            "mensaje": mensaje_status,
            "gamificacion": {
                "usuario_id": peticion.usuario_id,
                "puntos_totales": nuevos_puntos_totales,
                "nivel_actual": nuevo_nivel,
                "ultima_actualizacion": fecha_ahora
            }
        }
        
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error en el módulo de gamificación: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/usuario/{usuario_id}")
def obtener_puntos_usuario(usuario_id: str):
    """
    Consulta el estado actual de puntos y nivel de un cliente.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    query = """
        SELECT puntos_acumulados, nivel_actual, ultima_actualizacion 
        FROM gamificacion_puntos 
        WHERE usuario_id = %s;
    """
    cursor.execute(query, (usuario_id,))
    resultado = cursor.fetchone()
    
    cursor.close()
    conn.close()
    
    if not resultado:
        return {
            "status": "success",
            "mensaje": "El usuario aún no cuenta con puntos acumulados.",
            "gamificacion": {"puntos_acumulados": 0, "nivel_actual": "Bronce"}
        }
        
    return {"status": "success", "gamificacion": resultado}