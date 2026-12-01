import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import '@testing-library/jest-dom';
import AgendarCita from './AgendarCita';

describe('Menú 2: AgendarCita', () => {
  it('debe permitir llenar el formulario de cita y confirmar la reserva', () => {
    render(<AgendarCita />);

    const inputCliente = screen.getByPlaceholderText(/Nombre del cliente/i);
    const inputZona = screen.getByPlaceholderText(/Zona del cuerpo/i);
    const boton = screen.getByRole('button', { name: /Reservar Cita/i });

    fireEvent.change(inputCliente, { target: { value: 'Edgar López' } });
    fireEvent.change(inputZona, { target: { value: 'Antebrazo' } });
    fireEvent.click(boton);

    expect(inputCliente.value).toBe('Edgar López');
    expect(inputZona.value).toBe('Antebrazo');
    expect(screen.getByText(/Cita registrada para Edgar López/i)).toBeInTheDocument();
  });
});