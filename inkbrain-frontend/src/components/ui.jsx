import { useState } from 'react';
import { ToggleButton } from 'react-bootstrap';
import { iniciales } from '../lib/format';

// Control segmentado accesible (grupo de radios con aspecto de Apple).
export function SegmentedControl({ name, value, onChange, options, label, className = '' }) {
  return (
    <div role="radiogroup" aria-label={label} className={`segmented ${className}`}>
      {options.map((op) => (
        <ToggleButton
          key={op.value}
          id={`${name}-${op.value}`.replace(/\s+/g, '-')}
          type="radio"
          variant="segment"
          name={name}
          value={op.value}
          checked={value === op.value}
          onChange={(e) => onChange(e.currentTarget.value)}
        >
          {op.icon}
          {op.label}
        </ToggleButton>
      ))}
    </div>
  );
}

// Grupo de opciones tipo chip (una sola selección).
export function ChipGroup({ name, value, onChange, options, labelledBy }) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="chip-group">
      {options.map((op) => {
        const valor = typeof op === 'string' ? op : op.value;
        const texto = typeof op === 'string' ? op : op.label;
        const disabled = typeof op === 'object' && Boolean(op.disabled);
        const motivo = typeof op === 'object' ? op.motivo : null;
        return (
          <ToggleButton
            key={valor}
            id={`${name}-${valor}`.replace(/[^\w-]+/g, '-')}
            type="radio"
            variant="chip"
            name={name}
            value={valor}
            checked={value === valor}
            disabled={disabled}
            title={motivo || undefined}
            aria-label={motivo ? `${texto}, ${motivo.toLowerCase()}` : undefined}
            onChange={(e) => onChange(e.currentTarget.value)}
          >
            {texto}
          </ToggleButton>
        );
      })}
    </div>
  );
}

// Foto de perfil con iniciales si la imagen no carga.
export function Avatar({ src, nombre, size = 40 }) {
  const [fallo, setFallo] = useState(false);
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden="true"
    >
      {src && !fallo ? <img src={src} alt="" onError={() => setFallo(true)} /> : iniciales(nombre)}
    </span>
  );
}

const ESTADOS = {
  pendiente: { texto: 'Pendiente', bg: 'warning-subtle', color: 'warning-emphasis' },
  confirmada: { texto: 'Confirmada', bg: 'success-subtle', color: 'success-emphasis' },
  rechazada: { texto: 'Rechazada', bg: 'danger-subtle', color: 'danger-emphasis' },
  reagendada: { texto: 'Reagendada', bg: 'info-subtle', color: 'info-emphasis' },
  cancelada: { texto: 'Cancelada', bg: 'secondary-subtle', color: 'body-secondary' },
};

export function StatusBadge({ estado }) {
  const clave = String(estado || 'pendiente').toLowerCase();
  const info = ESTADOS[clave] || { texto: estado, bg: 'secondary-subtle', color: 'body-secondary' };
  return (
    <span className={`badge rounded-pill status-badge bg-${info.bg} text-${info.color}`}>
      {info.texto}
    </span>
  );
}

export function EmptyState({ icon, title, children, action }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">{icon}</span>
      <h2 className="t-title-3 mb-0">{title}</h2>
      {children && <p className="text-label-2 mb-0" style={{ maxWidth: 360 }}>{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, aside }) {
  return (
    <header className="d-flex flex-column flex-sm-row align-items-sm-end justify-content-between gap-3 mb-4">
      <div>
        <h1 className="t-large-title mb-1">{title}</h1>
        {subtitle && <p className="text-label-2 mb-0">{subtitle}</p>}
      </div>
      {aside}
    </header>
  );
}
