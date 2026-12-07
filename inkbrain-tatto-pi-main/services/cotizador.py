# services/cotizador.py
import math
from fastapi import HTTPException

def calcular_precio_y_tiempo(ancho_cm: float, alto_cm: float, complejidad: str) -> dict:
    """
    Capa de Negocio: Ejecuta el Algoritmo de Estimación Paramétrica
    independientemente del protocolo de red (HTTP).
    """
    PRECIO_BASE = 500.0  # MXN
    COSTO_POR_CM2 = 15.0 # MXN
    HORAS_BASE = 1.0     # Horas mínimas
    
    complejidad_limpia = complejidad.strip().capitalize()
    if complejidad_limpia == "Bajo":
        factor_complejidad = 1.0
    elif complejidad_limpia == "Medio":
        factor_complejidad = 1.5
    elif complejidad_limpia == "Alto":
        factor_complejidad = 2.2
    else:
        raise HTTPException(
            status_code=400, 
            detail="Complejidad no válida. Debe ser: 'Bajo', 'Medio' o 'Alto'."
        )

    area_cm2 = ancho_cm * alto_cm
    precio_sugerido = PRECIO_BASE + (area_cm2 * COSTO_POR_CM2 * factor_complejidad)
    horas_estimadas = round(HORAS_BASE + ((area_cm2 * factor_complejidad) / 50.0), 1)

    return {
        "area_total_cm2": area_cm2,
        "nivel_complejidad": complejidad_limpia,
        "multiplicador_complejidad": factor_complejidad,
        "precio_base_insumos": PRECIO_BASE,
        "precio_sugerido_final": round(precio_sugerido, 2),
        "horas_estimadas_sesion": horas_estimadas
    }

# Cotización de citas: la misma fórmula que muestra el frontend en src/lib/cotizacion.js
ESTILOS = {
    "Fine Line": 1.0,
    "Blackwork": 1.15,
    "Neo-Tradicional": 1.3,
    "Realismo": 1.5,
    "Cyber-Sigilism": 1.2,
}
COLORES = {"Blanco y Negro": 0, "Full Color": 650}
PRECIO_POR_CM = 135
# Si el administrador no definió la tarifa base de un tatuador
TARIFA_BASE_POR_DEFECTO = 1000


def _redondear(valor: float) -> int:
    """Como Math.round de JavaScript: los .5 suben (round() de Python los lleva al par)."""
    return math.floor(valor + 0.5)


def cotizar_cita(estilo: str, tamano_cm: float, color: str, tarifa_base: float) -> float:
    """Tarifa base del tatuador + tamaño por precio por cm según el estilo + extra por color, redondeado a 50."""
    precio = float(tarifa_base) + float(tamano_cm) * PRECIO_POR_CM * ESTILOS.get(estilo, 1.1) + COLORES.get(color, 0)
    return float(_redondear(precio / 50) * 50)


def duracion_cita_horas(tamano_cm: float) -> float:
    """1 h base + 1 h por cada 10 cm, redondeada a media hora, entre 1 y 6 h (igual que src/lib/agenda.js)."""
    horas = 1 + float(tamano_cm) / 10
    return min(6.0, max(1.0, _redondear(horas * 2) / 2))
