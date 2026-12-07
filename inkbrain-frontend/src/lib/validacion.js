// Validaciones rápidas de formularios. La API vuelve a validar todo.
const PARECE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const pareceCorreo = (texto) => PARECE_CORREO.test(String(texto).trim());

// Tarifa base escrita en un campo: '' = sin definir (null), número >= 0, o NaN si no es válida.
export function leerTarifa(texto) {
  if (texto === '' || texto === null || texto === undefined) return null;
  const numero = Number(texto);
  return numero >= 0 ? numero : NaN;
}
