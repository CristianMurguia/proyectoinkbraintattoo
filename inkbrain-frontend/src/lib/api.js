// Cliente de la API y manejo de la sesión guardada en el navegador.
import { API_URL as API_URL_POR_DEFECTO } from '../data/opciones';

export const API_URL = (import.meta.env.VITE_API_URL || API_URL_POR_DEFECTO).replace(/\/$/, '');

const CLAVE_SESION = 'inkbrain.sesion';

export class ErrorApi extends Error {
  constructor(mensaje, status, codigo = null) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo; // p. ej. 'correo_sin_confirmar' o 'cuenta_de_baja'
  }
}

// FastAPI responde { detail: "texto" }, { detail: { codigo, mensaje } } o, si falla la validación,
// { detail: [{ msg }] }.
function mensajeDeError(datos, status) {
  const detalle = datos?.detail;
  if (typeof detalle === 'string') return detalle;
  if (detalle?.mensaje) return detalle.mensaje;
  if (Array.isArray(detalle) && detalle[0]?.msg) return detalle[0].msg.replace(/^Value error, /, '');
  return status >= 500 ? 'El servidor tuvo un problema. Inténtalo de nuevo.' : 'No se pudo completar la solicitud.';
}

export async function apiFetch(ruta, { method = 'GET', body, token } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ErrorApi('No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.', 0);
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new ErrorApi(mensajeDeError(datos, respuesta.status), respuesta.status, datos?.detail?.codigo ?? null);
  return datos;
}

export function leerSesion() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE_SESION));
    return sesion?.token && sesion?.usuario ? sesion : null;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ token: sesion.token, usuario: sesion.usuario }));
}

export function borrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
}

// Un enlace de verificación solo sirve una vez. Si React ejecuta el efecto dos veces (modo estricto),
// ambas llamadas comparten la misma petición en lugar de gastar el enlace dos veces.
const verificaciones = new Map();
export function verificarCorreo(token) {
  if (!verificaciones.has(token)) {
    verificaciones.set(token, apiFetch('/usuarios/verificar', { method: 'POST', body: { token } }));
  }
  return verificaciones.get(token);
}

// El código de vuelta de Google sirve una sola vez: si React monta la pantalla dos veces
// (modo estricto en desarrollo), las dos esperan la misma petición.
const canjesGoogle = new Map();
export function canjearGoogle(codigo) {
  if (!canjesGoogle.has(codigo)) {
    canjesGoogle.set(codigo, apiFetch('/auth/google/canjear', { method: 'POST', body: { codigo } }));
  }
  return canjesGoogle.get(codigo);
}
