import React, { useState, useEffect } from 'react';
import {
  Sparkles, Calendar, Palette, CreditCard, Award,
  Menu, X, Upload, CheckCircle2, Clock, Star,
  LogIn, LogOut, Flame, Wand2, Calculator,
  Briefcase, User, Eye, Check, XCircle, Image as ImageIcon,
  UserPlus
} from 'lucide-react';

const API_URL = 'http://127.0.0.1:8000';

const ARTISTS = [
  { id: 1, nombre: 'Valeria Thorne', especialidad: 'Blackwork & Fine Line', tarifaBase: 900, rating: 4.9, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80' },
  { id: 2, nombre: 'Kaelen Vance', especialidad: 'Realismo & Neo-Tradicional', tarifaBase: 1200, rating: 5.0, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80' },
  { id: 3, nombre: 'Sora Takahashi', especialidad: 'Irezumi & Cyber-Sigilism', tarifaBase: 1100, rating: 4.8, avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80' },
];

const INITIAL_DESIGNS = [
  {
    id: 101,
    cliente: 'Mateo Silva',
    prompt: 'Serpiente envolviendo una daga con flores de crisantemo en sombras negras',
    estilo: 'Neo-Tradicional',
    zona: 'Antebrazo',
    tamano: 18,
    cotizacion: 3450,
    imagen: 'https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=600&q=80',
    fecha: '2026-12-03'
  },
  {
    id: 102,
    cliente: 'Camila Ortiz',
    prompt: 'Geometría sagrada minimalista con fases lunares en línea ultra fina',
    estilo: 'Fine Line',
    zona: 'Espalda alta',
    tamano: 14,
    cotizacion: 2300,
    imagen: 'https://images.unsplash.com/photo-1562962230-16e4623d36e6?auto=format&fit=crop&w=600&q=80',
    fecha: '2026-12-02'
  }
];

const INITIAL_APPOINTMENTS = [
  {
    id: 501,
    cliente: 'Mateo Silva',
    tatuador_id: 1,
    artista: 'Valeria Thorne',
    fecha: '2026-12-10',
    hora: '15:00',
    zona_cuerpo: 'Antebrazo',
    tamano_cm: 18,
    estilo: 'Neo-Tradicional',
    descripcion: 'Serpiente envolviendo una daga con flores de crisantemo',
    cotizacion: 3450,
    anticipo: 500,
    imagen_diseno: 'https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=600&q=80',
    estado: 'Pendiente'
  }
];

// Convierte una imagen subida en un diseño estilo Stencil / Plantilla de tatuaje usando Canvas
const convertImageToTattooStencil = (imageSrc, estilo, colorMode) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 768;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      const gray = new Float32Array(width * height);

      for (let i = 0; i < width * height; i++) {
        const idx = i * 4;
        gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }

      const output = ctx.createImageData(width, height);
      const outData = output.data;

      // Ajustar grosor y detalle de línea según el estilo elegido
      const edgeSensitivity =
        estilo === 'Fine Line' ? 2.4 :
        estilo === 'Blackwork' ? 1.5 :
        estilo === 'Realismo' ? 1.8 : 2.0;

      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const i = y * width + x;

          // Detección de bordes Sobel para trazar las líneas del tatuaje
          const gx =
            -gray[(y - 1) * width + (x - 1)] + gray[(y - 1) * width + (x + 1)] +
            -2 * gray[y * width + (x - 1)] + 2 * gray[y * width + (x + 1)] +
            -gray[(y + 1) * width + (x - 1)] + gray[(y + 1) * width + (x + 1)];

          const gy =
            -gray[(y - 1) * width + (x - 1)] - 2 * gray[(y - 1) * width + x] - gray[(y - 1) * width + (x + 1)] +
            gray[(y + 1) * width + (x - 1)] + 2 * gray[(y + 1) * width + x] + gray[(y + 1) * width + (x + 1)];

          const mag = Math.sqrt(gx * gx + gy * gy) * edgeSensitivity;
          const edgeVal = Math.max(0, Math.min(255, 255 - mag));

          const idx = i * 4;

          if (colorMode === 'Full Color') {
            // Estilo ilustración / flash a color con líneas marcadas
            const lineFactor = edgeVal / 255;
            const posterize = (v) => Math.round(v / 42) * 42;
            outData[idx] = Math.min(255, posterize(data[idx]) * lineFactor + 20 * (1 - lineFactor));
            outData[idx + 1] = Math.min(255, posterize(data[idx + 1]) * lineFactor + 20 * (1 - lineFactor));
            outData[idx + 2] = Math.min(255, posterize(data[idx + 2]) * lineFactor + 25 * (1 - lineFactor));
            outData[idx + 3] = 255;
          } else if (estilo === 'Blackwork') {
            // Alto contraste tinta negra pura sobre papel blanco
            const bw = gray[i] < 105 || edgeVal < 130 ? 15 : 248;
            outData[idx] = bw;
            outData[idx + 1] = bw;
            outData[idx + 2] = bw;
            outData[idx + 3] = 255;
          } else {
            // Stencil / Lineart con sombreado suave
            const shade = gray[i] < 95 ? gray[i] * 0.75 : 250;
            const finalTone = Math.min(edgeVal, shade);
            outData[idx] = finalTone;
            outData[idx + 1] = finalTone;
            outData[idx + 2] = finalTone;
            outData[idx + 3] = 255;
          }
        }
      }

      ctx.putImageData(output, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = imageSrc;
  });
};

