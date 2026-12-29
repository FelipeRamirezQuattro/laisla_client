import { Link } from "react-router-dom";
import { ProgressiveImage } from "./ProgressiveImage";
import { useScrollReveal } from "./useScrollReveal";
import { homeImages } from "./helpers";

export function HomeMenuPreview() {
  const revealRef = useScrollReveal<HTMLDivElement>();

  return (
    <section className="li-menu" id="carta">
      <div ref={revealRef} className="li-reveal li-menu-grid">
        <div>
          <p className="li-kicker">Carta corta a propósito</p>
          <h2 className="li-section-title">
            Lo que se pide
            <br />
            dos veces
          </h2>
          <Link to="/menu" className="li-text-link">
            Ver la carta completa →
          </Link>
        </div>
        <div className="li-menu-aside">
          <div className="li-menu-feature-photo li-duotone">
            <ProgressiveImage
              className="image-fill"
              src={homeImages.menuFeature.src}
              alt={homeImages.menuFeature.alt}
              loading="lazy"
            />
          </div>
          <div className="li-menu-roast">
            <p className="li-kicker">Café en barra</p>
            <p className="li-menu-roast-title">Pregunta por el grano de hoy</p>
            <p>
              En la barra te contamos su origen, notas y el método que mejor le
              queda. La disponibilidad cambia con cada lote.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
