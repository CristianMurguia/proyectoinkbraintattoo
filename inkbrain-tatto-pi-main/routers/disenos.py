# routers/disenos.py
from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel
from database import get_db_connection
import requests
import urllib.parse
from services.cotizador import calcular_precio_y_tiempo 
import os
try:
    from rembg import remove
except BaseException:
    def remove(data):
        return data
from PIL import Image
import io

router = APIRouter(
    prefix="/disenos",
    tags=["Módulo de Diseños IA"]
)

# --- MODELOS DE DATOS (PYDANTIC) ---

class PeticionIA(BaseModel):
    cliente_id: str
    prompt: str

class PeticionCotizacion(BaseModel):
    diseno_id: str
    ancho_cm: float
    alto_cm: float
    complejidad: str # Valores permitidos: 'Bajo', 'Medio', 'Alto'


# --- WORKER ASÍNCRONO DE INTELIGENCIA ARTIFICIAL ---

def worker_ia_pollinations(diseno_id: str, prompt_cliente: str):
    """
    Worker con Pollinations.ai: Genera la imagen de manera asíncrona,
    la descarga y la guarda localmente en la carpeta 'static'.
    """
    print(f"\n[IA POLLINATIONS] Procesando diseño asíncrono para el ID: {diseno_id}...")
    
    prompt_optimizado = f"Tattoo flash sheet art of {prompt_cliente}, white background, fine line style, digital vector art, high resolution"
    prompt_seguro = urllib.parse.quote(prompt_optimizado)
    url_ia = f"https://image.pollinations.ai/prompt/{prompt_seguro}?width=512&height=512&enhance=true"
    
    try:
        print(f"[IA POLLINATIONS] Descargando imagen desde los servidores de la IA...")
        respuesta = requests.get(url_ia, timeout=30)
        
        if respuesta.status_code == 200:
            ruta_guardado = f"static/{diseno_id}.png"
            
            with open(ruta_guardado, "wb") as archivo:
                archivo.write(respuesta.content)
            
            url_web_local = f"http://localhost:8000/static/{diseno_id}.png"
            
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE disenos_ia SET s3_url_imagen = %s WHERE id = %s;",
                (url_web_local, diseno_id)
            )
            conn.commit()
            cursor.close()
            conn.close()
            
            print(f"[IA SUCCESS] ¡Tatuaje guardado con éxito en: {ruta_guardado}!\n")
        else:
            print(f"[IA ERROR] El servidor de la IA respondió con código: {respuesta.status_code}")
            
    except Exception as e:
        print(f"[IA CRITICAL ERROR] Falló la descarga de la imagen: {e}")


# --- ENDPOINTS (RUTAS HTTP) ---

@router.post("/generar")
def generar_diseno(pedido: PeticionIA, background_tasks: BackgroundTasks):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        query = """
            INSERT INTO disenos_ia (cliente_id, prompt_utilizado, s3_url_imagen)
            VALUES (%s, %s, 'procesando...') RETURNING id;
        """
        cursor.execute(query, (pedido.cliente_id, pedido.prompt))
        nuevo_id = cursor.fetchone()['id']
        conn.commit()
        
        background_tasks.add_task(worker_ia_pollinations, str(nuevo_id), pedido.prompt)
        
        return {
            "status": "success",
            "mensaje": "Diseño encolado con éxito usando Pollinations Engine.",
            "diseno_id": nuevo_id,
            "s3_url_imagen": "procesando..."
        }
    except Exception as e:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Error en BD: {str(e)}")
    finally:
        cursor.close()
        conn.close()


@router.get("/{diseno_id}")
def consultar_diseno(diseno_id: str):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT id, prompt_utilizado, s3_url_imagen, fecha_generacion FROM disenos_ia WHERE id = %s;",
        (diseno_id,)
    )
    resultado = cursor.fetchone()
    cursor.close()
    conn.close()
    
    if not resultado:
        raise HTTPException(status_code=404, detail="El ID del diseño no existe.")
        
    return {"status": "success", "data": resultado}


@router.post("/cotizar")
def calcular_cotizacion(datos: PeticionCotizacion):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM disenos_ia WHERE id = %s;", (datos.diseno_id,))
    diseno_existe = cursor.fetchone()
    cursor.close()
    conn.close()
    
    if not diseno_existe:
        raise HTTPException(status_code=404, detail="El ID del diseño proporcionado no existe en el sistema.")

    calculo = calcular_precio_y_tiempo(datos.ancho_cm, datos.alto_cm, datos.complejidad)

    return {
        "status": "success",
        "algoritmo": "Modelo de Estimación Paramétrica InkBrain v1.0",
        "datos_analizados": {
            "diseno_id": datos.diseno_id,
            "dimensiones": f"{datos.ancho_cm}x{datos.alto_cm} cm",
            "area_total_cm2": calculo["area_total_cm2"],
            "nivel_complejidad": calculo["nivel_complejidad"],
            "multiplicador_complejidad": calculo["multiplicador_complejidad"]
        },
        "resultado_cotizacion": {
            "precio_base_insumos": calculo["precio_base_insumos"],
            "precio_sugerido_final": calculo["precio_sugerido_final"],
            "moneda": "MXN",
            "horas_estimadas_sesion": calculo["horas_estimadas_sesion"],
            "mensaje_advertencia": "Este precio es una estimación automatizada para el estudio. Sujeto a cambios menores por el artista."
        }
    }

@router.post("/{diseno_id}/preparar-ar")
def preparar_imagen_ar(diseno_id: str):
    ruta_original = f"static/{diseno_id}.png"
    ruta_ar = f"static/{diseno_id}_ar.png"
    
    if not os.path.exists(ruta_original):
        raise HTTPException(
            status_code=404, 
            detail="La imagen original no existe. Verifique el ID."
        )
    
    try:
        with open(ruta_original, 'rb') as archivo_entrada:
            input_data = archivo_entrada.read()
        
        print(f"[AR ENGINE] Procesando transparencia para {diseno_id}...")
        output_data = remove(input_data)
        
        with open(ruta_ar, 'wb') as archivo_salida:
            archivo_salida.write(output_data)
            
        url_web_ar = f"http://localhost:8000/static/{diseno_id}_ar.png"
        
        return {
            "status": "success",
            "mensaje": "Fondo eliminado exitosamente. Imagen lista para motor AR.",
            "diseno_id": diseno_id,
            "url_ar_transparente": url_web_ar
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Error procesando la imagen para AR: {str(e)}"
        )