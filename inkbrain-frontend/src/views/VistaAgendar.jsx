import { Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { ArrowLeft, Info, UsersRound } from 'lucide-react';
import { TINTAS } from '../data/opciones';
import { formatMXN, hoyISO } from '../lib/format';
import { ChipGroup, EmptyState, PageHeader } from '../components/ui';
import { DesignImage } from '../components/cards';

// Vista 2 (cliente): confirmar fecha y hora de la cita con el diseño y la cotización actuales.
export default function VistaAgendar({ bookingForm, onChange, onSubmit, onBack, quoteParams, cotizacion, artista, imagen, descripcion, horarios, duracionHoras, agendando = false }) {
  if (!artista) {
    return (
      <EmptyState
        icon={<UsersRound size={28} aria-hidden="true" />}
        title="No hay tatuadores disponibles"
        action={<Button variant="primary" onClick={onBack}>Volver al diseño</Button>}
      >
        Cuando el estudio dé de alta a sus tatuadores podrás agendar tu cita aquí.
      </EmptyState>
    );
  }

  const set = (campo, valor) => onChange({ ...bookingForm, [campo]: valor });
  const horaLibre = horarios.some((h) => h.value === bookingForm.hora && !h.disabled);
  const revisandoAgenda = horarios.some((h) => h.motivo === 'Cargando');
  const diaLleno = Boolean(bookingForm.fecha) && !revisandoAgenda && horarios.every((h) => h.disabled);
  const tinta = TINTAS.find((t) => t.value === quoteParams.color)?.label;

  return (
    <div className="mx-auto" style={{ maxWidth: 760 }}>
      <Button variant="link" onClick={onBack} className="px-0 mb-2 d-inline-flex align-items-center gap-1 fw-medium">
        <ArrowLeft size={18} aria-hidden="true" /> Volver al diseño
      </Button>
      <PageHeader title="Confirma tu cita" subtitle="Tu diseño y tu cotización se envían al tatuador junto con la reserva." />

      <Card>
        <Card.Body className="d-grid gap-4">
          <section aria-label="Resumen" className="d-flex gap-3 align-items-center inset-group py-3">
            <DesignImage src={imagen} alt="Diseño seleccionado" className="thumb" />
            <div className="flex-grow-1 min-w-0">
              <div className="t-headline">{quoteParams.estilo} · {quoteParams.zona}</div>
              <div className="t-subhead text-label-2">{quoteParams.tamano} cm · {tinta} · con {artista.nombre}</div>
              <div className="t-footnote text-label-2">Sesión estimada: {duracionHoras} h</div>
              {descripcion && <div className="t-footnote text-label-2 text-truncate mt-1">{descripcion}</div>}
            </div>
            <div className="text-end">
              <div className="t-footnote text-label-2">Total estimado</div>
              <div className="t-title-3 tnum">{formatMXN(cotizacion, { conMoneda: false })}</div>
            </div>
          </section>

          <Form onSubmit={onSubmit} className="d-grid gap-4">
            <Row className="g-3">
              <Col md={6}>
                <Form.Group controlId="cita-fecha">
                  <Form.Label>Fecha</Form.Label>
                  <Form.Control
                    type="date"
                    required
                    min={hoyISO()}
                    value={bookingForm.fecha}
                    onChange={(e) => onChange({ ...bookingForm, fecha: e.target.value, hora: '' })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <span className="form-label d-block" id="hora-label">Horario</span>
                <ChipGroup name="hora" labelledBy="hora-label" value={bookingForm.hora} onChange={(v) => set('hora', v)} options={horarios} />
                <p className="t-footnote text-label-2 mt-2 mb-0" aria-live="polite">
                  {!bookingForm.fecha && 'Elige una fecha para ver los horarios libres.'}
                  {diaLleno && `${artista.nombre} no tiene horarios libres ese día. Prueba con otra fecha.`}
                  {revisandoAgenda && `Revisando la agenda de ${artista.nombre}…`}
                  {bookingForm.fecha && !revisandoAgenda && !diaLleno && `Los horarios tachados ya están ocupados en la agenda de ${artista.nombre}.`}
                </p>
              </Col>
            </Row>

            <Form.Group controlId="cita-notas">
              <Form.Label>Notas para el tatuador <span className="text-label-2 fw-normal">(opcional)</span></Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={bookingForm.notas}
                onChange={(e) => set('notas', e.target.value)}
                placeholder="Alergias, disponibilidad o ajustes finales a tu diseño"
              />
            </Form.Group>

            <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 pt-3 divider-top">
              <div className="d-flex align-items-center gap-2 t-subhead text-label-2">
                <Info size={18} aria-hidden="true" />
                <span>El precio final lo confirma el tatuador.</span>
              </div>
              <Button type="submit" variant="primary" size="lg" disabled={!horaLibre || agendando} className="d-inline-flex align-items-center justify-content-center gap-2">
                {agendando && <Spinner animation="border" size="sm" aria-hidden="true" />}
                Confirmar cita
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </div>
  );
}
