import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/main.scss';
import App from './App.jsx';
import { avisoConsola } from './lib/avisoConsola';

if (import.meta.env.MODE !== 'test') avisoConsola();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
