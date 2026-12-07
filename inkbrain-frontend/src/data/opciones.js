// Opciones fijas de los formularios y la URL de la API por defecto (si no se define VITE_API_URL).

export const API_URL = 'http://127.0.0.1:8000';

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
