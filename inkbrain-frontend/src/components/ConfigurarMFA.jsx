import { useEffect, useState } from 'react';
import { Alert, Button, FloatingLabel, Form, Spinner } from 'react-bootstrap';
import { Download } from 'lucide-react';
import { apiFetch } from '../lib/api';

// Activa la verificación en dos pasos: escanear el QR con una app autenticadora, escribir el primer
// código y guardar los códigos de respaldo. `token` es el desafío del administrador que aún no la
// tiene; desde la app no hace falta (va la cookie de sesión). Al terminar llama a onListo con la sesión nueva que devuelve la API.
export default function ConfigurarMFA({ token, onListo }) {
  const [datos, setDatos] = useState(null);
  const [codigo, setCodigo] = useState('');
  const [resultado, setResultado] = useState(null);
  const [guardados, setGuardados] = useState(false);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    apiFetch('/usuarios/mfa/configurar', { method: 'POST', token })
      .then((r) => { if (vigente) setDatos(r); })
      .catch((e) => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [token]);

  const activar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      setResultado(await apiFetch('/usuarios/mfa/activar', { method: 'POST', token, body: { codigo } }));
    } catch (err) {
      setError(err.message);
      setCodigo('');
    } finally {
      setEnviando(false);
    }
  };

  const descargarCodigos = () => {
    const texto = `Códigos de respaldo de InkBrain Tattoo\nCada uno sirve una sola vez.\n\n${resultado.codigos_respaldo.join('\n')}\n`;
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'inkbrain-codigos-respaldo.txt';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  if (resultado) {
    return (
      <div className="d-grid gap-3">
        <Alert variant="success" className="mb-0 t-subhead">Verificación en dos pasos activada.</Alert>
        <div>
          <h2 className="t-headline mb-1">Guarda tus códigos de respaldo</h2>
          <p className="t-subhead text-label-2 mb-2">
            Si pierdes el teléfono, entra con uno de estos códigos. Cada uno sirve una sola vez y no se volverán a mostrar.
          </p>
          <ul className="codigos-respaldo list-unstyled mb-0" aria-label="Códigos de respaldo">
            {resultado.codigos_respaldo.map((c) => <li key={c}><code>{c}</code></li>)}
          </ul>
        </div>
        <Button variant="tinted" className="d-inline-flex align-items-center justify-content-center gap-2" onClick={descargarCodigos}>
          <Download size={18} aria-hidden="true" /> Descargar códigos
        </Button>
        <Form.Check
          id="mfa-codigos-guardados"
          label="Ya guardé mis códigos en un lugar seguro"
          checked={guardados}
          onChange={(e) => setGuardados(e.target.checked)}
        />
        <Button variant="primary" size="lg" disabled={!guardados} onClick={() => onListo(resultado)}>Continuar</Button>
      </div>
    );
  }

  if (!datos) {
    return error
      ? <Alert variant="danger" className="t-subhead mb-0">{error}</Alert>
      : <div className="text-center py-4" role="status"><Spinner animation="border" aria-hidden="true" /><span className="visually-hidden">Preparando…</span></div>;
  }

  return (
    <Form onSubmit={activar} className="d-grid gap-3" noValidate>
      <ol className="t-subhead ps-3 mb-0 d-grid gap-1">
        <li>Instala una app autenticadora (Google Authenticator, Microsoft Authenticator, Authy…).</li>
        <li>Escanea este código QR con la app.</li>
        <li>Escribe el código de 6 dígitos que te muestra.</li>
      </ol>
      <img src={datos.qr} alt="Código QR para la app autenticadora" className="qr-mfa mx-auto" width="200" height="200" />
      <details className="t-footnote text-label-2">
        <summary>¿No puedes escanearlo? Escribe esta clave en la app</summary>
        <code className="d-block mt-2 text-break user-select-all">{datos.secreto.match(/.{1,4}/g).join(' ')}</code>
      </details>
      {error && <Alert variant="danger" className="t-subhead mb-0">{error}</Alert>}
      <FloatingLabel controlId="mfa-codigo-nuevo" label="Código de 6 dígitos">
        <Form.Control
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          placeholder="Código de 6 dígitos"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
        />
      </FloatingLabel>
      <Button type="submit" variant="primary" size="lg" disabled={enviando || codigo.length !== 6}>
        {enviando && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
        Activar
      </Button>
    </Form>
  );
}
