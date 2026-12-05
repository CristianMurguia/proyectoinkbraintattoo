// Cálculo de la cotización que se muestra en pantalla.
// Es la misma fórmula que tenía App.jsx; todavía no coincide con services/cotizador.py del backend.
export function calcularCotizacion(params, artists) {
  const artist = artists.find(a => a.id === Number(params.tatuador_id)) || artists[0];
  const estiloMultiplier = {
    'Fine Line': 1.0,
    'Blackwork': 1.15,
    'Neo-Tradicional': 1.3,
    'Realismo': 1.5,
    'Cyber-Sigilism': 1.2,
  }[params.estilo] || 1.1;

  const colorExtra = params.color === 'Full Color' ? 650 : 0;
  const precioPorCm = 135 * estiloMultiplier;
  return Math.round((artist.tarifaBase + params.tamano * precioPorCm + colorExtra) / 50) * 50;
}
