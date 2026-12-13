import { contact } from '../../utils/siteInfo';
import business from '../../config/business.json';
import { InfoPage } from './InfoPage';

export function PrivacyPage() {
  return (
    <InfoPage title="Política de privacidad">
      <p>
        La Isla Café Picnic ({business.address.street}, {business.address.locality}) trata tus datos
        personales conforme a la Ley 1581 de 2012 de Colombia.
      </p>
      <h2>Qué datos recogemos</h2>
      <ul>
        <li>Reservas de mesa: nombre, correo, teléfono, fecha, hora, número de personas, zona, ocasión especial y tus notas.</li>
        <li>Eventos: nombre, correo, teléfono, número de cupos y tus notas.</li>
        <li>Cena con desconocidos: nombre, correo, teléfono, rango de edad y tus respuestas al cuestionario.</li>
        <li>Boletín: tu correo.</li>
      </ul>
      <h2>Para qué los usamos</h2>
      <p>
        Para gestionar tu reserva o inscripción, contactarte sobre ella y enviarte el boletín si lo pides.
        En la cena con desconocidos usamos tus respuestas para armar las mesas según compatibilidad.
      </p>
      <h2>Servicios de terceros</h2>
      <ul>
        <li>Amazon Web Services aloja el servidor que guarda los datos, y Hostinger el sitio.</li>
        <li>Google presta el envío de correos, el mapa, las tipografías (Google Fonts) y el inicio de sesión de Google, cuyo código carga el sitio.</li>
        <li>Cloudflare Turnstile frena envíos automáticos.</li>
      </ul>
      <h2>Tus derechos</h2>
      <p>
        Puedes conocer, actualizar, rectificar o pedir que eliminemos tus datos, y retirar tu
        autorización, escribiendo a <a href={`mailto:${contact.email}`}>{contact.email}</a>. Si no
        atendemos tu solicitud, puedes acudir a la Superintendencia de Industria y Comercio.
      </p>
    </InfoPage>
  );
}
