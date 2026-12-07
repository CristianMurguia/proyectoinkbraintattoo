// Aviso contra Self-XSS: alguien puede pedirle a la víctima que pegue código en la consola
// "para obtener algo gratis" y así robar su sesión.
export function avisoConsola() {
  const titulo = 'color:#d70015;font-size:42px;font-weight:800;-webkit-text-stroke:1px #000;';
  const texto = 'font-size:16px;line-height:1.5;';
  console.log('%c¡Detente!', titulo);
  console.log(
    '%cEsta es una herramienta del navegador para desarrolladores. Si alguien te pidió copiar y pegar algo aquí '
      + 'para "activar una función" o "hackear" una cuenta, es una estafa: le darías acceso a tu cuenta de InkBrain Tattoo.',
    texto,
  );
  console.log('%cSi no sabes exactamente lo que haces, cierra esta ventana.', `${texto}font-weight:700;`);
}
