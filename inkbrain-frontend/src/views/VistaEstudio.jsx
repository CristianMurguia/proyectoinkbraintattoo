import { Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Calendar, Check, Upload, Wand2 } from 'lucide-react';
import { ESTILOS, TINTAS, ZONAS } from '../data/opciones';
import { formatMXN } from '../lib/format';
import { Avatar, ChipGroup, PageHeader, SegmentedControl } from '../components/ui';
import { DesignPreview } from '../components/cards';

const TAMANO_MIN = 5;
const TAMANO_MAX = 50;

// Vista 1 (cliente): generar el diseño con IA o desde una referencia, y cotizarlo.
export default function VistaEstudio({
  aiMode,
  onAiModeChange,
  promptText,
  onPromptChange,
  refNotes,
  onRefNotesChange,
  uploadedFile,
  uploadedPreview,
  onFileChange,
  generatedImage,
  isGenerating,
  quoteParams,
  onQuoteParamsChange,
  cotizacion,
  tatuadores, // los dados de alta por el administrador (null mientras cargan)
  artista, // el elegido, o null si no hay ninguno disponible
  onGenerate,
  onGoToBooking,
}) {
  const set = (campo, valor) => onQuoteParamsChange({ ...quoteParams, [campo]: valor });
  const pct = ((quoteParams.tamano - TAMANO_MIN) / (TAMANO_MAX - TAMANO_MIN)) * 100;
  const tinta = TINTAS.find((t) => t.value === quoteParams.color)?.label;

  return (
    <>
      <PageHeader
        title="Diseña tu tatuaje"
        subtitle="Describe tu idea o sube una referencia. Te mostramos el diseño y su precio estimado."
      />

      <Row className="g-4">
        <Col lg={7}>
          <Card>
            <Card.Body>
              <Form onSubmit={onGenerate} className="d-grid gap-4">
                <SegmentedControl
                  name="modo-ia"
                  label="Cómo quieres crear tu diseño"
                  value={aiMode}
                  onChange={onAiModeChange}
                  options={[
                    { value: 'texto', label: 'Describir idea', icon: <Wand2 size={16} aria-hidden="true" /> },
                    { value: 'imagen', label: 'Subir referencia', icon: <Upload size={16} aria-hidden="true" /> },
                  ]}
                />

                {aiMode === 'texto' ? (
                  <Form.Group controlId="idea">
                    <Form.Label>Tu idea</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={4}
                      value={promptText}
                      onChange={(e) => onPromptChange(e.target.value)}
                      placeholder="Un lobo geométrico rodeado de pinos y fases lunares, en tinta negra con puntillismo"
                    />
                    <Form.Text>Menciona el motivo, los elementos y el ambiente que buscas.</Form.Text>
                  </Form.Group>
                ) : (
                  <div className="d-grid gap-3">
                    <div>
                      <span className="form-label d-block">Imagen de referencia</span>
                      <label className="dropzone">
                        <span className="dropzone-icon"><Upload size={22} aria-hidden="true" /></span>
                        <span className="t-headline">{uploadedFile ? uploadedFile.name : 'Elige una imagen'}</span>
                        <span className="t-footnote text-label-2">
                          {uploadedFile ? 'Elige otra para cambiarla' : 'PNG o JPG. La convertimos en plantilla de tatuaje.'}
                        </span>
                        <input type="file" accept="image/*" onChange={onFileChange} className="visually-hidden" />
                      </label>
                    </div>
                    <Form.Group controlId="ref-notas">
                      <Form.Label>Notas sobre la imagen <span className="text-label-2 fw-normal">(opcional)</span></Form.Label>
                      <Form.Control
                        type="text"
                        value={refNotes}
                        onChange={(e) => onRefNotesChange(e.target.value)}
                        placeholder="Solo las líneas principales, o con sombras marcadas"
                      />
                    </Form.Group>
                  </div>
                )}

                <div>
                  <span className="form-label d-block" id="estilo-label">Estilo</span>
                  <ChipGroup
                    name="estilo"
                    labelledBy="estilo-label"
                    value={quoteParams.estilo}
                    onChange={(v) => set('estilo', v)}
                    options={ESTILOS}
                  />
                </div>

                <Row className="g-3">
                  <Col sm={6}>
                    <Form.Group controlId="zona">
                      <Form.Label>Zona del cuerpo</Form.Label>
                      <Form.Select value={quoteParams.zona} onChange={(e) => set('zona', e.target.value)}>
                        {ZONAS.map((z) => <option key={z}>{z}</option>)}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col sm={6}>
                    <span className="form-label d-block">Tinta</span>
                    <SegmentedControl
                      name="tinta"
                      label="Tinta"
                      className="segmented-field"
                      value={quoteParams.color}
                      onChange={(v) => set('color', v)}
                      options={TINTAS}
                    />
                  </Col>
                </Row>

                <Form.Group controlId="tamano">
                  <div className="d-flex justify-content-between align-items-baseline">
                    <Form.Label>Tamaño</Form.Label>
                    <span className="t-headline tnum">{quoteParams.tamano} cm</span>
                  </div>
                  <Form.Range
                    className="ink-range"
                    min={TAMANO_MIN}
                    max={TAMANO_MAX}
                    value={quoteParams.tamano}
                    style={{ '--pct': `${pct}%` }}
                    onChange={(e) => set('tamano', Number(e.target.value))}
                    aria-valuetext={`${quoteParams.tamano} centímetros`}
                  />
                  <div className="range-scale t-footnote text-label-2 tnum">
                    <span>{TAMANO_MIN} cm</span>
                    <span>{TAMANO_MAX} cm</span>
                  </div>
                </Form.Group>

                <fieldset>
                  <legend className="form-label">Tatuador</legend>
                  {tatuadores === null && (
                    <p className="t-subhead text-label-2 d-flex align-items-center gap-2 mb-0" role="status">
                      <Spinner animation="border" size="sm" aria-hidden="true" /> Cargando tatuadores…
                    </p>
                  )}
                  {tatuadores?.length === 0 && (
                    <p className="t-subhead text-label-2 inset-group py-3 mb-0">
                      Por ahora no hay tatuadores disponibles. Vuelve pronto para agendar tu cita.
                    </p>
                  )}
                  {tatuadores?.length > 0 && (
                    <div className="option-list">
                      {tatuadores.map((a) => (
                        <div key={a.id}>
                          <input
                            type="radio"
                            className="option-input visually-hidden"
                            id={`artista-${a.id}`}
                            name="artista"
                            value={a.id}
                            checked={artista?.id === a.id}
                            onChange={() => set('tatuador_id', a.id)}
                          />
                          <label className="option-card" htmlFor={`artista-${a.id}`}>
                            <Avatar nombre={a.nombre} size={44} />
                            <span className="min-w-0">
                              <span className="t-headline d-block">{a.nombre}</span>
                              <span className="t-footnote text-label-2 d-flex flex-wrap gap-2">
                                {a.especialidad && <span>{a.especialidad}</span>}
                                <span className="tnum">Tarifa base {formatMXN(a.tarifaBase, { conMoneda: false })}</span>
                              </span>
                            </span>
                            <span className="option-check"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </fieldset>

                <div className="d-grid gap-2">
                  <div className="d-flex d-lg-none justify-content-between align-items-baseline">
                    <span className="text-label-2 t-subhead">Cotización estimada</span>
                    <span className="t-title-3 tnum">{formatMXN(cotizacion)}</span>
                  </div>
                  <Button type="submit" variant="primary" size="lg" disabled={isGenerating} className="d-inline-flex align-items-center justify-content-center gap-2">
                    {isGenerating ? (
                      <><Spinner animation="border" size="sm" aria-hidden="true" /> Generando…</>
                    ) : aiMode === 'imagen' ? (
                      <><Upload size={20} aria-hidden="true" /> Convertir en plantilla</>
                    ) : (
                      <><Wand2 size={20} aria-hidden="true" /> Generar diseño</>
                    )}
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={5}>
          <div className="sticky-panel d-grid gap-3">
            <Card>
              <Card.Body className="d-grid gap-3">
                <DesignPreview
                  image={generatedImage || uploadedPreview}
                  isReference={!generatedImage && !!uploadedPreview}
                  isGenerating={isGenerating}
                />

                <div>
                  <span className="t-subhead text-label-2 d-block">Cotización estimada</span>
                  <div aria-live="polite">
                    <span className="price-display">{formatMXN(cotizacion, { conMoneda: false })}</span>
                    <span className="price-currency">MXN</span>
                  </div>
                </div>

                <dl className="summary-list inset-group">
                  <div><dt>Estilo</dt><dd>{quoteParams.estilo}</dd></div>
                  <div><dt>Zona</dt><dd>{quoteParams.zona}</dd></div>
                  <div><dt>Tamaño</dt><dd className="tnum">{quoteParams.tamano} cm</dd></div>
                  <div><dt>Tinta</dt><dd>{tinta}</dd></div>
                  <div><dt>Tatuador</dt><dd>{artista?.nombre ?? 'Sin tatuadores disponibles'}</dd></div>
                </dl>

                <Button variant="tinted" size="lg" onClick={onGoToBooking} disabled={!artista} className="d-inline-flex align-items-center justify-content-center gap-2">
                  <Calendar size={20} aria-hidden="true" /> Agendar cita
                </Button>
                <p className="t-footnote text-label-2 text-center mb-0">
                  El precio final lo confirma el tatuador.
                </p>
              </Card.Body>
            </Card>
          </div>
        </Col>
      </Row>
    </>
  );
}
