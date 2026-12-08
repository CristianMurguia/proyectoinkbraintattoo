import { Card } from 'react-bootstrap';
import { ArrowLeft, Droplet } from 'lucide-react';

const CORREO = 'inkbraintatto@gmail.com';
const ACTUALIZADA = '8 de diciembre de 2026';

// Página pública (no pide iniciar sesión) con la política de privacidad. Google la enlaza desde la
// pantalla de "Continuar con Google".
export default function PoliticaPrivacidad() {
  return (
    <main id="contenido" className="privacidad">
      <div className="acceso-marca mb-4">
        <span className="brand-mark"><Droplet size={22} strokeWidth={2.5} aria-hidden="true" /></span>
        <span className="brand-name">InkBrain</span>
      </div>
      <Card className="privacidad-tarjeta">
        <Card.Body className="p-4 p-sm-5 texto-legal">
          <h1 className="t-title-1 mb-1">Política de privacidad</h1>
          <p className="t-subhead text-label-2">Última actualización: {ACTUALIZADA}</p>

          <p>
            InkBrain Tattoo Studio (“InkBrain”, “nosotros”) es responsable de los datos personales que se usan en esta
            aplicación para diseñar tatuajes, cotizarlos y agendar citas. Para cualquier duda escríbenos a{' '}
            <a href={`mailto:${CORREO}`}>{CORREO}</a>.
          </p>

          <h2>Qué datos guardamos</h2>
          <ul>
            <li><strong>Tu cuenta:</strong> nombre, correo electrónico y tipo de cuenta (cliente, tatuador o administrador). La contraseña nunca se guarda: solo un hash con bcrypt.</li>
            <li><strong>Tus citas:</strong> tatuador, fecha y hora, estilo, zona del cuerpo, tamaño, tinta, cotización, la descripción de tu idea, tus notas para el tatuador y la imagen del diseño.</li>
            <li><strong>Verificación en dos pasos</strong> (si la activas): la clave de tu app autenticadora y los códigos de respaldo.</li>
            <li><strong>Si entras con Google:</strong> solo recibimos tu nombre, tu correo, si Google ya lo verificó y un identificador de tu cuenta de Google. No recibimos tu contraseña de Google ni acceso a tus contactos, archivos o correos.</li>
          </ul>

          <h2>Para qué los usamos</h2>
          <ul>
            <li>Crear y proteger tu cuenta, y confirmar tu correo.</li>
            <li>Agendar tus citas y que el tatuador vea tu diseño, tus notas y tu cotización.</li>
            <li>Enviarte correos de confirmación de cuenta e invitaciones.</li>
            <li>Emitir comprobantes de cita firmados digitalmente.</li>
          </ul>
          <p>No vendemos tus datos ni los usamos para publicidad.</p>

          <h2>Con quién se comparten</h2>
          <p>Solo con los servicios que hacen funcionar la aplicación:</p>
          <ul>
            <li><strong>Render</strong> (hospedaje de la aplicación) y <strong>Neon</strong> (base de datos).</li>
            <li><strong>Brevo</strong>, para enviar los correos.</li>
            <li><strong>Google</strong>, solo si eliges “Continuar con Google”.</li>
            <li><strong>Pollinations</strong>, el generador de imágenes con inteligencia artificial: recibe el texto con el que describes tu diseño. No escribas datos personales en esa descripción.</li>
          </ul>
          <p>Dentro del estudio, cada tatuador ve solo las citas que tiene asignadas, y el administrador gestiona las cuentas de los tatuadores.</p>

          <h2>Cómo los protegemos</h2>
          <ul>
            <li>Toda la comunicación viaja cifrada por HTTPS.</li>
            <li>La descripción, las notas y la imagen de cada cita se guardan cifradas (AES-256), y se comprueba con una huella SHA-256 que la imagen no cambió.</li>
            <li>Las sesiones y los comprobantes llevan firma digital, y puedes activar la verificación en dos pasos.</li>
          </ul>

          <h2>Cookies y almacenamiento</h2>
          <p>
            No usamos cookies de rastreo ni de publicidad. Tu navegador guarda tu sesión y tu preferencia de modo claro u
            oscuro. Al entrar con Google se usa una cookie temporal de 10 minutos que solo sirve para completar ese inicio de sesión.
          </p>

          <h2>Cuánto tiempo y tus derechos</h2>
          <p>
            Guardamos tus datos mientras tengas una cuenta. Puedes pedirnos en cualquier momento acceder a tus datos,
            corregirlos, eliminarlos u oponerte a su uso (derechos ARCO) escribiendo a{' '}
            <a href={`mailto:${CORREO}`}>{CORREO}</a>. Si borramos tu cuenta, se borran también tus citas.
          </p>

          <h2>Cambios</h2>
          <p className="mb-0">Si cambiamos esta política, actualizaremos la fecha de arriba.</p>
        </Card.Body>
      </Card>
      <a href="/" className="d-inline-flex align-items-center gap-1 mt-4 t-subhead">
        <ArrowLeft size={16} aria-hidden="true" /> Volver a InkBrain
      </a>
    </main>
  );
}
