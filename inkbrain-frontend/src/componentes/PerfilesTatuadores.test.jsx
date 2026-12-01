import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom';
import PerfilesTatuadores from './PerfilesTatuadores';

describe('Menú 1: PerfilesTatuadores (Asíncrono)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('debe consultar la API y mostrar la lista de tatuadores con su especialidad', async () => {
    const mockTatuadores = [
      { id: 1, nombre: 'Carlos Ink', especialidad: 'Realismo' },
      { id: 2, nombre: 'Valeria Art', especialidad: 'Blackwork' },
    ];

    global.fetch = vi.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve(mockTatuadores),
      })
    );

    render(<PerfilesTatuadores />);

    const primerTatuador = await screen.findByText(/Carlos Ink/i);
    const segundoTatuador = await screen.findByText(/Valeria Art/i);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(primerTatuador).toBeInTheDocument();
    expect(segundoTatuador).toBeInTheDocument();
  });
});