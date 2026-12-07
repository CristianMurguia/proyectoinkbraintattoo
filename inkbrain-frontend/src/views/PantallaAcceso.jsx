import { useEffect, useState } from 'react';
import { Alert, Button, Card, FloatingLabel, Form, Spinner } from 'react-bootstrap';
import { Briefcase, Droplet, MailCheck, User } from 'lucide-react';
import { apiFetch, verificarCorreo } from '../lib/api';
import { SegmentedControl } from '../components/ui';

const SEGUNDOS_REENVIO = 60;
const PARECE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Lee ?verificar=<token> del enlace del correo y lo quita de la barra de direcciones.
function tokenDelEnlace() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('verificar');
  if (token) {
    params.delete('verificar');
    const resto = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${resto ? `?${resto}` : ''}${window.location.hash}`);
  }
  return token;
}

// Pantalla única antes de entrar a la app: iniciar sesión, crear cuenta y confirmar el correo.
// Nadie ve el estudio ni la agenda hasta que su correo está confirmado.
export default function PantallaAcceso({ onSesion }) {
  const [tokenEnlace] = useState(tokenDelEnlace);
  const [modo, setModo] = useState(tokenEnlace ? 'verificando' : 'login'); // login | registro | revisa-correo | verificando
  const [form, setForm] = useState({ nombre: '', email: '', contrasena: '', rol: 'cliente' });
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(0);

  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });
  const cambiarModo = (nuevo) => { setModo(nuevo); setError(null); setAviso(null); };

  // Confirmación desde el enlace del correo
  useEffect(() => {
    if (!tokenEnlace) return;
    let vigente = true;
    verificarCorreo(tokenEnlace)
      .then((sesion) => { if (vigente) onSesion(sesion, sesion.mensaje); })
      .catch((e) => {
        if (!vigente) return;
        setModo('login');
        setError(e.message);
      });
    return () => { vigente = false; };
  }, [tokenEnlace, onSesion]);

  // Cuenta regresiva para volver a pedir el enlace
  useEffect(() => {
    if (espera <= 0) return undefined;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  const enviar = async (accion) => {
    setEnviando(true);
    setError(null);
    setAviso(null);
    try {
      await accion();
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };

  const validarCorreo = () => {
    if (!PARECE_CORREO.test(form.email.trim())) {
      setError('Escribe un correo válido, por ejemplo nombre@gmail.com.');
      return false;
    }
    return true;
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (!validarCorreo()) return;
    enviar(async () => {
      try {
        const sesion = await apiFetch('/usuarios/login', { method: 'POST', body: { email: form.email, contrasena: form.contrasena } });
        onSesion(sesion);
      } catch (err) {
        if (err.status === 403) {
          setModo('revisa-correo');
          setAviso('Tu correo todavía no está confirmado. Abre el enlace que te enviamos o pide uno nuevo.');
          return;
        }
        throw err;
      }
    });
  };

  const handleRegistro = (e) => {
    e.preventDefault();
    if (!validarCorreo()) return;
    enviar(async () => {
      const r = await apiFetch('/usuarios/registrar', { method: 'POST', body: form });
      setForm((f) => ({ ...f, email: r.email, contrasena: '' }));
      setModo('revisa-correo');
      setEspera(SEGUNDOS_REENVIO);
    });
  };

  const handleReenviar = () => enviar(async () => {
    const r = await apiFetch('/usuarios/reenviar-verificacion', { method: 'POST', body: { email: form.email } });
    setAviso(r.mensaje);
    setEspera(SEGUNDOS_REENVIO);
  });

  const esRegistro = modo === 'registro';

  return (
    <main id="contenido" className="acceso">
      <div className="acceso-marca">
        <span className="brand-mark"><Droplet size={22} strokeWidth={2.5} aria-hidden="true" /></span>
        <span className="brand-name">InkBrain</span>
      </div>

      <Card className="acceso-tarjeta">
        <Card.Body className="p-4 p-sm-5">
          {modo === 'verificando' && (
            <div className="text-center d-grid gap-3 py-4" role="status" aria-live="polite">
              <Spinner animation="border" className="mx-auto" aria-hidden="true" />
              <span className="t-headline">Confirmando tu correo…</span>
            </div>
          )}

          {modo === 'revisa-correo' && (
            <div className="text-center d-grid gap-3">
              <span className="empty-state-icon mx-auto"><MailCheck size={28} aria-hidden="true" /></span>
              <h1 className="t-title-2 mb-0">Revisa tu correo</h1>
              <p className="text-label-2 mb-0">
                Enviamos un enlace de confirmación a <strong className="text-body">{form.email}</strong>.
                Ábrelo para activar tu cuenta. Si no lo ves, revisa la carpeta de spam.
              </p>
              {aviso && <Alert variant="info" className="mb-0 text-start t-subhead" role="status">{aviso}</Alert>}
              {error && <Alert variant="danger" className="mb-0 text-start t-subhead">{error}</Alert>}
              <Button variant="fill" onClick={handleReenviar} disabled={enviando || espera > 0}>
                {espera > 0 ? `Reenviar enlace en ${espera} s` : 'Reenviar enlace'}
              </Button>
              <Button variant="link" onClick={() => cambiarModo('login')}>Volver a iniciar sesión</Button>
            </div>
          )}

          {(modo === 'login' || esRegistro) && (
            <>
              <h1 className="t-title-2 mb-1">{esRegistro ? 'Crea tu cuenta' : 'Inicia sesión'}</h1>
              <p className="text-label-2 t-subhead mb-4">
                {esRegistro
                  ? 'Te enviaremos un enlace para confirmar tu correo.'
                  : 'Entra para diseñar tu tatuaje y agendar tu cita.'}
              </p>

              {error && <Alert variant="danger" className="t-subhead">{error}</Alert>}

              <Form onSubmit={esRegistro ? handleRegistro : handleLogin} className="d-grid gap-3" noValidate>
                {esRegistro && (
                  <>
                    <SegmentedControl
                      name="acceso-rol"
                      label="Tipo de cuenta"
                      value={form.rol}
                      onChange={(rol) => setForm({ ...form, rol })}
                      options={[
                        { value: 'cliente', label: 'Cliente', icon: <User size={16} aria-hidden="true" /> },
                        { value: 'tatuador', label: 'Tatuador', icon: <Briefcase size={16} aria-hidden="true" /> },
                      ]}
                    />
                    <FloatingLabel controlId="acceso-nombre" label="Nombre completo">
                      <Form.Control required minLength={2} autoComplete="name" placeholder="Nombre completo" value={form.nombre} onChange={set('nombre')} />
                    </FloatingLabel>
                  </>
                )}
                <FloatingLabel controlId="acceso-email" label="Correo electrónico">
                  <Form.Control type="email" required autoComplete="email" inputMode="email" placeholder="Correo electrónico" value={form.email} onChange={set('email')} />
                </FloatingLabel>
                <div>
                  <FloatingLabel controlId="acceso-contrasena" label="Contraseña">
                    <Form.Control
                      type="password"
                      required
                      minLength={esRegistro ? 8 : undefined}
                      autoComplete={esRegistro ? 'new-password' : 'current-password'}
                      placeholder="Contraseña"
                      value={form.contrasena}
                      onChange={set('contrasena')}
                      aria-describedby={esRegistro ? 'acceso-contrasena-ayuda' : undefined}
                    />
                  </FloatingLabel>
                  {esRegistro && (
                    <Form.Text id="acceso-contrasena-ayuda" className="t-footnote">
                      Mínimo 8 caracteres, con letras y números.
                    </Form.Text>
                  )}
                </div>

                <Button type="submit" variant="primary" size="lg" className="w-100 mt-2" disabled={enviando}>
                  {enviando && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
                  {esRegistro ? 'Crear cuenta' : 'Iniciar sesión'}
                </Button>
              </Form>

              <p className="text-center t-subhead text-label-2 mt-4 mb-0">
                {esRegistro ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}{' '}
                <Button variant="link" className="p-0 align-baseline t-subhead fw-semibold" onClick={() => cambiarModo(esRegistro ? 'login' : 'registro')}>
                  {esRegistro ? 'Inicia sesión' : 'Crea una'}
                </Button>
              </p>
              {!esRegistro && (
                <p className="text-center t-footnote text-label-2 mt-2 mb-0">
                  ¿No te llegó el correo de confirmación?{' '}
                  <Button
                    variant="link"
                    className="p-0 align-baseline t-footnote"
                    onClick={() => { if (validarCorreo()) { cambiarModo('revisa-correo'); } }}
                  >
                    Reenviarlo
                  </Button>
                </p>
              )}
            </>
          )}
        </Card.Body>
      </Card>
    </main>
  );
}
