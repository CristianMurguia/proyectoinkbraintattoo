import { useState } from 'react';
import { Badge, Button, Card, Spinner } from 'react-bootstrap';
import { Calendar, CalendarClock, CalendarX2, Check, Clock, ImageIcon, MapPin, Ruler, User, X } from 'lucide-react';
import { formatFecha, formatMXN } from '../lib/format';
import { esActiva, yaPaso } from '../lib/agenda';
import { StatusBadge } from './ui';

// Imagen de diseño sobre "papel", sin recortes. Si no hay imagen o no carga, muestra un marcador.
export function DesignImage({ src, alt, className = '', ratio = 'aspect-square' }) {
  const [fallida, setFallida] = useState(null);
  if (!src || fallida === src) {
    return (
      <div className={`paper paper-empty ${ratio} ${className}`} role="img" aria-label={src ? 'Imagen no disponible' : 'Sin imagen'}>
        <ImageIcon size={28} aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className={`paper ${ratio} ${className}`}>
      <img src={src} alt={alt} loading="lazy" onError={() => setFallida(src)} />
    </div>
  );
}

// Vista previa del estudio: vacía, cargando, referencia original o diseño listo.
export function DesignPreview({ image, isReference, isGenerating }) {
  if (isGenerating) {
    return (
      <div className="paper paper-empty aspect-square shimmer" role="status" aria-live="polite">
        <div className="text-center d-grid gap-2">
          <Spinner animation="border" size="sm" className="mx-auto" aria-hidden="true" />
          <span className="t-subhead">Creando tu diseño…</span>
        </div>
      </div>
    );
  }

  if (!image) {
    return (
      <div className="paper paper-empty aspect-square">
        <div className="text-center px-4 d-grid gap-2">
          <ImageIcon size={40} strokeWidth={1.5} className="mx-auto" aria-hidden="true" />
          <span className="t-headline text-body">Tu diseño aparecerá aquí</span>
          <span className="t-subhead">Describe una idea o sube una referencia para empezar.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="paper aspect-square">
      <img src={image} alt={isReference ? 'Imagen de referencia' : 'Diseño de tatuaje generado'} />
      {isReference && <span className="paper-tag">Referencia original</span>}
    </div>
  );
}

// Tarjeta de cita: el cliente ve al tatuador y puede cancelar las suyas;
// el tatuador ve al cliente y puede confirmar, rechazar o reagendar.
export function AppointmentCard({ cita, mode = 'cliente', onUpdateStatus, onReschedule, onCancel }) {
  const esTatuador = mode === 'tatuador';
  const estado = String(cita.estado || '').toLowerCase();
  const activa = esActiva(cita) && !yaPaso(cita.fecha, cita.hora);

  return (
    <Card className="h-100">
      <Card.Body className="d-flex flex-column gap-3">
        <div className="d-flex gap-3">
          <DesignImage src={cita.imagen_diseno} alt={`Diseño: ${cita.descripcion || 'sin descripción'}`} className="thumb" />
          <div className="flex-grow-1 min-w-0">
            <div className="d-flex align-items-start justify-content-between gap-2 mb-1">
              <h3 className="t-headline mb-0 text-truncate">
                {esTatuador ? cita.cliente : cita.artista}
              </h3>
              <StatusBadge estado={cita.estado} />
            </div>
            <p className="t-subhead text-label-2 mb-2">
              {cita.estilo} · {cita.zona_cuerpo} · {cita.tamano_cm} cm
            </p>
            {cita.descripcion && <p className="t-subhead mb-0 text-truncate-2">{cita.descripcion}</p>}
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 divider-top mt-auto">
          <div className="meta-row">
            <span><Calendar size={14} aria-hidden="true" /> {formatFecha(cita.fecha)}</span>
            {cita.hora && <span><Clock size={14} aria-hidden="true" /> {cita.hora}{cita.duracion_horas ? ` · ${cita.duracion_horas} h` : ''}</span>}
          </div>
          <span className="t-headline tnum">{formatMXN(cita.cotizacion)}</span>
        </div>

        {cita.motivo_reagenda && (
          <p className="t-footnote text-label-2 mb-0">Motivo del cambio: {cita.motivo_reagenda}</p>
        )}

        {!esTatuador && onCancel && activa && (
          <Button
            variant="tinted-danger"
            size="sm"
            className="d-inline-flex align-items-center justify-content-center gap-1"
            onClick={() => onCancel(cita)}
          >
            <CalendarX2 size={16} aria-hidden="true" /> Cancelar cita
          </Button>
        )}

        {esTatuador && activa && (
          <div className="d-flex flex-wrap gap-2">
            <Button
              variant="tinted-success"
              size="sm"
              className="flex-fill d-inline-flex align-items-center justify-content-center gap-1"
              disabled={estado === 'confirmada'}
              onClick={() => onUpdateStatus(cita.id, 'Confirmada')}
            >
              <Check size={16} aria-hidden="true" /> Confirmar
            </Button>
            <Button
              variant="tinted-danger"
              size="sm"
              className="flex-fill d-inline-flex align-items-center justify-content-center gap-1"
              disabled={estado === 'rechazada'}
              onClick={() => onUpdateStatus(cita.id, 'Rechazada')}
            >
              <X size={16} aria-hidden="true" /> Rechazar
            </Button>
            <Button
              variant="tinted"
              size="sm"
              className="flex-fill d-inline-flex align-items-center justify-content-center gap-1"
              onClick={() => onReschedule(cita)}
            >
              <CalendarClock size={16} aria-hidden="true" /> Reagendar
            </Button>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

// Tarjeta de diseño para el tatuador.
export function DesignCard({ design }) {
  return (
    <Card className="h-100 overflow-hidden">
      <div className="p-2 pb-0">
        <DesignImage src={design.imagen} alt={design.prompt} ratio="aspect-4x3" />
      </div>
      <Card.Body className="d-flex flex-column gap-2">
        <div className="d-flex align-items-center justify-content-between gap-2">
          <Badge bg="" className="bg-primary-subtle text-primary-emphasis rounded-pill">{design.estilo}</Badge>
          <span className="t-headline tnum">{formatMXN(design.cotizacion)}</span>
        </div>
        <p className="t-subhead mb-0 text-truncate-2">{design.prompt}</p>
        <div className="meta-row mt-auto pt-1">
          <span><User size={14} aria-hidden="true" /> {design.cliente}</span>
          <span><MapPin size={14} aria-hidden="true" /> {design.zona}</span>
          <span><Ruler size={14} aria-hidden="true" /> {design.tamano} cm</span>
          <span><Calendar size={14} aria-hidden="true" /> {formatFecha(design.fecha)}</span>
        </div>
      </Card.Body>
    </Card>
  );
}
