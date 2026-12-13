import { Link } from 'react-router-dom';
import { InfoPage } from './InfoPage';

export function AboutPage() {
  return (
    <InfoPage title="Nosotros">
      <p>
        La Isla Café Picnic es un café en el barrio La Macarena de Ibagué, Tolima. Un lugar para tomar
        café, compartir la mesa y dejar que el día vaya a otro ritmo: vivir sin afán.
      </p>
      <h2>Qué puedes hacer aquí</h2>
      <ul>
        <li><Link to="/menu">Ver la carta</Link></li>
        <li><Link to="/reservar/mesa">Reservar una mesa</Link></li>
        <li><Link to="/reservar/eventos">Conocer los eventos</Link></li>
        <li><Link to="/reservar/cena-con-desconocidos">Sumarte a la cena con desconocidos</Link></li>
      </ul>
      <p>Abrimos de lunes a sábado, de 2 a 9 pm. <Link to="/contacto">Cómo encontrarnos</Link>.</p>
    </InfoPage>
  );
}
