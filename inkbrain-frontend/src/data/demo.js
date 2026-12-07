// Datos de ejemplo que se muestran mientras el frontend no está conectado al backend real.

export const API_URL = 'http://127.0.0.1:8000';

export const ARTISTS = [
  { id: 1, nombre: 'Valeria Thorne', especialidad: 'Blackwork & Fine Line', tarifaBase: 900, rating: 4.9, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80' },
  { id: 2, nombre: 'Kaelen Vance', especialidad: 'Realismo & Neo-Tradicional', tarifaBase: 1200, rating: 5.0, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80' },
  { id: 3, nombre: 'Sora Takahashi', especialidad: 'Irezumi & Cyber-Sigilism', tarifaBase: 1100, rating: 4.8, avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80' },
];

export const INITIAL_DESIGNS = [
  {
    id: 101,
    cliente: 'Mateo Silva',
    prompt: 'Serpiente envolviendo una daga con flores de crisantemo en sombras negras',
    estilo: 'Neo-Tradicional',
    zona: 'Antebrazo',
    tamano: 18,
    cotizacion: 3450,
    imagen: 'https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=600&q=80',
    fecha: '2026-12-03',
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
    fecha: '2026-12-02',
  },
];

export const INITIAL_APPOINTMENTS = [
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
    duracion_horas: 3,
    imagen_diseno: 'https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=600&q=80',
    estado: 'Pendiente',
  },
];

// Opciones de los formularios
export const ESTILOS = ['Blackwork', 'Fine Line', 'Neo-Tradicional', 'Realismo', 'Cyber-Sigilism'];

export const ZONAS = [
  'Antebrazo',
  'Brazo completo / Manga',
  'Espalda',
  'Pecho',
  'Pierna / Muslo',
  'Muñeca / Tobillo',
];

// El valor se conserva igual porque la conversión a plantilla y el precio dependen de él.
export const TINTAS = [
  { value: 'Blanco y Negro', label: 'Blanco y negro' },
  { value: 'Full Color', label: 'A color' },
];

export const HORARIOS = ['11:00', '14:00', '16:30', '18:30'];

export const ANTICIPO_MXN = 500;
