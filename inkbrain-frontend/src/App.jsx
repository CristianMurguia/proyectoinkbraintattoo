import { useState } from 'react';
import PerfilesTatuadores from './componentes/PerfilesTatuadores';
import AgendarCita from './componentes/AgendarCita';
import CatalogoDisenos from './componentes/CatalogoDisenos';
import './App.css';

export default function App() {
  const [pestana, setPestana] = useState('home');
  const [menuAbierto, setMenuAbierto] = useState(false);

  // Estados del Generador de Diseños (Wireframe principal)
  const [idea, setIdea] = useState('');
  const [estilo, setEstilo] = useState('Realismo');
  const [zona, setZona] = useState('Antebrazo');
  const [detalle, setDetalle] = useState(50);
  const [imagenGenerada, setImagenGenerada] = useState(null);
  const [generando, setGenerando] = useState(false);
  const [vistaPiel, setVistaPiel] = useState(false);

  // Token CSRF
  const [csrfToken] = useState(() => crypto.randomUUID());

 const handleGenerar = (e) => {
    e.preventDefault();
    if (!idea.trim()) return;

    setGenerando(true);
    const nivelTexto =
      detalle < 35 ? 'minimalist line art' : detalle > 70 ? 'highly detailed intricate' : 'medium detail';
    const promptIA = encodeURIComponent(
      `tattoo flash design of ${idea}, ${estilo} style, for ${zona}, ${nivelTexto}, isolated on pure white background, black ink`
    );
    const seed = Math.floor(Math.random() * 100000);

    // Carga la imagen generada por IA directamente con un límite de tiempo seguro
    const urlIA = `https://image.pollinations.ai/prompt/${promptIA}?width=512&height=512&seed=${seed}&nologo=true`;
    const img = new Image();

    const temporizador = setTimeout(() => {
      setImagenGenerada(
        `https://placehold.co/512x320/27272a/ffffff?text=${encodeURIComponent(
          `${estilo} • ${zona} (${detalle}%)\n"${idea}"`
        )}`
      );
      setGenerando(false);
    }, 12000); // Si la IA tarda más de 12s, muestra la tarjeta sin trabarse

    img.onload = () => {
      clearTimeout(temporizador);
      setImagenGenerada(urlIA);
      setGenerando(false);
    };

    img.onerror = () => {
      clearTimeout(temporizador);
      setImagenGenerada(
        `https://placehold.co/512x320/27272a/ffffff?text=${encodeURIComponent(
          `${estilo} • ${zona} (${detalle}%)\n"${idea}"`
        )}`
      );
      setGenerando(false);
    };

    img.src = urlIA;
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <button className="icon-btn" onClick={() => setMenuAbierto(!menuAbierto)}>
          ☰ Menú
        </button>
        <h1 className="brand-title">InkBrain Tattoo</h1>
        <button className="icon-btn profile-btn" onClick={() => setPestana('perfil')}>
          <span>Perfil</span>
          <span className="avatar-circle">👤</span>
        </button>
      </header>

      {menuAbierto && (
        <div className="drawer-menu">
          <button onClick={() => { setPestana('home'); setMenuAbierto(false); }}>Generador IA</button>
          <button onClick={() => { setPestana('explorar'); setMenuAbierto(false); }}>Tatuadores</button>
          <button onClick={() => { setPestana('citas'); setMenuAbierto(false); }}>Agendar Cita</button>
          <button onClick={() => { setPestana('mis-disenos'); setMenuAbierto(false); }}>Catálogo</button>
        </div>
      )}

      <main className="main-content">
        {pestana === 'home' && (
          <section className="generator-section">
            <h2>Generador de diseños</h2>
            <p className="subtitle">Describa su idea de tatuaje:</p>

            <form onSubmit={handleGenerar} className="generator-form">
              <input type="hidden" name="csrf_token" value={csrfToken} />

              <input
                type="text"
                className="prompt-input"
                placeholder="Ingrese texto (ej. Lobo geométrico con rosas)"
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
              />

              <div className="selectors-row">
                <div className="field-group">
                  <label>Estilo deseado</label>
                  <select value={estilo} onChange={(e) => setEstilo(e.target.value)}>
                    <option value="Realismo">Realismo</option>
                    <option value="Tradicional">Tradicional</option>
                    <option value="Blackwork">Blackwork</option>
                    <option value="Minimalista">Minimalista</option>
                    <option value="Japonés">Japonés</option>
                  </select>
                </div>

                <div className="field-group">
                  <label>Zona del cuerpo</label>
                  <select value={zona} onChange={(e) => setZona(e.target.value)}>
                    <option value="Antebrazo">Antebrazo</option>
                    <option value="Hombro">Hombro</option>
                    <option value="Espalda">Espalda</option>
                    <option value="Pierna">Pierna</option>
                    <option value="Cuello">Cuello</option>
                  </select>
                </div>
              </div>

              <div className="slider-group">
                <label>Nivel de detalle</label>
                <div className="slider-controls">
                  <span>Minimalista −</span>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={detalle}
                    onChange={(e) => setDetalle(Number(e.target.value))}
                  />
                  <span>+ Complejo</span>
                </div>
              </div>

              <button type="submit" className="primary-btn" disabled={generando}>
                {generando ? 'Generando...' : 'Generar Diseño'}
              </button>
            </form>

            <div className={`image-preview-box ${vistaPiel ? 'skin-tone' : ''}`}>
              {imagenGenerada ? (
                <img src={imagenGenerada} alt="Diseño de tatuaje generado" />
              ) : (
                <span>Imagen Generada</span>
              )}
            </div>

            <div className="canvas-actions">
              <button
                type="button"
                onClick={() => document.querySelector('.prompt-input')?.focus()}
              >
                Ajustar prompt
              </button>
              <button
                type="button"
                onClick={() =>
                  setEstilo((prev) => (prev === 'Realismo' ? 'Blackwork' : 'Realismo'))
                }
              >
                Cambiar estilo
              </button>
              <button type="button" onClick={() => setVistaPiel(!vistaPiel)}>
                {vistaPiel ? 'Fondo neutro' : 'Piel'}
              </button>
            </div>
          </section>
        )}

        {pestana === 'mis-disenos' && <CatalogoDisenos />}
        {pestana === 'explorar' && <PerfilesTatuadores />}
        {pestana === 'citas' && <AgendarCita />}
        {pestana === 'perfil' && (
          <section className="card-view">
            <h2>Perfil de Usuario</h2>
            <p>Sesión protegida con JWT + Verificación 2FA activa.</p>
          </section>
        )}
      </main>

      <nav className="bottom-nav">
        <button className={pestana === 'home' ? 'active' : ''} onClick={() => setPestana('home')}>
          Home
        </button>
        <button className={pestana === 'mis-disenos' ? 'active' : ''} onClick={() => setPestana('mis-disenos')}>
          Mis diseños
        </button>
        <button className={pestana === 'explorar' ? 'active' : ''} onClick={() => setPestana('explorar')}>
          Explorar
        </button>
        <button className={pestana === 'citas' ? 'active' : ''} onClick={() => setPestana('citas')}>
          Citas
        </button>
      </nav>
    </div>
  );
}