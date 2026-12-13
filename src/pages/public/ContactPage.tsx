import { contact, socialLinks } from '../../utils/siteInfo';
import business from '../../config/business.json';
import { InfoPage } from './InfoPage';

export function ContactPage() {
  const { street, locality, region } = business.address;
  return (
    <InfoPage title="Contacto">
      <p>Escríbenos o visítanos en La Isla Café Picnic.</p>
      <h2>Dirección</h2>
      <p>{street}, {locality}, {region}.</p>
      <h2>Horario</h2>
      <p>Lunes a sábado, de 2 a 9 pm.</p>
      <h2>Canales</h2>
      <ul>
        <li>Teléfono: <a href={contact.phoneHref}>{contact.phone}</a></li>
        <li>WhatsApp: <a href={contact.whatsappHref}>escribir por WhatsApp</a></li>
        <li>Correo: <a href={`mailto:${contact.email}`}>{contact.email}</a></li>
        <li><a href={socialLinks.instagram}>Instagram</a></li>
        <li><a href={socialLinks.tiktok}>TikTok</a></li>
      </ul>
    </InfoPage>
  );
}
