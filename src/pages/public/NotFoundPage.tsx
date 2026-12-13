import { Link } from 'react-router-dom';
import { InfoPage } from './InfoPage';

export function NotFoundPage() {
  return (
    <InfoPage title="Página no encontrada">
      <p>La dirección que buscas no existe. <Link to="/">Volver al inicio</Link>.</p>
    </InfoPage>
  );
}
