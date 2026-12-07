// Aplica el modo claro u oscuro antes de pintar para evitar un destello.
// Va en un archivo aparte (no en línea) para que la Content-Security-Policy prohíba scripts en línea.
(function () {
  var guardado = null;
  try { guardado = localStorage.getItem('inkbrain-tema'); } catch { /* sin almacenamiento */ }
  var oscuro = guardado ? guardado === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-bs-theme', oscuro ? 'dark' : 'light');
})();
