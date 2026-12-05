import { Button, FloatingLabel, Form, Modal } from 'react-bootstrap';
import { Briefcase, User } from 'lucide-react';
import { SegmentedControl } from './ui';

// Modal de inicio de sesión y registro.
// React-Bootstrap se encarga de cerrar con Esc, mantener el foco dentro y anunciarlo como diálogo.
export default function AuthModal({ show, onHide, isRegister, onToggleMode, form, onChange, onSubmit }) {
  const esTatuador = form.rol === 'tatuador';

  return (
    <Modal show={show} onHide={onHide} centered aria-labelledby="auth-title">
      <Modal.Header closeButton closeLabel="Cerrar" className="pb-0">
        <div>
          <Modal.Title id="auth-title" as="h2" className="t-title-2 mb-1">
            {isRegister ? 'Crea tu cuenta' : 'Inicia sesión'}
          </Modal.Title>
          <p className="text-label-2 t-subhead mb-0">
            {isRegister ? 'Guarda tus diseños y agenda citas.' : 'Bienvenido de nuevo a InkBrain.'}
          </p>
        </div>
      </Modal.Header>

      <Modal.Body>
        <SegmentedControl
          name="auth-rol"
          label="Tipo de cuenta"
          className="mb-4"
          value={form.rol}
          onChange={(rol) => onChange({ ...form, rol })}
          options={[
            { value: 'cliente', label: 'Cliente', icon: <User size={16} aria-hidden="true" /> },
            { value: 'tatuador', label: 'Tatuador', icon: <Briefcase size={16} aria-hidden="true" /> },
          ]}
        />

        <Form onSubmit={onSubmit} className="d-grid gap-3">
          {isRegister && (
            <FloatingLabel controlId="auth-nombre" label="Nombre completo">
              <Form.Control
                type="text"
                required
                autoComplete="name"
                placeholder="Nombre completo"
                value={form.nombre}
                onChange={(e) => onChange({ ...form, nombre: e.target.value })}
              />
            </FloatingLabel>
          )}
          <FloatingLabel controlId="auth-email" label="Correo electrónico">
            <Form.Control
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              placeholder="Correo electrónico"
              value={form.email}
              onChange={(e) => onChange({ ...form, email: e.target.value })}
            />
          </FloatingLabel>
          <FloatingLabel controlId="auth-password" label="Contraseña">
            <Form.Control
              type="password"
              required
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              placeholder="Contraseña"
              value={form.password}
              onChange={(e) => onChange({ ...form, password: e.target.value })}
            />
          </FloatingLabel>

          <Button type="submit" variant="primary" size="lg" className="w-100 mt-2">
            {isRegister
              ? `Crear cuenta de ${esTatuador ? 'tatuador' : 'cliente'}`
              : `Entrar como ${esTatuador ? 'tatuador' : 'cliente'}`}
          </Button>
        </Form>

        <p className="text-center t-subhead text-label-2 mt-4 mb-0">
          {isRegister ? '¿Ya tienes cuenta?' : '¿Aún no tienes cuenta?'}{' '}
          <Button variant="link" className="p-0 align-baseline t-subhead fw-semibold" onClick={onToggleMode}>
            {isRegister ? 'Inicia sesión' : 'Crea una'}
          </Button>
        </p>
      </Modal.Body>
    </Modal>
  );
}
