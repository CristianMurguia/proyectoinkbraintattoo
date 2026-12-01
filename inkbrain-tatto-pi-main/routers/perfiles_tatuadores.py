# routers/perfiles_tatuadores.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db_connection

router = APIRouter(
    prefix="/tatuadores",
    tags=["Módulo de Perfiles de Tatuadores"]
)

# --- MODELO DE DATOS ---
class PeticionPerfilTatuador(BaseModel):
    usuario_id: str
    especialidad: str
    tarifa_base: float
    bio: str

# --- ENDPOINTS ---

@router.post("/crear-o-actualizar")
def crear_o_actualizar_perfil(perfil: PeticionPerfilTatuador):
    """
    Crea el perfil profesional de un tatuador o lo actualiza si ya existe uno.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # 1. Verificar si el usuario existe
        cursor.execute("SELECT id, rol FROM usuarios WHERE id = %s;", (perfil.usuario_id,))
        usuario = cursor.fetchone()
        
        if not usuario:
            raise HTTPException(status_code=404, detail="El usuario especificado no existe.")
            
        # --- VALIDACIÓN ESTRICTA DE ROL ---
        if usuario['rol'].lower() != 'tatuador':
            raise HTTPException(
                status_code=403, 
                detail=f"Operación denegada. El usuario tiene rol de '{usuario['rol']}'. Solo los tatuadores pueden tener un perfil profesional."
            )
            
        # 2. Insertar o actualizar usando UPSERT (ON CONFLICT) basado en el usuario_id
        query = """
            INSERT INTO perfiles_tatuadores (usuario_id, specialty, tarifa_base, bio)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (usuario_id) 
            DO UPDATE SET 
                especialidad = EXCLUDED.especialidad,
                tarifa_base = EXCLUDED.tarifa_base,
                bio = EXCLUDED.bio
            RETURNING id;
        """
        
        query_corregida = """
            INSERT INTO perfiles_tatuadores (usuario_id, especialidad, tarifa_base, bio)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (usuario_id) 
            DO UPDATE SET 
                especialidad = EXCLUDED.especialidad,
                tarifa_base = EXCLUDED.tarifa_base,
                bio = EXCLUDED.bio
            RETURNING id;
        """
        
        cursor.execute(query_corregida, (
            perfil.usuario_id,
            perfil.especialidad,
            perfil.tarifa_base,
            perfil.bio
        ))
        
        perfil_id = cursor.fetchone()['id']
        conn.commit()
        
        return {
            "status": "success",
            "mensaje": "Perfil de tatuador guardado correctamente.",
            "perfil_id": perfil_id
        }
        
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error al gestionar el perfil: {str(e)}")
    finally:
        cursor.close()
        conn.close()

@router.get("/")
def listar_tatuadores():
    """
    Devuelve la lista de todos los tatuadores con su información de usuario combinada.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Hacemos un JOIN para traer el nombre y correo desde la tabla usuarios
    query = """
        SELECT p.id, p.usuario_id, u.nombre, u.email, p.especialidad, p.tarifa_base, p.bio
        FROM perfiles_tatuadores p
        JOIN usuarios u ON p.usuario_id = u.id;
    """
    cursor.execute(query)
    tatuadores = cursor.fetchall()
    
    cursor.close()
    conn.close()
    
    return {"status": "success", "total": len(tatuadores), "tatuadores": tatuadores}