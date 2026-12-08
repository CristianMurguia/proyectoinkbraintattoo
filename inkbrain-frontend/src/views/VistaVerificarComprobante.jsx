import { useState } from 'react';
import { Alert, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { leerArchivoJSON } from '../lib/comprobante';
import { formatFecha, formatMXN } from '../lib/format';
import { PageHeader } from '../components/ui';

const CAMPOS = [
  ['folio', 'Folio'],
  ['cliente', 'Cliente'],
  ['tatuador', 'Tatuador'],
  ['fecha', 'Fecha', formatFecha],
  ['hora', 'Hora'],
  ['estilo', 'Estilo'],
  ['zona_cuerpo', 'Zona del cuerpo'],
  ['tamano_cm', 'Tamaño', (v) => `${v} cm`],
  ['cotizacion_mxn', 'Cotización', formatMXN],
  ['estado', 'Estado'],
  ['emitido_en', 'Emitido', (v) => new Date(v).toLocaleString('es-MX')],
];

// El administrador sube un comprobante de cita (.json) y la API comprueba su firma digital Ed25519:
// así sabe si lo emitió InkBrain y si alguien cambió algún dato (fecha, precio, estado…).
export default function VistaVerificarComprobante() {
  const [resultado, setResultado] = useState(null);
  const [verificando, setVerificando] = useState(false);

  const verificar = async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setResultado(null);
    setVerificando(true);
    try {
      const documento = await leerArchivoJSON(archivo);
      if (!documento?.comprobante || !documento?.firma) {
        setResultado({ valido: false, motivo: 'El archivo no es un comprobante de InkBrain.' });
        return;
      }
      setResultado(await apiFetch('/comprobantes/verificar', { method: 'POST', body: documento }));
    } catch (err) {
      setResultado({ valido: false, motivo: err.message });
    } finally {
      setVerificando(false);
      e.target.value = '';
    }
  };

  return (
    <>
      <PageHeader
        title="Comprobantes"
        subtitle="Verifica que un comprobante de cita lo emitió InkBrain y que nadie cambió sus datos."
      />
      <Row className="g-4">
        <Col lg={5}>
          <Card>
            <Card.Body className="p-4">
              <h2 className="t-title-3 mb-1">Verificar firma</h2>
              <p className="t-subhead text-label-2 mb-4">
                El cliente descarga su comprobante desde “Mis citas”. Cada uno lleva una firma digital Ed25519 del estudio.
              </p>
              <Form.Group controlId="archivo-comprobante">
                <Form.Label>Archivo del comprobante (.json)</Form.Label>
                <Form.Control type="file" accept="application/json,.json" onChange={verificar} disabled={verificando} />
              </Form.Group>
              {verificando && (
                <div className="d-flex align-items-center gap-2 mt-3" role="status">
                  <Spinner animation="border" size="sm" aria-hidden="true" /> Verificando…
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
        <Col lg={7}>
          {resultado && (
            <Alert variant={resultado.valido ? 'success' : 'danger'} className="d-grid gap-3 mb-0" aria-live="polite">
              <div className="d-flex gap-2 align-items-start">
                {resultado.valido ? <ShieldCheck size={22} className="flex-shrink-0" aria-hidden="true" /> : <ShieldAlert size={22} className="flex-shrink-0" aria-hidden="true" />}
                <div>
                  <strong className="d-block">{resultado.valido ? 'Comprobante auténtico' : 'Comprobante no válido'}</strong>
                  <span>{resultado.motivo}</span>
                </div>
              </div>
              {resultado.valido && resultado.comprobante && (
                <dl className="datos-diseno mb-0">
                  {CAMPOS.filter(([clave]) => resultado.comprobante[clave] != null).map(([clave, etiqueta, formato]) => (
                    <div key={clave}>
                      <dt className="t-subhead">{etiqueta}</dt>
                      <dd className="t-body mb-0 text-break">{formato ? formato(resultado.comprobante[clave]) : resultado.comprobante[clave]}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Alert>
          )}
        </Col>
      </Row>
    </>
  );
}
