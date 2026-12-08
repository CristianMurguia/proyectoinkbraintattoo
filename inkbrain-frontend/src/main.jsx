import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/main.scss';
import App from './App.jsx';
import PoliticaPrivacidad from './views/PoliticaPrivacidad';
import { avisoConsola } from './lib/avisoConsola';

if (import.meta.env.MODE !== 'test') avisoConsola();

// /privacidad es pública: no pasa por la pantalla de inicio de sesión
const Pagina = window.location.pathname.replace(/\/+$/, '') === '/privacidad' ? PoliticaPrivacidad : App;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Pagina />
  </StrictMode>,
);
