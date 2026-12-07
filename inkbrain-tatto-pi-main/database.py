# database.py
import os
import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import HTTPException

# Dos formas de configurar la conexión:
# 1. DATABASE_URL (la de Neon, p. ej. postgresql://usuario:clave@host/base?sslmode=require).
# 2. Variables sueltas DB_HOST, DB_NAME, etc. En Docker las pone docker-compose.yml; si corres la API
#    directo en tu PC, se usan los valores por defecto ("localhost", "PSQL123", etc.).
DATABASE_URL = os.getenv("DATABASE_URL")

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "database": os.getenv("DB_NAME", "inkbrain_db"),
    "user": os.getenv("DB_USER", "postgres"),
    "password": os.getenv("DB_PASSWORD", "PSQL123"),
    "port": os.getenv("DB_PORT", "5432")
}

def get_db_connection():
    try:
        if DATABASE_URL:
            return psycopg2.connect(DATABASE_URL, cursor_factory=RealDictCursor, connect_timeout=10)
        return psycopg2.connect(**DB_CONFIG, cursor_factory=RealDictCursor)
    except Exception as e:
        print(f"Error de BD: {e}")
        raise HTTPException(status_code=500, detail="Error de conexión con la base de datos")
