import { useState } from 'react';
import { Alert, Button, FloatingLabel, Form, Modal, Spinner } from 'react-bootstrap';
import { ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import ConfigurarMFA from './ConfigurarMFA';

// Verificación en dos pasos desde la app: activarla, o quitarla con la contraseña y un código.
// Para el administrador es obligatoria, así que no se puede quitar.
export default function SeguridadModal({ usuario, token, onHide, onSesion }) {
  const [activando, setActivando] = useState(false);
  const [form, setForm] = useState({ contrasena: '', codigo: '' });
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const esAdmin = usuario.rol === 'admin';

  const desactivar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const r = await apiFetch('/usuarios/mfa/desactivar', { method: 'POST', token, body: form });
      onSesion(r, r.mensaje);
      onHide();
    } catch (err) {
      setError(err.message);
      setForm((f) => ({ ...f, codigo: '' }));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal show onHide={onHide} centered aria-labelledby="seguridad-titulo">
      <Modal.Header closeButton>
        <Modal.Title id="seguridad-titulo" className="t-title-3">Verificación en dos pasos</Modal.Title>
      </Modal.Header>
      <Modal.Body className="d-grid gap-3">
        {usuario.mfa_activo ? (
          <>
            <Alert variant="success" className="d-flex gap-2 mb-0 t-subhead">
              <ShieldCheck size={20} className="flex-shrink-0" aria-hidden="true" />
              <span>Activa. Al iniciar sesión te pedimos el código de tu app autenticadora.</span>
            </Alert>
            {esAdmin ? (
              <p className="t-subhead text-label-2 mb-0">Es obligatoria para la cuenta del administrador.</p>
            ) : (
              <Form onSubmit={desactivar} className="d-grid gap-3" noValidate>
                <p className="t-subhead text-label-2 mb-0">Para quitarla confirma tu contraseña y un código de la app.</p>
                {error && <Alert variant="danger" className="t-subhead mb-0">{error}</Alert>}
                <FloatingLabel controlId="seguridad-contrasena" label="Contraseña">
                  <Form.Control type="password" autoComplete="current-password" placeholder="Contraseña" value={form.contrasena} onChange={(e) => setForm({ ...form, contrasena: e.target.value })} />
                </FloatingLabel>
                <FloatingLabel controlId="seguridad-codigo" label="Código de 6 dígitos">
                  <Form.Control inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Código" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value.replace(/\D/g, '') })} />
                </FloatingLabel>
                <Button type="submit" variant="tinted-danger" disabled={enviando || !form.contrasena || form.codigo.length !== 6}>
                  {enviando && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
                  Quitar verificación en dos pasos
                </Button>
              </Form>
            )}
          </>
        ) : activando ? (
          <ConfigurarMFA token={token} onListo={(r) => { onSesion(r, r.mensaje); onHide(); }} />
        ) : (
          <>
            <p className="t-body mb-0">
              Además de tu contraseña, al entrar te pediremos un código que cambia cada 30 segundos en tu teléfono.
              Así nadie puede usar tu cuenta aunque conozca tu contraseña.
            </p>
            <Button variant="primary" onClick={() => setActivando(true)}>Activar</Button>
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}