export default function App() {
  // Sesión y Roles ('cliente' | 'tatuador')
  const [user, setUser] = useState(null);
  const [authModal, setAuthModal] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [authForm, setAuthForm] = useState({ nombre: '', email: '', password: '', rol: 'cliente' });

  // Navegación
  const [activeTab, setActiveTab] = useState('ia-cotizador');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notification, setNotification] = useState(null);

  // Datos compartidos entre Cliente y Tatuador
  const [designs, setDesigns] = useState(INITIAL_DESIGNS);
  const [appointments, setAppointments] = useState(INITIAL_APPOINTMENTS);

  // Estado del Generador IA + Cotizador
  const [aiMode, setAiMode] = useState('texto'); // 'texto' | 'imagen'
  const [promptText, setPromptText] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedPreview, setUploadedPreview] = useState(null);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Parámetros de Cotización
  const [quoteParams, setQuoteParams] = useState({
    estilo: 'Blackwork',
    zona: 'Antebrazo',
    tamano: 15,
    color: 'Blanco y Negro',
    tatuador_id: 1
  });

  // Formulario de Cita
  const [bookingForm, setBookingForm] = useState({
    fecha: '',
    hora: '14:00',
    notas: ''
  });

  const notify = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // Funciones auxiliares para abrir el modal en el modo y rol deseado
  const openLoginModal = (rol = 'cliente') => {
    setIsRegister(false);
    setAuthForm(prev => ({ ...prev, rol }));
    setAuthModal(true);
    setMobileMenu(false);
  };

  const openRegisterModal = (rol = 'cliente') => {
    setIsRegister(true);
    setAuthForm(prev => ({ ...prev, rol }));
    setAuthModal(true);
    setMobileMenu(false);
  };

  const handleArtistAccess = () => {
    setMobileMenu(false);
    if (user?.rol === 'tatuador') {
      setActiveTab('panel-tatuador');
    } else {
      openLoginModal('tatuador');
    }
  };

  // Cálculo dinámico de cotización en tiempo real
  const calcularCotizacion = () => {
    const artist = ARTISTS.find(a => a.id === Number(quoteParams.tatuador_id)) || ARTISTS[0];
    const estiloMultiplier = {
      'Fine Line': 1.0,
      'Blackwork': 1.15,
      'Neo-Tradicional': 1.3,
      'Realismo': 1.5,
      'Cyber-Sigilism': 1.2
    }[quoteParams.estilo] || 1.1;

    const colorExtra = quoteParams.color === 'Full Color' ? 650 : 0;
    const precioPorCm = 135 * estiloMultiplier;
    const total = Math.round((artist.tarifaBase + quoteParams.tamano * precioPorCm + colorExtra) / 50) * 50;
    return total;
  };

  const cotizacionActual = calcularCotizacion();

  // Cargar datos reales si el backend responde
  useEffect(() => {
    fetch(`${API_URL}/citas/`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (Array.isArray(data) && data.length > 0) setAppointments(data); })
      .catch(() => {});

    fetch(`${API_URL}/disenos/`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (Array.isArray(data) && data.length > 0) setDesigns(data); })
      .catch(() => {});
  }, []);

  // Inicio de Sesión / Registro con rol Cliente o Tatuador
  const handleAuth = async (e) => {
    e.preventDefault();
    const userData = {
      id: Date.now(),
      nombre: authForm.nombre || (authForm.rol === 'tatuador' ? 'Valeria Thorne' : authForm.email.split('@')[0]),
      email: authForm.email,
      rol: authForm.rol
    };

    try {
      const endpoint = isRegister ? '/usuarios/' : '/usuarios/login';
      await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
    } catch {}

    setUser(userData);
    setAuthModal(false);
    setActiveTab(userData.rol === 'tatuador' ? 'panel-tatuador' : 'ia-cotizador');
    notify(`Sesión iniciada como ${userData.rol === 'tatuador' ? 'Tatuador' : 'Cliente'}: ${userData.nombre}`);
  };

  // Subir imagen de referencia
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadedFile(file);
    setUploadedPreview(URL.createObjectURL(file));
    setGeneratedImage(null); // Limpia el resultado anterior para mostrar la nueva referencia
  };

  // Generar Diseño con IA real (desde texto o transformando imagen subida a diseño)
  const handleGenerateDesign = async (e) => {
    e.preventDefault();
    if (aiMode === 'texto' && !promptText.trim()) {
      notify('Describe tu idea de tatuaje para generarlo con IA');
      return;
    }
    if (aiMode === 'imagen' && !uploadedFile) {
      notify('Sube una imagen de referencia primero');
      return;
    }

    setIsGenerating(true);

    try {
      let resultUrl = null;

      if (aiMode === 'imagen' && uploadedFile) {
        // 1. Intenta procesar en backend si está disponible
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
        } catch {}

        // 2. Si no hay backend, transforma la imagen subida en plantilla/diseño de tatuaje real
        if (!resultUrl && uploadedPreview) {
          await new Promise(r => setTimeout(r, 600));
          resultUrl = await convertImageToTattooStencil(
            uploadedPreview,
            quoteParams.estilo,
            quoteParams.color
          );
        }
      } else {
        // Modo texto: 1. Intenta con backend
        try {
          const res = await fetch(`${API_URL}/disenos/generar`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: promptText, estilo: quoteParams.estilo })
          });
          if (res.ok) {
            const data = await res.json();
            resultUrl = data.imagen_url || data.url;
          }
        } catch {}

        // 2. Genera el diseño con IA a partir de la descripción escrita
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
        cliente: user?.nombre || 'Cliente Invitado',
        prompt: aiMode === 'texto'
          ? promptText
          : `${refNotes ? refNotes + ' — ' : ''}Diseño stencil desde referencia (${quoteParams.estilo})`,
        estilo: quoteParams.estilo,
        zona: quoteParams.zona,
        tamano: quoteParams.tamano,
        cotizacion: cotizacionActual,
        imagen: resultUrl,
        fecha: new Date().toISOString().split('T')[0]
      };

      setDesigns([newDesign, ...designs]);
      notify(`Diseño de tatuaje listo y cotizado en $${cotizacionActual} MXN`);
    } catch {
      notify('Hubo un problema al procesar el diseño. Intenta de nuevo.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Agendar Cita con el diseño y cotización actual
  const handleBookAppointment = async (e) => {
    e.preventDefault();
    if (!user) {
      openLoginModal('cliente');
      notify('Inicia sesión como cliente para confirmar tu cita');
      return;
    }

    const artist = ARTISTS.find(a => a.id === Number(quoteParams.tatuador_id)) || ARTISTS[0];
    const newCita = {
      id: Date.now(),
      cliente: user.nombre,
      tatuador_id: artist.id,
      artista: artist.nombre,
      fecha: bookingForm.fecha,
      hora: bookingForm.hora,
      zona_cuerpo: quoteParams.zona,
      tamano_cm: quoteParams.tamano,
      estilo: quoteParams.estilo,
      descripcion: promptText || refNotes || bookingForm.notas || 'Diseño personalizado desde Estudio IA',
      cotizacion: cotizacionActual,
      anticipo: 500,
      imagen_diseno: generatedImage || uploadedPreview || designs[0]?.imagen,
      estado: 'Pendiente'
    };

    try {
      await fetch(`${API_URL}/citas/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCita)
      });
    } catch {}

    setAppointments([newCita, ...appointments]);
    setActiveTab('mis-citas');
    notify('¡Cita agendada! El tatuador ya puede ver tu diseño y cotización.');
  };

  // Acciones del Tatuador sobre Citas
  const updateAppointmentStatus = (id, nuevoEstado) => {
    setAppointments(appointments.map(c => c.id === id ? { ...c, estado: nuevoEstado } : c));
    notify(`Cita marcada como: ${nuevoEstado}`);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-amber-500 selection:text-zinc-950">
      {/* Notificación flotante */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-zinc-900 border border-amber-500/50 text-zinc-100 px-5 py-3.5 rounded-xl shadow-2xl">
          <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="text-sm font-medium">{notification}</span>
        </div>
      )}

      {/* NAVBAR */}
      <nav className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur-xl border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          {/* Logo */}
          <div
            onClick={() => setActiveTab(user?.rol === 'tatuador' ? 'panel-tatuador' : 'ia-cotizador')}
            className="flex items-center gap-3 cursor-pointer shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-zinc-950 shadow-lg shadow-amber-500/20">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-black tracking-wider uppercase">InkBrain</span>
              <span className="block text-[10px] tracking-[0.26em] text-amber-400 uppercase -mt-1">
                {user?.rol === 'tatuador' ? 'Artist Workspace' : 'AI Tattoo Studio'}
              </span>
            </div>
          </div>

          {/* Navegación central según el Rol */}
          <div className="hidden lg:flex items-center gap-1.5 bg-zinc-900 p-1.5 rounded-full border border-zinc-800">
            {user?.rol === 'tatuador' ? (
              <>
                <button
                  onClick={() => setActiveTab('panel-tatuador')}
                  className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
                    activeTab === 'panel-tatuador' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Citas Agendadas ({appointments.length})
                </button>
                <button
                  onClick={() => setActiveTab('disenos-tatuador')}
                  className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
                    activeTab === 'disenos-tatuador' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Diseños & Cotizaciones ({designs.length})
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab('ia-cotizador')}
                  className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
                    activeTab === 'ia-cotizador' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Diseño IA & Cotizador
                </button>
                <button
                  onClick={() => setActiveTab('agendar')}
                  className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
                    activeTab === 'agendar' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Agendar Cita
                </button>
                <button
                  onClick={() => setActiveTab('mis-citas')}
                  className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
                    activeTab === 'mis-citas' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Mis Citas ({appointments.length})
                </button>
              </>
            )}
          </div>

          {/* Botones de Acción: Perfil Tatuador, Iniciar Sesión y Registrarse */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              onClick={handleArtistAccess}
              className="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-400 font-semibold px-4 py-2 rounded-full text-xs uppercase tracking-wider transition"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>{user?.rol === 'tatuador' ? 'Panel Tatuador' : 'Soy Tatuador'}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2.5 bg-zinc-900 border border-zinc-800 pl-3.5 pr-1.5 py-1 rounded-full">
                <span className="text-[11px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                  {user.rol}
                </span>
                <span className="text-sm font-medium">{user.nombre}</span>
                <button
                  onClick={() => { setUser(null); setActiveTab('ia-cotizador'); notify('Sesión cerrada'); }}
                  className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-red-400 transition"
                  title="Cerrar sesión"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={() => openLoginModal('cliente')}
                  className="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-semibold px-4 py-2 rounded-full text-sm transition"
                >
                  <LogIn className="w-4 h-4 text-amber-400" />
                  <span>Iniciar Sesión</span>
                </button>
                <button
                  onClick={() => openRegisterModal('cliente')}
                  className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold px-4 py-2 rounded-full text-sm transition shadow-lg shadow-amber-500/20"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Registrarse</span>
                </button>
              </>
            )}
          </div>

          {/* Botón Menú móvil */}
          <button onClick={() => setMobileMenu(!mobileMenu)} className="md:hidden p-2 text-zinc-400 hover:text-white">
            {mobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Menú desplegable móvil */}
        {mobileMenu && (
          <div className="md:hidden bg-zinc-900 border-b border-zinc-800 px-4 py-5 space-y-3">
            {user?.rol === 'tatuador' ? (
              <>
                <button
                  onClick={() => { setActiveTab('panel-tatuador'); setMobileMenu(false); }}
                  className="block w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-zinc-800"
                >
                  Citas Agendadas ({appointments.length})
                </button>
                <button
                  onClick={() => { setActiveTab('disenos-tatuador'); setMobileMenu(false); }}
                  className="block w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-zinc-800"
                >
                  Diseños & Cotizaciones ({designs.length})
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => { setActiveTab('ia-cotizador'); setMobileMenu(false); }}
                  className="block w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-zinc-800"
                >
                  Diseño IA & Cotizador
                </button>
                <button
                  onClick={() => { setActiveTab('agendar'); setMobileMenu(false); }}
                  className="block w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-zinc-800"
                >
                  Agendar Cita
                </button>
                <button
                  onClick={() => { setActiveTab('mis-citas'); setMobileMenu(false); }}
                  className="block w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-zinc-800"
                >
                  Mis Citas ({appointments.length})
                </button>
              </>
            )}

            <div className="pt-3 border-t border-zinc-800 space-y-2">
              <button
                onClick={handleArtistAccess}
                className="w-full flex items-center justify-center gap-2 bg-zinc-950 border border-amber-500/40 text-amber-400 font-bold py-2.5 rounded-xl text-sm"
              >
                <Briefcase className="w-4 h-4" />
                <span>{user?.rol === 'tatuador' ? 'Ir a Panel Tatuador' : 'Acceso Perfil Tatuador'}</span>
              </button>

              {user ? (
                <button
                  onClick={() => { setUser(null); setActiveTab('ia-cotizador'); setMobileMenu(false); notify('Sesión cerrada'); }}
                  className="w-full flex items-center justify-center gap-2 bg-red-500/15 text-red-400 font-bold py-2.5 rounded-xl text-sm"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión ({user.nombre})</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => openLoginModal('cliente')}
                    className="flex items-center justify-center gap-1.5 bg-zinc-800 text-white font-semibold py-2.5 rounded-xl text-sm"
                  >
                    <LogIn className="w-4 h-4 text-amber-400" />
                    <span>Iniciar Sesión</span>
                  </button>
                  <button
                    onClick={() => openRegisterModal('cliente')}
                    className="flex items-center justify-center gap-1.5 bg-amber-500 text-zinc-950 font-bold py-2.5 rounded-xl text-sm"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Registrarse</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* CONTENIDO PRINCIPAL */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

        {/* =========================================================
            VISTA 1: GENERADOR DE DISEÑO CON IA + COTIZADOR (CLIENTE)
           ========================================================= */}
        {activeTab === 'ia-cotizador' && user?.rol !== 'tatuador' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Panel Izquierdo: Creación IA y Parámetros */}
            <div className="lg:col-span-7 bg-zinc-900 border border-zinc-800 rounded-3xl p-7 space-y-6">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-400">
                  <Sparkles className="w-4 h-4" /> Estudio Creativo IA
                </span>
                <h1 className="text-3xl font-black mt-1">Diseña y Cotiza tu Tatuaje</h1>
                <p className="text-zinc-400 text-sm mt-1">
                  Describe tu idea con palabras o sube una imagen de referencia para generar tu concepto y calcular su costo.
                </p>
              </div>

              {/* Selector: Describir vs Subir Imagen */}
              <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setAiMode('texto')}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition ${
                    aiMode === 'texto' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Wand2 className="w-4 h-4" /> Describir Idea (IA)
                </button>
                <button
                  type="button"
                  onClick={() => setAiMode('imagen')}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition ${
                    aiMode === 'imagen' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Upload className="w-4 h-4" /> Subir Referencia
                </button>
              </div>

              <form onSubmit={handleGenerateDesign} className="space-y-5">
                {aiMode === 'texto' ? (
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-2">
                      Describe tu tatuaje a detalle
                    </label>
                    <textarea
                      rows="3"
                      value={promptText}
                      onChange={e => setPromptText(e.target.value)}
                      placeholder="Ej. Un lobo geométrico rodeado de pinos y fases lunares en tinta negra con puntillismo..."
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-sm focus:border-amber-500 outline-none"
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-2">
                        Sube tu imagen de referencia (se convertirá a plantilla de tatuaje)
                      </label>
                      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-700 hover:border-amber-500 rounded-2xl p-6 cursor-pointer bg-zinc-950/60 transition">
                        <Upload className="w-8 h-8 text-amber-400 mb-2" />
                        <span className="text-sm font-semibold">
                          {uploadedFile ? uploadedFile.name : 'Haz clic para seleccionar archivo PNG o JPG'}
                        </span>
                        <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1.5">
                        Notas sobre la imagen (opcional)
                      </label>
                      <input
                        type="text"
                        value={refNotes}
                        onChange={e => setRefNotes(e.target.value)}
                        placeholder="Ej. Quiero solo las líneas principales o con sombras marcadas..."
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                )}

                {/* Parámetros de Cotización */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1.5">Estilo</label>
                    <select
                      value={quoteParams.estilo}
                      onChange={e => setQuoteParams({ ...quoteParams, estilo: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                    >
                      <option>Blackwork</option>
                      <option>Fine Line</option>
                      <option>Neo-Tradicional</option>
                      <option>Realismo</option>
                      <option>Cyber-Sigilism</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1.5">Zona del Cuerpo</label>
                    <select
                      value={quoteParams.zona}
                      onChange={e => setQuoteParams({ ...quoteParams, zona: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                    >
                      <option>Antebrazo</option>
                      <option>Brazo completo / Manga</option>
                      <option>Espalda</option>
                      <option>Pecho</option>
                      <option>Pierna / Muslo</option>
                      <option>Muñeca / Tobillo</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1.5">
                      Tamaño: <span className="text-amber-400 font-bold">{quoteParams.tamano} cm</span>
                    </label>
                    <input
                      type="range"
                      min="5"
                      max="50"
                      value={quoteParams.tamano}
                      onChange={e => setQuoteParams({ ...quoteParams, tamano: Number(e.target.value) })}
                      className="w-full accent-amber-500 mt-2"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1.5">Acabado de Tinta</label>
                    <select
                      value={quoteParams.color}
                      onChange={e => setQuoteParams({ ...quoteParams, color: e.target.value })}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                    >
                      <option>Blanco y Negro</option>
                      <option>Full Color</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1.5">Tatuador Preferido</label>
                  <select
                    value={quoteParams.tatuador_id}
                    onChange={e => setQuoteParams({ ...quoteParams, tatuador_id: Number(e.target.value) })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-amber-500"
                  >
                    {ARTISTS.map(a => (
                      <option key={a.id} value={a.id}>{a.nombre} ({a.especialidad})</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={isGenerating}
                  className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-black py-3.5 rounded-xl transition shadow-lg shadow-amber-500/20"
                >
                  <Sparkles className="w-5 h-5" />
                  {isGenerating
                    ? 'Procesando Diseño de Tatuaje...'
                    : aiMode === 'imagen'
                      ? 'Convertir Referencia a Diseño de Tatuaje'
                      : 'Generar Diseño IA y Actualizar Cotización'}
                </button>
              </form>
            </div>

            {/* Panel Derecho: Resultado Visual + Cotización + Botón Agendar */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    {generatedImage ? 'Diseño Listo para Tatuar' : 'Vista Previa del Diseño'}
                  </span>
                  <span className="text-xs bg-amber-500/15 text-amber-400 px-3 py-1 rounded-full font-semibold">
                    {quoteParams.estilo} • {quoteParams.tamano} cm
                  </span>
                </div>

                <div className="aspect-square rounded-2xl bg-zinc-950 border border-zinc-800 overflow-hidden flex items-center justify-center relative">
                  {generatedImage || uploadedPreview ? (
                    <>
                      <img
                        src={generatedImage || uploadedPreview}
                        alt="Diseño generado"
                        className="w-full h-full object-contain bg-white"
                      />
                      {!generatedImage && uploadedPreview && (
                        <span className="absolute bottom-3 left-3 bg-zinc-950/85 text-amber-400 text-xs font-semibold px-3 py-1 rounded-full border border-zinc-800">
                          Imagen original — Presiona el botón para convertir a diseño
                        </span>
                      )}
                    </>
                  ) : (
                    <div className="text-center p-6 space-y-2">
                      <ImageIcon className="w-12 h-12 text-zinc-700 mx-auto" />
                      <p className="text-sm text-zinc-500">
                        Aquí aparecerá tu diseño generado por IA o tu referencia convertida a plantilla.
                      </p>
                    </div>
                  )}
                </div>

                {/* Tarjeta de Cotización */}
                <div className="bg-zinc-950 border border-amber-500/30 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-sm text-zinc-400">
                      <Calculator className="w-4 h-4 text-amber-400" /> Cotización Estimada
                    </span>
                    <span className="text-3xl font-black text-amber-400">${cotizacionActual} MXN</span>
                  </div>
                  <div className="text-xs text-zinc-500 flex justify-between border-t border-zinc-800 pt-2">
                    <span>Zona: {quoteParams.zona}</span>
                    <span>Anticipo para apartar: $500 MXN</span>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab('agendar')}
                  className="w-full flex items-center justify-center gap-2 bg-zinc-100 hover:bg-amber-400 text-zinc-950 font-bold py-3.5 rounded-xl transition"
                >
                  <Calendar className="w-5 h-5" /> Agendar Cita con este Diseño
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            VISTA 2: AGENDAR CITA (CLIENTE)
           ========================================================= */}
        {activeTab === 'agendar' && user?.rol !== 'tatuador' && (
          <div className="max-w-3xl mx-auto bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-5">
              <div>
                <h2 className="text-2xl font-black">Confirmar Reservación de Cita</h2>
                <p className="text-zinc-400 text-sm">Tu diseño y cotización se adjuntarán automáticamente al tatuador.</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-zinc-400 block">Total Cotizado</span>
                <span className="text-2xl font-black text-amber-400">${cotizacionActual} MXN</span>
              </div>
            </div>

            <form onSubmit={handleBookAppointment} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-2">Fecha de Sesión</label>
                  <input
                    type="date"
                    required
                    value={bookingForm.fecha}
                    onChange={e => setBookingForm({ ...bookingForm, fecha: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-2">Horario</label>
                  <select
                    value={bookingForm.hora}
                    onChange={e => setBookingForm({ ...bookingForm, hora: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500"
                  >
                    <option>11:00</option>
                    <option>14:00</option>
                    <option>16:30</option>
                    <option>18:30</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-2">Notas adicionales para el tatuador</label>
                <textarea
                  rows="3"
                  value={bookingForm.notas}
                  onChange={e => setBookingForm({ ...bookingForm, notas: e.target.value })}
                  placeholder="Alergias, disponibilidad o ajustes finales sobre tu diseño..."
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
                <div className="flex items-center gap-2 text-sm text-zinc-300">
                  <CreditCard className="w-5 h-5 text-amber-400" />
                  <span>Anticipo requerido: <strong>$500 MXN</strong></span>
                </div>
                <button type="submit" className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black px-8 py-3.5 rounded-xl transition">
                  Confirmar Cita
                </button>
              </div>
            </form>
          </div>
        )}

        {/* =========================================================
            VISTA 3: MIS CITAS (CLIENTE)
           ========================================================= */}
        {activeTab === 'mis-citas' && user?.rol !== 'tatuador' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-black">Mis Citas & Diseños Cotizados</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {appointments.map(cita => (
                <div key={cita.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 flex gap-5">
                  <img
                    src={cita.imagen_diseno}
                    alt="Diseño"
                    className="w-28 h-28 rounded-2xl object-cover bg-zinc-950 shrink-0"
                  />
                  <div className="space-y-2 flex-1">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-amber-400">{cita.artista}</span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        cita.estado === 'Confirmada' ? 'bg-emerald-500/15 text-emerald-400' :
                        cita.estado === 'Rechazada' ? 'bg-red-500/15 text-red-400' :
                        'bg-amber-500/15 text-amber-400'
                      }`}>
                        {cita.estado}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-200 line-clamp-2">{cita.descripcion}</p>
                    <p className="text-xs text-zinc-400">{cita.fecha} • {cita.hora} hrs • {cita.zona_cuerpo} ({cita.tamano_cm} cm)</p>
                    <p className="text-sm font-black text-white pt-1">Cotización: ${cita.cotizacion} MXN</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================
            VISTA 4: PANEL DEL TATUADOR — VER CITAS AGENDADAS
           ========================================================= */}
        {user?.rol === 'tatuador' && activeTab === 'panel-tatuador' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">Panel de Tatuador</span>
                <h2 className="text-3xl font-black">Agenda de Citas y Sesiones</h2>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-xl text-sm">
                Total en agenda: <strong className="text-amber-400">{appointments.length} citas</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {appointments.map(cita => (
                <div key={cita.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-4">
                  <div className="flex gap-4">
                    <img
                      src={cita.imagen_diseno}
                      alt="Diseño cliente"
                      className="w-28 h-28 rounded-2xl object-cover bg-zinc-950 border border-zinc-800 shrink-0"
                    />
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-amber-400">Cliente: {cita.cliente}</span>
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                          cita.estado === 'Confirmada' ? 'bg-emerald-500/15 text-emerald-400' :
                          cita.estado === 'Rechazada' ? 'bg-red-500/15 text-red-400' :
                          'bg-amber-500/15 text-amber-400'
                        }`}>
                          {cita.estado}
                        </span>
                      </div>
                      <h3 className="font-bold text-base">{cita.estilo} — {cita.zona_cuerpo} ({cita.tamano_cm} cm)</h3>
                      <p className="text-xs text-zinc-400">{cita.descripcion}</p>
                      <div className="flex items-center gap-4 text-xs text-zinc-300 pt-1">
                        <span>📅 {cita.fecha}</span>
                        <span>⏰ {cita.hora} hrs</span>
                        <span className="text-amber-400 font-bold">💰 ${cita.cotizacion} MXN</span>
                      </div>
                    </div>
                  </div>

                  {/* Controles del Tatuador */}
                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
                    <button
                      onClick={() => updateAppointmentStatus(cita.id, 'Confirmada')}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 text-xs font-bold transition"
                    >
                      <Check className="w-4 h-4" /> Confirmar Sesión
                    </button>
                    <button
                      onClick={() => updateAppointmentStatus(cita.id, 'Rechazada')}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500 text-red-400 hover:text-white text-xs font-bold transition"
                    >
                      <XCircle className="w-4 h-4" /> Rechazar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================
            VISTA 5: PANEL DEL TATUADOR — VER DISEÑOS GENERADOS / SUBIDOS
           ========================================================= */}
        {user?.rol === 'tatuador' && activeTab === 'disenos-tatuador' && (
          <div className="space-y-6">
            <div>
              <span className="text-xs uppercase tracking-widest text-amber-400 font-bold">Repositorio del Estudio</span>
              <h2 className="text-3xl font-black">Diseños Generados por IA y Referencias</h2>
              <p className="text-zinc-400 text-sm mt-1">Revisa las propuestas creadas por los clientes, sus medidas y cotizaciones.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {designs.map(d => (
                <div key={d.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="relative h-60 bg-zinc-950">
                      <img src={d.imagen} alt={d.prompt} className="w-full h-full object-cover" />
                      <span className="absolute top-3 left-3 bg-zinc-950/85 px-3 py-1 rounded-full text-xs font-bold text-amber-400">
                        {d.estilo}
                      </span>
                      <span className="absolute bottom-3 right-3 bg-amber-500 text-zinc-950 px-3 py-1 rounded-full text-xs font-black">
                        ${d.cotizacion} MXN
                      </span>
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="flex justify-between text-xs text-zinc-400">
                        <span>Cliente: <strong className="text-zinc-200">{d.cliente}</strong></span>
                        <span>{d.fecha}</span>
                      </div>
                      <p className="text-sm text-zinc-200 font-medium">{d.prompt}</p>
                      <p className="text-xs text-zinc-500">Zona: {d.zona} • Medida: {d.tamano} cm</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* =========================================================
          MODAL DE INICIO DE SESIÓN / REGISTRO (CLIENTE O TATUADOR)
         ========================================================= */}
      {authModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl max-w-md w-full p-8 relative">
            <button onClick={() => setAuthModal(false)} className="absolute top-5 right-5 text-zinc-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-2xl font-black mb-1">{isRegister ? 'Crear Cuenta' : 'Iniciar Sesión'}</h3>
            <p className="text-zinc-400 text-sm mb-5">Elige tu perfil para ingresar a InkBrain Studio.</p>

            {/* Selector de Rol: Cliente vs Tatuador */}
            <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800 mb-5">
              <button
                type="button"
                onClick={() => setAuthForm({ ...authForm, rol: 'cliente' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                  authForm.rol === 'cliente' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <User className="w-4 h-4" /> Soy Cliente
              </button>
              <button
                type="button"
                onClick={() => setAuthForm({ ...authForm, rol: 'tatuador' })}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition ${
                  authForm.rol === 'tatuador' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Briefcase className="w-4 h-4" /> Soy Tatuador
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              {isRegister && (
                <input
                  type="text"
                  required
                  placeholder="Nombre completo"
                  value={authForm.nombre}
                  onChange={e => setAuthForm({ ...authForm, nombre: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500"
                />
              )}
              <input
                type="email"
                required
                placeholder="Correo electrónico"
                value={authForm.email}
                onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500"
              />
              <input
                type="password"
                required
                placeholder="Contraseña"
                value={authForm.password}
                onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-500"
              />
              <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black py-3.5 rounded-xl transition">
                {isRegister ? `Registrarme como ${authForm.rol}` : `Entrar como ${authForm.rol}`}
              </button>
            </form>

            <p className="text-center text-xs text-zinc-400 mt-5">
              {isRegister ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}{' '}
              <button onClick={() => setIsRegister(!isRegister)} className="text-amber-400 font-bold hover:underline">
                {isRegister ? 'Inicia sesión' : 'Regístrate aquí'}
              </button>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}