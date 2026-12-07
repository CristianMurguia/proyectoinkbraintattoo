import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom';
import App from './App';
import { formatMXN, formatFecha } from './lib/format';

// Simula la API: cada ruta 'MÉTODO /ruta' responde [status, cuerpo]. Lo demás falla como si no hubiera backend.
function simularApi(rutas = {}) {
  global.fetch = vi.fn((url, opciones = {}) => {
    const clave = `${opciones.method || 'GET'} ${new URL(url).pathname}`;
    const respuesta = rutas[clave];
    if (!respuesta) return Promise.reject(new Error('sin backend'));
    const [status, cuerpo] = typeof respuesta === 'function' ? respuesta(JSON.parse(opciones.body || 'null'), opciones) : respuesta;
    return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(cuerpo) });
  });
}

const USUARIOS = {
  cliente: { id: 'u-ana', nombre: 'Ana López', email: 'ana@gmail.com', rol: 'cliente' },
  tatuador: { id: 'u-vale', nombre: 'Vale Thorne', email: 'vale@gmail.com', rol: 'tatuador' },
};

// Deja una sesión guardada (como si ya hubiera iniciado sesión antes) y la API la acepta.
function conSesion(rol, rutas = {}) {
  const usuario = USUARIOS[rol];
  localStorage.setItem('inkbrain.sesion', JSON.stringify({ token: `token-${rol}`, usuario }));
  simularApi({ 'GET /usuarios/yo': [200, { usuario }], ...rutas });
}

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('acceso: solo se entra con correo confirmado', () => {
  beforeEach(() => simularApi());

  it('sin sesión muestra solo la pantalla de acceso, no el estudio', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Inicia sesión' })).toBeInTheDocument();
    expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Diseña tu tatuaje' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Secciones' })).not.toBeInTheDocument();
  });

  it('rechaza un correo mal escrito antes de enviarlo', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Crea una' }));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@gmail' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(screen.getByText(/Escribe un correo válido/)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('muestra el error del servidor si el dominio del correo no existe', async () => {
    simularApi({ 'POST /usuarios/registrar': [400, { detail: 'El correo no es válido o su dominio no puede recibir mensajes.' }] });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Crea una' }));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@dominio-falso.xyz' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByText(/dominio no puede recibir mensajes/)).toBeInTheDocument();
  });

  it('al registrarse pide revisar el correo y no deja entrar', async () => {
    const registro = vi.fn(() => [201, { email: 'ana@gmail.com', mensaje: 'Cuenta creada.' }]);
    simularApi({ 'POST /usuarios/registrar': registro });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Crea una' }));
    fireEvent.click(screen.getByRole('radio', { name: /Tatuador/ }));
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana López' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'Ana@Gmail.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument();
    expect(screen.getByText('ana@gmail.com')).toBeInTheDocument();
    expect(registro).toHaveBeenCalledWith({ nombre: 'Ana López', email: 'Ana@Gmail.com', contrasena: 'clave1234', rol: 'tatuador' }, expect.anything());
    expect(screen.getByRole('button', { name: /Reenviar enlace en \d+ s/ })).toBeDisabled();
    expect(screen.queryByRole('heading', { name: 'Diseña tu tatuaje' })).not.toBeInTheDocument();
  });

  it('si el correo no está confirmado, el login no entra y ofrece reenviar el enlace', async () => {
    simularApi({
      'POST /usuarios/login': [403, { detail: 'Confirma tu correo para entrar.' }],
      'POST /usuarios/reenviar-verificacion': [200, { mensaje: 'Si ese correo tiene una cuenta pendiente de confirmar, te enviamos un enlace nuevo.' }],
    });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'ana@gmail.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument();
    expect(screen.getByText(/todavía no está confirmado/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reenviar enlace' }));
    expect(await screen.findByText(/te enviamos un enlace nuevo/)).toBeInTheDocument();
  });

  it('el enlace del correo confirma la cuenta y entra a la app', async () => {
    const verificar = vi.fn(() => [200, { token: 't-nuevo', usuario: USUARIOS.cliente, mensaje: '¡Correo confirmado! Tu cuenta ya está activa.' }]);
    simularApi({ 'POST /usuarios/verificar': verificar, 'GET /usuarios/yo': [200, { usuario: USUARIOS.cliente }] });
    window.history.replaceState(null, '', '/?verificar=token-del-correo-123456789');
    render(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Diseña tu tatuaje' })).toBeInTheDocument();
    expect(verificar).toHaveBeenCalledTimes(1);
    expect(verificar.mock.calls[0][0]).toEqual({ token: 'token-del-correo-123456789' });
    expect(window.location.search).toBe('');
    expect(JSON.parse(localStorage.getItem('inkbrain.sesion')).token).toBe('t-nuevo');
  });

  it('un enlace vencido muestra el error y deja pedir otro', async () => {
    simularApi({ 'POST /usuarios/verificar': [400, { detail: 'El enlace no es válido o ya venció.' }] });
    window.history.replaceState(null, '', '/?verificar=token-vencido-123456789012');
    render(<App />);
    expect(await screen.findByText('El enlace no es válido o ya venció.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Inicia sesión' })).toBeInTheDocument();
  });

  it('inicia sesión con correo confirmado y entra según su rol', async () => {
    const login = vi.fn(() => [200, { token: 't', usuario: USUARIOS.tatuador }]);
    simularApi({ 'POST /usuarios/login': login, 'GET /usuarios/yo': [200, { usuario: USUARIOS.tatuador }] });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'vale@gmail.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda' })).toBeInTheDocument();
  });

  it('si la sesión guardada ya no es válida, vuelve a la pantalla de acceso', async () => {
    conSesion('cliente', { 'GET /usuarios/yo': [401, { detail: 'Inicia sesión para continuar.' }] });
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Inicia sesión' })).toBeInTheDocument();
    expect(localStorage.getItem('inkbrain.sesion')).toBeNull();
  });

  it('cerrar sesión regresa a la pantalla de acceso', async () => {
    conSesion('cliente');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Cuenta de Ana López/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Cerrar sesión/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Inicia sesión' })).toBeInTheDocument();
    expect(localStorage.getItem('inkbrain.sesion')).toBeNull();
  });
});

