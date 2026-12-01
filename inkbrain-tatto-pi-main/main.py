from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from routers import usuarios, citas, disenos, pagos, perfiles_tatuadores, gamificacion_puntos
import os

app = FastAPI(
    title="InkBrain Tattoo API",
    description="Monolito Modular con Integración Real de Inteligencia Artificial",
    version="3.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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