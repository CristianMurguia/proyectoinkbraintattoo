from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from routers import usuarios, citas, disenos, pagos, perfiles_tatuadores, gamificacion_puntos
from services.esquema import aplicar_migraciones
import os


@asynccontextmanager
async def al_iniciar(app):
    aplicar_migraciones()
    yield


app = FastAPI(
    title="InkBrain Tattoo API",
    description="Monolito Modular con Integración Real de Inteligencia Artificial",
    version="3.0.0",
    lifespan=al_iniciar,
)

# Orígenes del frontend permitidos (separados por coma). En Render: la URL pública del frontend.
ORIGENES = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_URL", "http://localhost:5173").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGENES,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

if not os.path.exists("static"):
    os.makedirs("static")

app.mount("/static", StaticFiles(directory="static"), name="static")

app.include_router(usuarios.router)
app.include_router(citas.router)
app.include_router(disenos.router)
app.include_router(pagos.router)
app.include_router(perfiles_tatuadores.router)
app.include_router(gamificacion_puntos.router)

@app.get("/")
def inicio():
    return {"mensaje": "¡Bienvenido al Monolito Modular de InkBrain Tattoo con IA Real!"}