import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom';
import App from './App';
import { formatMXN, formatFecha } from './lib/format';

describe('App (rediseño con React-Bootstrap)', () => {
  beforeEach(() => {
    global.fetch = vi.fn(() => Promise.reject(new Error('sin backend')));
  });

  it('muestra el estudio con la cotización formateada', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Diseña tu tatuaje' })).toBeInTheDocument();
    // Blackwork, 15 cm, blanco y negro, Valeria Thorne -> 900 + 15*155.25 = 3228.75 -> 3250
    expect(screen.getAllByText('$3,250').length).toBeGreaterThan(0);
  });

  it('navega a "Mis citas" desde la barra de pestañas', () => {
    render(<App />);
    const tabBar = screen.getAllByRole('navigation', { name: 'Secciones' })[1];
    fireEvent.click(within(tabBar).getByRole('button', { name: /Mis citas/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Mis citas' })).toBeInTheDocument();
    expect(screen.getByText('Valeria Thorne')).toBeInTheDocument();
  });

  it('abre el modal de acceso como diálogo con campos etiquetados', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByLabelText('Correo electrónico')).toBeInTheDocument();
    expect(within(dialogo).getByLabelText('Contraseña')).toBeInTheDocument();
  });
});

describe('formato', () => {
  it('formatea pesos mexicanos con separador de miles', () => {
    expect(formatMXN(3450)).toBe('$3,450 MXN');
    expect(formatMXN(3450, { conMoneda: false })).toBe('$3,450');
  });

  it('devuelve el texto original si la fecha no es ISO', () => {
    expect(formatFecha('mañana')).toBe('mañana');
    expect(formatFecha('')).toBe('Sin fecha');
  });
});
