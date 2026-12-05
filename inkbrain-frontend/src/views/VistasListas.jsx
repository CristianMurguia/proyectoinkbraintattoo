import { Button, Col, Row } from 'react-bootstrap';
import { CalendarX, ImageOff, Wand2 } from 'lucide-react';
import { AppointmentCard, DesignCard } from '../components/cards';
import { EmptyState, PageHeader } from '../components/ui';

const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

// Vista 3 (cliente): sus citas.
export function VistaMisCitas({ appointments, onGoToStudio }) {
  return (
    <>
      <PageHeader title="Mis citas" subtitle={appointments.length ? contar(appointments.length, 'cita agendada', 'citas agendadas') : null} />
      {appointments.length === 0 ? (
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
          {appointments.map((cita) => (
            <Col key={cita.id}><AppointmentCard cita={cita} mode="cliente" /></Col>
          ))}
        </Row>
      )}
    </>
  );
}

// Vista 4 (tatuador): agenda con acciones.
export function VistaAgendaTatuador({ appointments, onUpdateStatus }) {
  const pendientes = appointments.filter((c) => String(c.estado).toLowerCase() === 'pendiente').length;
  return (
    <>
      <PageHeader
        title="Agenda"
        subtitle={appointments.length
          ? `${contar(appointments.length, 'cita', 'citas')} · ${contar(pendientes, 'pendiente', 'pendientes')} de confirmar`
          : null}
      />
      {appointments.length === 0 ? (
        <EmptyState icon={<CalendarX size={28} aria-hidden="true" />} title="Sin citas por ahora">
          Cuando un cliente agende una sesión, aparecerá aquí con su diseño y su cotización.
        </EmptyState>
      ) : (
        <Row xs={1} lg={2} className="g-3 g-lg-4">
          {appointments.map((cita) => (
            <Col key={cita.id}><AppointmentCard cita={cita} mode="tatuador" onUpdateStatus={onUpdateStatus} /></Col>
          ))}
        </Row>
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
            <Col key={d.id}><DesignCard design={d} /></Col>
          ))}
        </Row>
      )}
    </>
  );
}
