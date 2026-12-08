// Cliente de la API y manejo de la sesión guardada en el navegador.
import { API_URL as API_URL_POR_DEFECTO } from '../data/opciones';

// URL directa de la API: solo para navegar a ella (inicio de sesión con Google).
export const API_URL = (import.meta.env.VITE_API_URL || API_URL_POR_DEFECTO).replace(/\/$/, '');
// Las peticiones van a /api en el mismo dominio del frontend (Render y Vite la reenvían a la API).
// Así la cookie de sesión puede ser SameSite=Strict y el navegador la envía sola.
const BASE_API = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');
const COOKIE_CSRF = 'inkbrain_csrf';
const METODOS_SEGUROS = ['GET', 'HEAD', 'OPTIONS'];

export function leerCookie(nombre) {
  const par = document.cookie.split('; ').find((c) => c.startsWith(`${nombre}=`));
  return par ? decodeURIComponent(par.slice(nombre.length + 1)) : null;
}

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

// La sesión viaja sola en la cookie HttpOnly. En las peticiones que cambian datos se agrega el token
// CSRF (cabecera X-CSRF-Token). `token` solo se usa para los desafíos de la verificación en dos pasos.
export async function apiFetch(ruta, { method = 'GET', body, token } = {}) {
  const csrf = METODOS_SEGUROS.includes(method) ? null : leerCookie(COOKIE_CSRF);
  let respuesta;
  try {
    respuesta = await fetch(`${BASE_API}${ruta}`, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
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
    return sesion?.usuario?.id ? { usuario: sesion.usuario } : null;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  // Solo los datos visibles del usuario (nombre, rol): el token de sesión nunca se guarda aquí
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ usuario: sesion.usuario }));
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
