// Cotización estimada que se muestra en pantalla. Es la misma fórmula que cotizar_cita en
// services/cotizador.py: el precio que se guarda con la cita lo calcula la API con ella.
// Igual que TARIFA_BASE_POR_DEFECTO en el backend: se usa si el tatuador no tiene tarifa definida.
export const TARIFA_BASE_POR_DEFECTO = 1000;

export function calcularCotizacion(params, tarifaBase = TARIFA_BASE_POR_DEFECTO) {
  const estiloMultiplier = {
    'Fine Line': 1.0,
    'Blackwork': 1.15,
    'Neo-Tradicional': 1.3,
    'Realismo': 1.5,
    'Cyber-Sigilism': 1.2,
  }[params.estilo] || 1.1;

  const colorExtra = params.color === 'Full Color' ? 650 : 0;
  const precioPorCm = 135 * estiloMultiplier;
  return Math.round((tarifaBase + params.tamano * precioPorCm + colorExtra) / 50) * 50;
}
