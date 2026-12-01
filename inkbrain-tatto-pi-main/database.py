# database.py
import os  # <-- NUEVO: Para leer variables del entorno
import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import HTTPException

# Usamos os.getenv("VARIABLE", "VALOR_POR_DEFECTO")
# Si el sistema detecta que está en Docker, usará los valores del contenedor.
# Si lo corres normal en tu PC, usará tus datos de siempre ("localhost", "PSQL123", etc.)
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "database": os.getenv("DB_NAME", "inkbrain_db"),
    "user": os.getenv("DB_USER", "postgres"),
    "password": os.getenv("DB_PASSWORD", "PSQL123"),
    "port": os.getenv("DB_PORT", "5432")
}

def get_db_connection():
    try:
        conn = psycopg2.connect(**DB_CONFIG, cursor_factory=RealDictCursor)
        return conn
    except Exception as e:
        print(f"Error de BD: {e}")
        raise HTTPException(status_code=500, detail="Error de conexión con la base de datos")