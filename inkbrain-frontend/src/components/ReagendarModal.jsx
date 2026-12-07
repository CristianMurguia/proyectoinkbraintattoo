import { useState } from 'react';
import { Button, Form, Modal } from 'react-bootstrap';
import { opcionesDeHorario } from '../lib/agenda';
import { formatFecha, hoyISO } from '../lib/format';
import { ChipGroup } from './ui';

// El tatuador elige una nueva fecha y hora para la cita. Solo se ofrecen horarios libres
// de su agenda (sin contar la propia cita que se está moviendo).
export default function ReagendarModal({ cita, citas, onHide, onSave }) {
  const [fecha, setFecha] = useState(cita?.fecha || '');
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);

  if (!cita) return null;

  const horarios = opcionesDeHorario({
    citas,
    tatuador_id: cita.tatuador_id,
    fecha,
    duracion_horas: cita.duracion_horas,
    excluirId: cita.id,
  }).map((h) => (h.value === cita.hora && fecha === cita.fecha ? { ...h, disabled: true, motivo: 'Horario actual' } : h));
  const horaLibre = horarios.some((h) => h.value === hora && !h.disabled);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGuardando(true);
    const ok = await onSave(cita.id, { fecha, hora, motivo: motivo.trim() });
    setGuardando(false);
    if (ok) onHide();
  };

  return (
    <Modal show onHide={onHide} centered aria-labelledby="reagendar-titulo">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title id="reagendar-titulo" className="t-title-3">Reagendar cita</Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-grid gap-3">
          <p className="t-subhead text-label-2 mb-0">
            {cita.cliente} · ahora el {formatFecha(cita.fecha)} a las {cita.hora}
          </p>
          <Form.Group controlId="reagendar-fecha">
            <Form.Label>Nueva fecha</Form.Label>
            <Form.Control
              type="date"
              required
              min={hoyISO()}
              value={fecha}
              onChange={(e) => { setFecha(e.target.value); setHora(''); }}
            />
          </Form.Group>
          <div>
            <span className="form-label d-block" id="reagendar-hora-label">Nuevo horario</span>
            <ChipGroup name="reagendar-hora" labelledBy="reagendar-hora-label" value={hora} onChange={setHora} options={horarios} />
            <p className="t-footnote text-label-2 mt-2 mb-0">Los horarios tachados ya están ocupados o ya pasaron.</p>
          </div>
          <Form.Group controlId="reagendar-motivo">
            <Form.Label>Motivo para el cliente <span className="text-label-2 fw-normal">(opcional)</span></Form.Label>
            <Form.Control value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. ajuste de agenda del estudio" />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="fill" onClick={onHide}>Cerrar</Button>
          <Button type="submit" variant="primary" disabled={!horaLibre || guardando}>Guardar nueva fecha</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
