# routers/usuarios.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_db_connection

router = APIRouter(
    prefix="/usuarios",
    tags=["Módulo de Usuarios"]
)

# --- MODELO DE DATOS PARA REGISTRO ---
class PeticionRegistrarUsuario(BaseModel):
    nombre: str
    email: str
    contrasena: str
    rol: str  # Aquí definiremos si es 'cliente' o 'tatuador'

# --- ENDPOINTS ---

@router.post("/registrar")
def registrar_usuario(usuario: PeticionRegistrarUsuario):
    """
    Registra un nuevo usuario (cliente o tatuador) mapeando 'contrasena' a 'password_hash'.
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # 1. Validar que el correo no esté registrado ya
        cursor.execute("SELECT id FROM usuarios WHERE email = %s;", (usuario.email,))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="El correo electrónico ya está registrado.")
            
        # 2. Insertar usando la columna exacta 'password_hash'
        query = """
            INSERT INTO usuarios (nombre, email, password_hash, rol)
            VALUES (%s, %s, %s, %s) RETURNING id;
        """
        cursor.execute(query, (
            usuario.nombre, 
            usuario.email, 
            usuario.contrasena,  # El valor viene de Postman como 'contrasena'
            usuario.rol
        ))
        nuevo_usuario = cursor.fetchone()
        conn.commit()
        
        return {
            "status": "success",
            "mensaje": "Usuario registrado exitosamente.",
            "usuario_id": nuevo_usuario['id']
        }
        
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error al registrar usuario: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/obtener")
def obtener_usuarios():
    """
    Tu endpoint GET actual para listar usuarios
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, nombre, email, rol FROM usuarios;")
    usuarios = cursor.fetchall()
    cursor.close()
    conn.close()
    return {"status": "success", "usuarios": usuarios}