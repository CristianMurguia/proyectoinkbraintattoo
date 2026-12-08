import { useState } from 'react';
import { Button, Col, Modal, Row, Spinner } from 'react-bootstrap';
import { CalendarX, ImageOff, Wand2 } from 'lucide-react';
import { AppointmentCard, DesignCard } from '../components/cards';
import ReagendarModal from '../components/ReagendarModal';
import { EmptyState, PageHeader } from '../components/ui';
import { esActiva, ordenarPorFecha } from '../lib/agenda';
import { formatFecha } from '../lib/format';

const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

function CargandoCitas() {
  return (
    <div className="text-center py-5" role="status">
      <Spinner animation="border" aria-hidden="true" />
      <span className="visually-hidden">Cargando citas…</span>
    </div>
  );
}

// Vista 3 (cliente): sus citas. Puede cancelar las suyas que sigan activas.
export function VistaMisCitas({ appointments, cargando = false, user, onCancel, onComprobante, onGoToStudio }) {
  const [porCancelar, setPorCancelar] = useState(null);
  const citas = ordenarPorFecha(appointments);

  const confirmarCancelacion = () => {
    onCancel(porCancelar.id);
    setPorCancelar(null);
  };

  return (
    <>
      <PageHeader title="Mis citas" subtitle={appointments.length ? contar(appointments.length, 'cita agendada', 'citas agendadas') : null} />
      {cargando ? <CargandoCitas /> : appointments.length === 0 ? (
        <EmptyState
          icon={<CalendarX size={28} aria-hidden="true" />}
          title="Aún no tienes citas"
          action={
            <Button variant="primary" onClick={onGoToStudio} className="d-inline-flex align-items-center gap-2">
              <Wand2 size={18} aria-hidden="true" /> Diseñar un tatuaje
            </Button>
          }
        >
          Crea tu diseño, revisa la cotización y agenda tu sesión en minutos.
        </EmptyState>
      ) : (
        <Row xs={1} md={2} className="g-3 g-lg-4">
          {citas.map((cita) => (
            <Col key={cita.id}>
              <AppointmentCard
                cita={cita}
                mode="cliente"
                onCancel={user && cita.cliente_id === user.id ? setPorCancelar : undefined}
                onComprobante={onComprobante}
              />
            </Col>
          ))}
        </Row>
      )}

      <Modal show={Boolean(porCancelar)} onHide={() => setPorCancelar(null)} centered aria-labelledby="cancelar-titulo">
        <Modal.Header closeButton>
          <Modal.Title id="cancelar-titulo" className="t-title-3">¿Cancelar esta cita?</Modal.Title>
        </Modal.Header>
        {porCancelar && (
          <Modal.Body className="t-subhead">
            Tu sesión con {porCancelar.artista} el {formatFecha(porCancelar.fecha)} a las {porCancelar.hora} se cancelará
            y el horario quedará libre para otros clientes.
          </Modal.Body>
        )}
        <Modal.Footer>
          <Button variant="fill" onClick={() => setPorCancelar(null)}>Mantener cita</Button>
          <Button variant="danger" onClick={confirmarCancelacion}>Cancelar cita</Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

// Vista 4 (tatuador): agenda en orden cronológico con acciones. Las citas canceladas o rechazadas
// se quedan en el registro, pero ya no ocupan horario.
export function VistaAgendaTatuador({ appointments, cargando = false, onUpdateStatus, onReschedule }) {
  const [porReagendar, setPorReagendar] = useState(null);
  const pendientes = appointments.filter((c) => String(c.estado).toLowerCase() === 'pendiente').length;
  const activas = ordenarPorFecha(appointments.filter(esActiva));
  const cerradas = ordenarPorFecha(appointments.filter((c) => !esActiva(c)));
  const tarjeta = (cita) => (
    <Col key={cita.id}>
      <AppointmentCard cita={cita} mode="tatuador" onUpdateStatus={onUpdateStatus} onReschedule={setPorReagendar} />
    </Col>
  );

  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={appointments.length
          ? `${contar(appointments.length, 'cita', 'citas')} · ${contar(pendientes, 'pendiente', 'pendientes')} de confirmar`
          : null}
      />
      {cargando ? <CargandoCitas /> : appointments.length === 0 ? (
        <EmptyState icon={<CalendarX size={28} aria-hidden="true" />} title="Sin citas por ahora">
          Cuando un cliente agende una sesión, aparecerá aquí con su diseño y su cotización.
        </EmptyState>
      ) : (
        <div className="d-grid gap-4">
          {activas.length > 0 && (
            <section aria-labelledby="agenda-proximas">
              <h2 id="agenda-proximas" className="t-title-3 mb-3">Próximas</h2>
              <Row xs={1} lg={2} className="g-3 g-lg-4">{activas.map(tarjeta)}</Row>
            </section>
          )}
          {cerradas.length > 0 && (
            <section aria-labelledby="agenda-cerradas">
              <h2 id="agenda-cerradas" className="t-title-3 mb-3">Canceladas y rechazadas</h2>
              <Row xs={1} lg={2} className="g-3 g-lg-4">{cerradas.map(tarjeta)}</Row>
            </section>
          )}
        </div>
      )}

      {porReagendar && (
        <ReagendarModal
          key={porReagendar.id}
          cita={porReagendar}
          citas={appointments}
          onHide={() => setPorReagendar(null)}
          onSave={onReschedule}
        />
      )}
    </>
  );
}

// Vista 5 (tatuador): diseños generados y referencias de los clientes.
export function VistaDisenosTatuador({ designs }) {
  return (
    <>
      <PageHeader title="Diseños" subtitle="Propuestas de tus clientes con medidas y cotización." />
      {designs.length === 0 ? (
        <EmptyState icon={<ImageOff size={28} aria-hidden="true" />} title="Todavía no hay diseños">
          Los diseños que generen tus clientes aparecerán aquí.
        </EmptyState>
      ) : (
        <Row xs={1} sm={2} lg={3} className="g-3 g-lg-4">
          {designs.map((d) => (
            <Col key={d.id}><DesignCard cita={d} /></Col>
          ))}
        </Row>
      )}
    </>
  );
}
