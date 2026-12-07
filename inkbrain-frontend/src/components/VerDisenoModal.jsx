import { useState } from 'react';
import { Button, Col, Modal, Row } from 'react-bootstrap';
import { Download, ExternalLink, ImageIcon, ShieldAlert, ShieldCheck, ZoomIn, ZoomOut } from 'lucide-react';
import { formatFecha, formatMXN } from '../lib/format';
import { abrirImagen, descargarImagen } from '../lib/imagen';
import { TINTAS } from '../data/opciones';
import { StatusBadge } from './ui';

const nombreTinta = (valor) => TINTAS.find((t) => t.value === valor)?.label || valor;

// Diseño de una cita a tamaño completo, con todo lo que pidió el cliente, para que el tatuador
// lo analice. "Tamaño real" muestra la imagen a 100 % con desplazamiento.
export default function VerDisenoModal({ cita, onHide }) {
  const [tamanoReal, setTamanoReal] = useState(false);
  const [fallida, setFallida] = useState(false);
  const imagen = fallida ? null : cita.imagen_diseno;
  const nombreArchivo = `diseno ${cita.cliente || ''} ${cita.fecha || ''}`;

  const datos = [
    ['Cliente', cita.cliente],
    ['Fecha', cita.fecha && `${formatFecha(cita.fecha)}${cita.hora ? ` · ${cita.hora}` : ''}${cita.duracion_horas ? ` · ${cita.duracion_horas} h` : ''}`],
    ['Estilo', cita.estilo],
    ['Zona del cuerpo', cita.zona_cuerpo],
    ['Tamaño', cita.tamano_cm && `${cita.tamano_cm} cm`],
    ['Tinta', cita.color && nombreTinta(cita.color)],
    ['Cotización', cita.cotizacion != null && formatMXN(cita.cotizacion)],
  ].filter(([, valor]) => valor);
  const alterada = cita.datos_integros === false;

  return (
    <Modal show onHide={onHide} centered size="xl" fullscreen="md-down" aria-labelledby="diseno-titulo">
      <Modal.Header closeButton>
        <Modal.Title id="diseno-titulo" className="t-title-3">Diseño de {cita.cliente}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row className="g-4">
          <Col lg={7} className="d-grid gap-2 align-content-start">
            {imagen ? (
              <div className={`paper diseno-completo ${tamanoReal ? 'tamano-real' : ''}`} tabIndex={tamanoReal ? 0 : undefined}>
                <img src={imagen} alt={`Diseño completo: ${cita.descripcion || 'sin descripción'}`} onError={() => setFallida(true)} />
              </div>
            ) : (
              <div className="paper paper-empty aspect-square" role="img" aria-label="Imagen no disponible">
                <div className="text-center d-grid gap-2 px-4">
                  <ImageIcon size={32} className="mx-auto" aria-hidden="true" />
                  <span className="t-subhead">{cita.imagen_diseno ? 'No se pudo cargar la imagen.' : 'El cliente no adjuntó imagen.'}</span>
                </div>
              </div>
            )}
            {imagen && (
              <div className="d-flex flex-wrap gap-2">
                <Button variant="primary" className="d-inline-flex align-items-center gap-2" onClick={() => descargarImagen(imagen, nombreArchivo)}>
                  <Download size={18} aria-hidden="true" /> Descargar
                </Button>
                <Button variant="tinted" className="d-inline-flex align-items-center gap-2" aria-pressed={tamanoReal} onClick={() => setTamanoReal((v) => !v)}>
                  {tamanoReal ? <ZoomOut size={18} aria-hidden="true" /> : <ZoomIn size={18} aria-hidden="true" />}
                  {tamanoReal ? 'Ajustar a la ventana' : 'Tamaño real'}
                </Button>
                <Button variant="fill" className="d-inline-flex align-items-center gap-2" onClick={() => abrirImagen(imagen)}>
                  <ExternalLink size={18} aria-hidden="true" /> Abrir en otra pestaña
                </Button>
              </div>
            )}
          </Col>
          <Col lg={5} className="d-grid gap-3 align-content-start">
            <div><StatusBadge estado={cita.estado} /></div>
            {alterada && (
              <div className="alert alert-danger d-flex gap-2 mb-0" role="alert">
                <ShieldAlert size={20} className="flex-shrink-0" aria-hidden="true" />
                <span className="t-subhead">Parte de los datos de esta cita no pasó la verificación de integridad y no se muestra. Pide al cliente que te los envíe de nuevo.</span>
              </div>
            )}
            <section aria-labelledby="diseno-idea">
              <h3 id="diseno-idea" className="t-headline mb-1">Idea del cliente</h3>
              <p className="t-body mb-0 texto-completo">{cita.descripcion || 'Sin descripción.'}</p>
            </section>
            {cita.notas && (
              <section aria-labelledby="diseno-notas">
                <h3 id="diseno-notas" className="t-headline mb-1">Notas</h3>
                <p className="t-body mb-0 texto-completo">{cita.notas}</p>
              </section>
            )}
            {cita.imagen_sha256 && (
              <p className="t-footnote text-label-2 mb-0 d-flex gap-1 align-items-start">
                <ShieldCheck size={16} className="flex-shrink-0 text-success" aria-hidden="true" />
                <span>Imagen verificada (SHA-256: <code title={cita.imagen_sha256}>{cita.imagen_sha256.slice(0, 16)}…</code>)</span>
              </p>
            )}
            <dl className="datos-diseno mb-0">
              {datos.map(([etiqueta, valor]) => (
                <div key={etiqueta}>
                  <dt className="t-subhead text-label-2">{etiqueta}</dt>
                  <dd className="t-body mb-0">{valor}</dd>
                </div>
              ))}
            </dl>
          </Col>
        </Row>
      </Modal.Body>
    </Modal>
  );
}