describe('App con sesión de cliente', () => {
  beforeEach(() => conSesion('cliente'));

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
});

describe('citas: disponibilidad, cancelación y reagenda', () => {
  const tabBar = () => screen.getAllByRole('navigation', { name: 'Secciones' })[1];
  const irA = (nombre) => fireEvent.click(within(tabBar()).getByRole('button', { name: new RegExp(nombre) }));
  const elegirFecha = (fecha) => fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: fecha } });
  const horario = (hora) => screen.getByRole('radio', { name: new RegExp(`^${hora}`) });

  it('bloquea el horario ocupado del tatuador y lo libera cuando el cliente cancela', async () => {
    conSesion('cliente');
    render(<App />);
    irA('Agendar');

    // Sin fecha no se puede elegir horario
    expect(horario('14:00')).toBeDisabled();

    elegirFecha('2030-01-10');
    fireEvent.click(horario('14:00'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cita' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Mis citas' })).toBeInTheDocument();

    // Otro intento el mismo día: 14:00 ya está ocupado (sesión de 2.5 h), 16:30 sigue libre
    irA('Agendar');
    elegirFecha('2030-01-10');
    expect(horario('14:00')).toBeDisabled();
    expect(horario('16:30')).toBeEnabled();

    // Cancelar libera el horario
    irA('Mis citas');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar cita' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancelar cita' }));
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar cita' })).not.toBeInTheDocument());

    irA('Agendar');
    elegirFecha('2030-01-10');
    expect(horario('14:00')).toBeEnabled();
  });

  it('solo deja cancelar las citas propias del cliente', async () => {
    conSesion('cliente');
    render(<App />);
    irA('Mis citas');
    // La cita de ejemplo es de otro cliente (Mateo Silva)
    expect(screen.queryByRole('button', { name: 'Cancelar cita' })).not.toBeInTheDocument();
  });

  it('el tatuador reagenda una cita a un horario libre', async () => {
    conSesion('tatuador');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Reagendar/ }));
    const dialogo = await screen.findByRole('dialog', { name: 'Reagendar cita' });

    const guardar = within(dialogo).getByRole('button', { name: 'Guardar nueva fecha' });
    expect(guardar).toBeDisabled();

    fireEvent.change(within(dialogo).getByLabelText('Nueva fecha'), { target: { value: '2030-03-05' } });
    fireEvent.click(within(dialogo).getByRole('radio', { name: /^11:00/ }));
    fireEvent.change(within(dialogo).getByLabelText(/Motivo/), { target: { value: 'Ajuste de agenda' } });
    fireEvent.click(guardar);

    expect(screen.getByText('Reagendada')).toBeInTheDocument();
    expect(screen.getByText('Motivo del cambio: Ajuste de agenda')).toBeInTheDocument();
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
