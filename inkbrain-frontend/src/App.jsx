import { useEffect, useState } from 'react';
import { Container, Toast } from 'react-bootstrap';
import { CalendarCheck, CalendarClock, CalendarPlus, CircleCheck, LayoutGrid, Wand2 } from 'lucide-react';

import { API_URL, ANTICIPO_MXN, ARTISTS, INITIAL_APPOINTMENTS, INITIAL_DESIGNS } from './data/demo';
import { calcularCotizacion } from './lib/cotizacion';
import { formatMXN } from './lib/format';
import { convertImageToTattooStencil } from './lib/stencil';
import { useColorMode } from './hooks/useColorMode';

import AppNavbar, { TabBar } from './components/AppNavbar';
import AuthModal from './components/AuthModal';
import VistaEstudio from './views/VistaEstudio';
import VistaAgendar from './views/VistaAgendar';
import { VistaAgendaTatuador, VistaDisenosTatuador, VistaMisCitas } from './views/VistasListas';

export default function App() {
  const { modo, alternar } = useColorMode();

  // Sesión y roles ('cliente' | 'tatuador')
  const [user, setUser] = useState(null);
  const [authModal, setAuthModal] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({ nombre: '', email: '', password: '', rol: 'cliente' });

  // Navegación
  const [activeTab, setActiveTab] = useState('ia-cotizador');
  const [notification, setNotification] = useState(null);

  // Datos compartidos entre cliente y tatuador
  const [designs, setDesigns] = useState(INITIAL_DESIGNS);
  const [appointments, setAppointments] = useState(INITIAL_APPOINTMENTS);

  // Generador IA + cotizador
  const [aiMode, setAiMode] = useState('texto'); // 'texto' | 'imagen'
  const [promptText, setPromptText] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedPreview, setUploadedPreview] = useState(null);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const [quoteParams, setQuoteParams] = useState({
    estilo: 'Blackwork',
    zona: 'Antebrazo',
    tamano: 15,
    color: 'Blanco y Negro',
    tatuador_id: 1,
  });

  const [bookingForm, setBookingForm] = useState({ fecha: '', hora: '14:00', notas: '' });

  const esTatuador = user?.rol === 'tatuador';
  const cotizacionActual = calcularCotizacion(quoteParams, ARTISTS);
  const artistaActual = ARTISTS.find((a) => a.id === Number(quoteParams.tatuador_id)) || ARTISTS[0];

  const tabs = esTatuador
    ? [
        { id: 'panel-tatuador', label: 'Agenda', icon: CalendarClock, count: appointments.length },
        { id: 'disenos-tatuador', label: 'Diseños', icon: LayoutGrid, count: designs.length },
      ]
    : [
        { id: 'ia-cotizador', label: 'Diseñar', icon: Wand2 },
        { id: 'agendar', label: 'Agendar', icon: CalendarPlus },
        { id: 'mis-citas', label: 'Mis citas', icon: CalendarCheck, count: appointments.length },
      ];

  const notify = (msg) => setNotification({ id: Date.now(), msg });

  const navigate = (tab) => {
    setActiveTab(tab);
    if (typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLoginModal = (rol = 'cliente') => {
    setIsRegister(false);
    setAuthForm((prev) => ({ ...prev, rol }));
    setAuthModal(true);
  };

  const openRegisterModal = (rol = 'cliente') => {
    setIsRegister(true);
    setAuthForm((prev) => ({ ...prev, rol }));
    setAuthModal(true);
  };

  const handleArtistAccess = () => {
    if (esTatuador) navigate('panel-tatuador');
    else openLoginModal('tatuador');
  };

  const handleLogout = () => {
    setUser(null);
    navigate('ia-cotizador');
    notify('Sesión cerrada');
  };

  // Cargar datos reales si el backend responde
  useEffect(() => {
    fetch(`${API_URL}/citas/`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (Array.isArray(data) && data.length > 0) setAppointments(data); })
      .catch(() => {});

    fetch(`${API_URL}/disenos/`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (Array.isArray(data) && data.length > 0) setDesigns(data); })
      .catch(() => {});
  }, []);

  // Inicio de sesión / registro (todavía simulado: ver análisis de seguridad)
  const handleAuth = async (e) => {
    e.preventDefault();
    const userData = {
      id: Date.now(),
      nombre: authForm.nombre || (authForm.rol === 'tatuador' ? 'Valeria Thorne' : authForm.email.split('@')[0]),
      email: authForm.email,
      rol: authForm.rol,
    };

    try {
      const endpoint = isRegister ? '/usuarios/' : '/usuarios/login';
      await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });
    } catch { /* backend no disponible */ }

    setUser(userData);
    setAuthModal(false);
    navigate(userData.rol === 'tatuador' ? 'panel-tatuador' : 'ia-cotizador');
    notify(`Hola, ${userData.nombre}. Entraste como ${userData.rol === 'tatuador' ? 'tatuador' : 'cliente'}.`);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadedFile(file);
    setUploadedPreview(URL.createObjectURL(file));
    setGeneratedImage(null); // limpia el resultado anterior para mostrar la nueva referencia
  };

  // Generar diseño con IA (desde texto o transformando la imagen subida)
  const handleGenerateDesign = async (e) => {
    e.preventDefault();
    if (aiMode === 'texto' && !promptText.trim()) {
      notify('Describe tu idea para generar el diseño.');
      return;
    }
    if (aiMode === 'imagen' && !uploadedFile) {
      notify('Primero elige una imagen de referencia.');
      return;
    }

    setIsGenerating(true);

    try {
      let resultUrl = null;

      if (aiMode === 'imagen' && uploadedFile) {
        // 1. Intenta procesar en el backend si está disponible
        const formData = new FormData();
        formData.append('file', uploadedFile);
        formData.append('estilo', quoteParams.estilo);
        formData.append('notas', refNotes);
        try {
          const res = await fetch(`${API_URL}/disenos/procesar`, { method: 'POST', body: formData });
          if (res.ok) {
            const blob = await res.blob();
            resultUrl = URL.createObjectURL(blob);
          }
        } catch { /* backend no disponible */ }

        // 2. Si no hay backend, convierte la imagen en plantilla dentro del navegador
        if (!resultUrl && uploadedPreview) {
          await new Promise((r) => setTimeout(r, 600));
          resultUrl = await convertImageToTattooStencil(uploadedPreview, quoteParams.estilo, quoteParams.color);
        }
      } else {
        // Modo texto: 1. intenta con el backend
        try {
          const res = await fetch(`${API_URL}/disenos/generar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: promptText, estilo: quoteParams.estilo }),
          });
          if (res.ok) {
            const data = await res.json();
            resultUrl = data.imagen_url || data.url;
          }
        } catch { /* backend no disponible */ }

        // 2. Genera el diseño con IA a partir de la descripción
        if (!resultUrl) {
          const colorPrompt = quoteParams.color === 'Blanco y Negro'
            ? 'black and grey ink only, monochrome, white background'
            : 'vibrant tattoo colors, white background';

          const fullPrompt = `Tattoo stencil design of ${promptText}, ${quoteParams.estilo} tattoo style, clean lineart, professional tattoo flash sheet, ${colorPrompt}`;
          const encodedPrompt = encodeURIComponent(fullPrompt);
          const seed = Math.floor(Math.random() * 1000000);
          const aiUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=768&height=768&seed=${seed}&nologo=true`;

          await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = resolve;
            img.onerror = reject;
            img.src = aiUrl;
          });

          resultUrl = aiUrl;
        }
      }

      setGeneratedImage(resultUrl);

      const newDesign = {
        id: Date.now(),
        cliente: user?.nombre || 'Cliente invitado',
        prompt: aiMode === 'texto'
          ? promptText
          : `${refNotes ? refNotes + ' — ' : ''}Plantilla desde referencia (${quoteParams.estilo})`,
        estilo: quoteParams.estilo,
        zona: quoteParams.zona,
        tamano: quoteParams.tamano,
        cotizacion: cotizacionActual,
        imagen: resultUrl,
        fecha: new Date().toISOString().split('T')[0],
      };

      setDesigns([newDesign, ...designs]);
      notify(`Tu diseño está listo. Cotización estimada: ${formatMXN(cotizacionActual)}.`);
    } catch {
      notify('No pudimos crear el diseño. Inténtalo de nuevo.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Agendar cita con el diseño y la cotización actuales
  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!user) {
      openLoginModal('cliente');
      notify('Inicia sesión para confirmar tu cita.');
      return;
    }

    const newCita = {
      id: Date.now(),
      cliente: user.nombre,
      tatuador_id: artistaActual.id,
      artista: artistaActual.nombre,
      fecha: bookingForm.fecha,
      hora: bookingForm.hora,
      zona_cuerpo: quoteParams.zona,
      tamano_cm: quoteParams.tamano,
      estilo: quoteParams.estilo,
      descripcion: promptText || refNotes || bookingForm.notas || 'Diseño personalizado desde el estudio IA',
      cotizacion: cotizacionActual,
      anticipo: ANTICIPO_MXN,
      imagen_diseno: generatedImage || uploadedPreview || designs[0]?.imagen,
      estado: 'Pendiente',
    };

    try {
      await fetch(`${API_URL}/citas/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCita),
      });
    } catch { /* backend no disponible */ }

    setAppointments([newCita, ...appointments]);
    navigate('mis-citas');
    notify('Cita agendada. El tatuador ya puede ver tu diseño y tu cotización.');
  };

  const updateAppointmentStatus = (id, nuevoEstado) => {
    setAppointments(appointments.map((c) => (c.id === id ? { ...c, estado: nuevoEstado } : c)));
    notify(`Cita ${nuevoEstado.toLowerCase()}.`);
  };

  return (
    <>
      <a href="#contenido" className="visually-hidden-focusable position-absolute top-0 start-0 m-2 btn btn-primary btn-sm" style={{ zIndex: 1100 }}>
        Saltar al contenido
      </a>

      <AppNavbar
        user={user}
        tabs={tabs}
        activeTab={activeTab}
        onNavigate={navigate}
        onHome={() => navigate(esTatuador ? 'panel-tatuador' : 'ia-cotizador')}
        onLogin={() => openLoginModal('cliente')}
        onRegister={() => openRegisterModal('cliente')}
        onArtistAccess={handleArtistAccess}
        onLogout={handleLogout}
        colorMode={modo}
        onToggleColorMode={alternar}
      />

      <main id="contenido" className="app-main py-4 py-lg-5">
        <Container>
          {activeTab === 'ia-cotizador' && !esTatuador && (
            <VistaEstudio
              aiMode={aiMode}
              onAiModeChange={setAiMode}
              promptText={promptText}
              onPromptChange={setPromptText}
              refNotes={refNotes}
              onRefNotesChange={setRefNotes}
              uploadedFile={uploadedFile}
              uploadedPreview={uploadedPreview}
              onFileChange={handleFileChange}
              generatedImage={generatedImage}
              isGenerating={isGenerating}
              quoteParams={quoteParams}
              onQuoteParamsChange={setQuoteParams}
              cotizacion={cotizacionActual}
              onGenerate={handleGenerateDesign}
              onGoToBooking={() => navigate('agendar')}
            />
          )}

          {activeTab === 'agendar' && !esTatuador && (
            <VistaAgendar
              bookingForm={bookingForm}
              onChange={setBookingForm}
              onSubmit={handleBookAppointment}
              onBack={() => navigate('ia-cotizador')}
              quoteParams={quoteParams}
              cotizacion={cotizacionActual}
              artista={artistaActual}
              imagen={generatedImage || uploadedPreview || designs[0]?.imagen}
              descripcion={promptText || refNotes}
            />
          )}

          {activeTab === 'mis-citas' && !esTatuador && (
            <VistaMisCitas appointments={appointments} onGoToStudio={() => navigate('ia-cotizador')} />
          )}

          {esTatuador && activeTab === 'panel-tatuador' && (
            <VistaAgendaTatuador appointments={appointments} onUpdateStatus={updateAppointmentStatus} />
          )}

          {esTatuador && activeTab === 'disenos-tatuador' && (
            <VistaDisenosTatuador designs={designs} />
          )}
        </Container>
      </main>

      <TabBar tabs={tabs} activeTab={activeTab} onNavigate={navigate} />

      <div className="toast-stack">
        {notification && (
          <Toast key={notification.id} onClose={() => setNotification(null)} delay={4000} autohide>
            <Toast.Body className="d-flex align-items-center gap-2">
              <CircleCheck size={20} className="text-accent flex-shrink-0" aria-hidden="true" />
              <span>{notification.msg}</span>
            </Toast.Body>
          </Toast>
        )}
      </div>

      <AuthModal
        show={authModal}
        onHide={() => setAuthModal(false)}
        isRegister={isRegister}
        onToggleMode={() => setIsRegister(!isRegister)}
        form={authForm}
        onChange={setAuthForm}
        onSubmit={handleAuth}
      />
    </>
  );
}
