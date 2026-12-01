# services/cotizador.py
from fastapi import HTTPException

def calcular_precio_y_tiempo(ancho_cm: float, alto_cm: float, complejidad: str) -> dict:
    """
    Capa de Negocio: Ejecuta el Algoritmo de Estimación Paramétrica
    independientemente del protocolo de red (HTTP).
    """
    PRECIO_BASE = 500.0  # MXN
    COSTO_POR_CM2 = 15.0 # MXN
    HORAS_BASE = 1.0     # Horas mínimas
    
    # Determinar el factor de complejidad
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

    # Cálculos matemáticos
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