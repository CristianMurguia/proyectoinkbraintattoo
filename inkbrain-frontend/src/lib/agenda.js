// Reglas de agenda del lado del cliente. Son las mismas que aplica el backend en routers/citas.py:
// una cita ocupa al tatuador desde su hora de inicio durante `duracion_horas`, y dos citas chocan
// si una empieza antes de que la otra termine. Las citas canceladas o rechazadas liberan el horario.
import { HORARIOS } from '../data/demo';

export const ESTADOS_ACTIVOS = ['pendiente', 'confirmada', 'reagendada'];
export const DURACION_POR_DEFECTO = 2;

export const esActiva = (cita) => ESTADOS_ACTIVOS.includes(String(cita.estado || '').toLowerCase());

// Duración estimada de la sesión según el tamaño (cm): 1 h base + 1 h por cada 10 cm,
// redondeada a media hora y con tope de 6 h. Es una estimación para la demo: cuando el frontend
// use la API, la duración real la calcula services/cotizador.py.
export function estimarDuracionHoras(tamanoCm) {
  const horas = 1 + Number(tamanoCm || 0) / 10;
  return Math.min(6, Math.max(1, Math.round(horas * 2) / 2));
}

// "2026-12-10" + "14:00" -> minutos desde la época (en hora local). null si falta algo.
function inicioEnMinutos(fecha, hora) {
  const f = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(fecha || ''));
  const h = /^(\d{1,2}):(\d{2})/.exec(String(hora || ''));
  if (!f || !h) return null;
  const d = new Date(Number(f[1]), Number(f[2]) - 1, Number(f[3]), Number(h[1]), Number(h[2]));
  return d.getTime() / 60000;
}

function intervalo({ fecha, hora, duracion_horas }) {
  const inicio = inicioEnMinutos(fecha, hora);
  if (inicio === null) return null;
  return { inicio, fin: inicio + Number(duracion_horas || DURACION_POR_DEFECTO) * 60 };
}

// Primera cita activa del mismo tatuador que se cruza con la propuesta, o null si está libre.
export function buscarChoque(citas, propuesta, excluirId = null) {
  const nueva = intervalo(propuesta);
  if (!nueva) return null;
  return citas.find((c) => {
    if (c.id === excluirId || !esActiva(c)) return false;
    if (String(c.tatuador_id) !== String(propuesta.tatuador_id)) return false;
    const otra = intervalo(c);
    return otra && otra.inicio < nueva.fin && nueva.inicio < otra.fin;
  }) || null;
}

export function yaPaso(fecha, hora, ahora = new Date()) {
  const inicio = inicioEnMinutos(fecha, hora);
  return inicio !== null && inicio <= ahora.getTime() / 60000;
}

// Horarios del día para un tatuador, marcando los que no se pueden elegir.
// Devuelve [{ value, label, disabled, motivo }] listo para <ChipGroup>.
export function opcionesDeHorario({ citas, tatuador_id, fecha, duracion_horas, excluirId = null, ahora = new Date() }) {
  return HORARIOS.map((hora) => {
    if (!fecha) return { value: hora, label: hora, disabled: true, motivo: 'Elige una fecha' };
    if (yaPaso(fecha, hora, ahora)) return { value: hora, label: hora, disabled: true, motivo: 'Ya pasó' };
    const choque = buscarChoque(citas, { tatuador_id, fecha, hora, duracion_horas }, excluirId);
    if (choque) return { value: hora, label: hora, disabled: true, motivo: 'Ocupado' };
    return { value: hora, label: hora, disabled: false, motivo: null };
  });
}

// Orden cronológico para la agenda.
export function ordenarPorFecha(citas) {
  return [...citas].sort((a, b) => (inicioEnMinutos(a.fecha, a.hora) ?? 0) - (inicioEnMinutos(b.fecha, b.hora) ?? 0));
}
