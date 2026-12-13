import { Link } from 'react-router-dom';
import { contact } from '../../utils/siteInfo';
import { InfoPage } from './InfoPage';

export function TermsPage() {
  return (
    <InfoPage title="Términos de uso">
      <p>Estas condiciones aplican al sitio laislacafepicnic.com de La Isla Café Picnic, Ibagué.</p>
      <h2>Reservas e inscripciones</h2>
      <p>
        Enviar el formulario es una solicitud. La reserva queda en firme cuando te la confirmamos. Los
        cupos de eventos y cenas dependen de la disponibilidad.
      </p>
      <h2>Carta, precios y eventos</h2>
      <p>La información publicada puede cambiar. Si tienes dudas, confírmala con nosotros antes de venir.</p>
      <h2>Contenido del sitio</h2>
      <p>Los textos, fotos y la marca pertenecen a La Isla Café Picnic.</p>
      <h2>Contacto</h2>
      <p>
        <a href={`mailto:${contact.email}`}>{contact.email}</a> · <a href={contact.phoneHref}>{contact.phone}</a>.
        Sobre tus datos, lee nuestra <Link to="/privacidad">política de privacidad</Link>.
      </p>
    </InfoPage>
  );
}
