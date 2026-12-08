// Comprobantes de cita firmados digitalmente por la API (Ed25519).
// El archivo se descarga tal cual lo firmó el servidor: cualquier cambio invalida la firma.
export function descargarComprobante(documento) {
  const blob = new Blob([JSON.stringify(documento, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `comprobante-inkbrain-${String(documento.comprobante?.folio || 'cita').slice(0, 8)}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function leerArchivoJSON(archivo) {
  const texto = await archivo.text();
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}
