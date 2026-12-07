// Prepara la imagen del diseño para guardarla con la cita.
// Las URL http(s) (p. ej. la del generador de IA) se guardan tal cual. Las imágenes que solo existen
// en este navegador (blob: de una foto subida, o una plantilla en data:) se reducen y se envían como
// data:image/jpeg en base64, que la API acepta hasta ~1 MB.
const LADO_MAXIMO = 1024;
const MAX_DATA_URL = 1_400_000;

function cargar(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const limite = setTimeout(() => reject(new Error('La imagen tardó demasiado')), 5000);
    img.onload = () => { clearTimeout(limite); resolve(img); };
    img.onerror = (e) => { clearTimeout(limite); reject(e); };
    img.src = src;
  });
}

async function reducir(src, calidad) {
  const img = await cargar(src);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * escala));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * escala));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // las plantillas PNG con transparencia quedan sobre papel blanco
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', calidad);
}

export async function imagenParaGuardar(src) {
  if (!src) return null;
  if (/^https?:\/\//.test(src)) return src;
  if (/^data:image\/(png|jpeg|webp);base64,/.test(src) && src.length <= MAX_DATA_URL) return src;
  try {
    for (const calidad of [0.85, 0.6]) {
      const dataUrl = await reducir(src, calidad);
      if (dataUrl.startsWith('data:image/jpeg') && dataUrl.length <= MAX_DATA_URL) return dataUrl;
    }
  } catch { /* el navegador no pudo leer la imagen: la cita se guarda sin ella */ }
  return null;
}

// Huella SHA-256 (hex) de la imagen tal como se envía: la API la compara para detectar si llegó dañada
// y la guarda para comprobar después que no cambió. Solo para imágenes en data: (las URL las copia el servidor).
export async function huellaSHA256(texto) {
  if (!texto?.startsWith('data:') || !globalThis.crypto?.subtle) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const EXTENSIONES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

function dataUrlABlob(dataUrl) {
  const [cabecera, datos] = dataUrl.split(',');
  const tipo = /^data:([^;]+)/.exec(cabecera)?.[1] || 'image/png';
  const bytes = Uint8Array.from(atob(datos), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: tipo });
}

const nombreSeguro = (texto) => String(texto || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

// Descarga la imagen del diseño. Las que van guardadas en la cita (data:) se bajan como archivo.
// Las de una URL externa (generador de IA) se abren en otra pestaña para guardarlas desde ahí:
// Pollinations rechaza las descargas hechas desde otra página.
export function descargarImagen(src, nombre) {
  if (!src.startsWith('data:')) {
    abrirImagen(src);
    return false;
  }
  const blob = dataUrlABlob(src);
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${nombreSeguro(nombre) || 'diseno'}.${EXTENSIONES[blob.type] || 'png'}`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

// Abre la imagen en otra pestaña. Las data: URL se pasan a blob: porque los navegadores
// bloquean abrir data: directamente.
export function abrirImagen(src) {
  const url = src.startsWith('data:') ? URL.createObjectURL(dataUrlABlob(src)) : src;
  window.open(url, '_blank', 'noopener');
}
