const mxn = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 0,
});

// 3450 -> "$3,450 MXN"
export function formatMXN(valor, { conMoneda = true } = {}) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return '—';
  const texto = mxn.format(numero);
  return conMoneda ? `${texto} MXN` : texto;
}

// "2026-12-10" -> "mié, 10 dic" (con año si no es el actual)
export function formatFecha(fecha) {
  if (!fecha) return 'Sin fecha';
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fecha));
  if (!partes) return String(fecha);
  const d = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
  const opciones = { weekday: 'short', day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opciones.year = 'numeric';
  return d.toLocaleDateString('es-MX', opciones).replace(/\./g, '');
}

// Fecha de hoy en hora local, como la usa <input type="date">: "2026-12-07"
export function hoyISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}

// "Valeria Thorne" -> "VT"
export function iniciales(nombre = '') {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('') || '?';
}
