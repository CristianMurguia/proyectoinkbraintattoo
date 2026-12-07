import { useState } from 'react';
import { Alert, Button, FloatingLabel, Form, Modal, Spinner } from 'react-bootstrap';
import { formatMXN } from '../lib/format';
import { leerTarifa } from '../lib/validacion';
import { TARIFA_BASE_POR_DEFECTO } from '../lib/cotizacion';

// El administrador cambia nombre, especialidad y tarifa base de un tatuador.
// El correo no se edita: es con el que el tatuador inicia sesión.
export default function EditarTatuadorModal({ tatuador, onHide, onSave }) {
  const [form, setForm] = useState({
    nombre: tatuador.nombre,
    especialidad: tatuador.especialidad || '',
    tarifa_base: tatuador.tarifa_base ?? '',
  });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (form.nombre.trim().length < 2) {
      setError('Escribe el nombre del tatuador.');
      return;
    }
    const tarifa = leerTarifa(form.tarifa_base);
    if (Number.isNaN(tarifa)) {
      setError('La tarifa base debe ser un número mayor o igual a 0.');
      return;
    }
    setGuardando(true);
    const resultado = await onSave(tatuador, {
      nombre: form.nombre,
      especialidad: form.especialidad.trim() || null,
      tarifa_base: tarifa,
    });
    setGuardando(false);
    if (resultado === true) onHide();
    else setError(resultado);
  };

  return (
    <Modal show onHide={onHide} centered aria-labelledby="editar-titulo">
      <Form onSubmit={handleSubmit} noValidate>
        <Modal.Header closeButton>
          <Modal.Title id="editar-titulo" className="t-title-3">Editar tatuador</Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-grid gap-3">
          <p className="t-subhead text-label-2 mb-0">{tatuador.email}</p>
          {error && <Alert variant="danger" className="t-subhead mb-0">{error}</Alert>}
          <FloatingLabel controlId="editar-nombre" label="Nombre completo">
            <Form.Control required autoComplete="off" placeholder="Nombre completo" value={form.nombre} onChange={set('nombre')} />
          </FloatingLabel>
          <FloatingLabel controlId="editar-especialidad" label="Especialidad (opcional)">
            <Form.Control maxLength={120} autoComplete="off" placeholder="Especialidad" value={form.especialidad} onChange={set('especialidad')} />
          </FloatingLabel>
          <div>
            <FloatingLabel controlId="editar-tarifa" label="Tarifa base en MXN (opcional)">
              <Form.Control
                type="number"
                min={0}
                step={50}
                inputMode="numeric"
                placeholder="Tarifa base"
                value={form.tarifa_base}
                onChange={set('tarifa_base')}
                aria-describedby="editar-tarifa-ayuda"
              />
            </FloatingLabel>
            <Form.Text id="editar-tarifa-ayuda" className="t-footnote">
              Vacía = {formatMXN(TARIFA_BASE_POR_DEFECTO)}. Las citas ya agendadas conservan su precio.
            </Form.Text>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="fill" onClick={onHide}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={guardando} className="d-inline-flex align-items-center gap-2">
            {guardando && <Spinner animation="border" size="sm" aria-hidden="true" />}
            Guardar cambios
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
