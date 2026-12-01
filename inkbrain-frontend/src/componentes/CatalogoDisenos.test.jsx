import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import '@testing-library/jest-dom';
import CatalogoDisenos from './CatalogoDisenos';

describe('Menú 3: CatalogoDisenos', () => {
  it('debe renderizar el encabezado y los diseños disponibles con su precio', () => {
    render(<CatalogoDisenos />);

    expect(screen.getByText(/Catálogo de Diseños/i)).toBeInTheDocument();
    expect(screen.getByText(/Dragón Tradicional/i)).toBeInTheDocument();
    expect(screen.getByText(/\$2,500 MXN/i)).toBeInTheDocument();
  });
});