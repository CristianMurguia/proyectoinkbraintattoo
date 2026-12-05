import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'inkbrain-tema';

const prefiereOscuro = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

function leerGuardado() {
  try {
    const valor = localStorage.getItem(STORAGE_KEY);
    return valor === 'light' || valor === 'dark' ? valor : null;
  } catch {
    return null;
  }
}

// Modo claro u oscuro: sigue al sistema hasta que la persona elige uno.
export function useColorMode() {
  const [modo, setModo] = useState(() => leerGuardado() || (prefiereOscuro() ? 'dark' : 'light'));

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', modo);
  }, [modo]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const alCambiar = (e) => {
      if (!leerGuardado()) setModo(e.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', alCambiar);
    return () => media.removeEventListener('change', alCambiar);
  }, []);

  const alternar = useCallback(() => {
    setModo((actual) => {
      const siguiente = actual === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(STORAGE_KEY, siguiente); } catch { /* sin almacenamiento */ }
      return siguiente;
    });
  }, []);

  return { modo, alternar };
}
