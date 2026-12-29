import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Coffee } from "lucide-react";
import { publicMenuApi, type PublicMenu } from "../../api/publicMenu";
import { imageSrc } from "../../api/siteImages";
import { preloaded } from "../../api/preload";
import { PageLoader } from "../../components/ui/Spinner";

export function MenuPage() {
  const [images, setImages] = useState(preloaded.menu?.images ?? []);
  const [loading, setLoading] = useState(!preloaded.menu);
  const [loadError, setLoadError] = useState(false);

  const loadMenu = useCallback(() => {
    setLoading(!preloaded.menu);
    setLoadError(false);
    publicMenuApi
      .get()
      .then((res) => setImages(res.data.images ?? []))
      .catch(() => {
        setLoadError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  if (loading) return <PageLoader />;

  return (
    <main className="public-menu-page">
      <style>{menuStyles}</style>

      <section className="menu-hero">
        <div>
          <p className="menu-kicker">Nuestro Menú</p>
          <h1>Menú</h1>
        </div>
      </section>
      <div className="menu-wave" aria-hidden="true">
        <svg viewBox="0 0 1440 60" preserveAspectRatio="none">
          <path
            d="M0 18C240 5 470 30 720 27 970 25 1210 6 1440 14V60H0Z"
            fill="#FEF9E7"
          />
        </svg>
      </div>

      {loadError ? (
        <section className="menu-empty" role="alert">
          <span className="menu-empty-icon">
            <Coffee size={30} strokeWidth={2} />
          </span>
          <h2>No pudimos cargar la carta</h2>
          <p>La conexión falló por un momento. Puedes volver a intentarlo sin recargar la página.</p>
          <button type="button" className="menu-empty-cta" onClick={loadMenu}>
            Intentar de nuevo
          </button>
        </section>
      ) : images.length > 0 ? (
        <section className="menu-pages">
          {images.map((image, index) => (
            <a key={image._id} href={imageSrc(image._id)} target="_blank" rel="noreferrer">
              <img data-menu-image src={imageSrc(image._id)} alt={`Carta, página ${index + 1}`} />
            </a>
          ))}
        </section>
      ) : (
        <section className="menu-empty">
          <span className="menu-empty-icon">
            <Coffee size={30} strokeWidth={2} />
          </span>
          <h2>Carta en preparación</h2>
          <p>
            Pronto publicaremos aquí nuestra carta.
          </p>
          <Link to="/" className="menu-empty-cta">
            Volver al inicio →
          </Link>
        </section>
      )}
    </main>
  );
}

const menuStyles = `
.public-menu-page {
  --menu-blue: #2043A9;
  --menu-yellow: #FCA613;
  --menu-dark: #101A3A;
  --menu-muted: rgba(16,26,58,.72);
  --menu-sand: #FBF6E2;
  --menu-sand-light: #FEF9E7;
  font-family: "Nunito", system-ui, sans-serif;
  background: var(--menu-sand);
  color: var(--menu-dark);
}
.menu-hero {
  padding: clamp(54px, 8vw, 96px) clamp(20px, 6vw, 72px) clamp(40px, 6vw, 64px);
  background: var(--menu-blue);
}
.menu-kicker {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: .24em;
  text-transform: uppercase;
  color: var(--menu-yellow);
}
.menu-hero h1 {
  font-family: "Caprasimo", cursive;
  font-weight: 400;
  font-size: clamp(52px, 8vw, 100px);
  line-height: .92;
  color: #fff;
  margin: 0;
}
.menu-wave { line-height: 0; }
.menu-pages {
  display: grid;
  gap: 16px;
  max-width: 800px;
  margin: 0 auto;
  padding: clamp(16px, 4vw, 40px) 12px clamp(48px, 8vw, 96px);
}
.menu-pages img { display: block; width: 100%; height: auto; border-radius: 12px; }
.menu-wave svg { display: block; width: 100%; height: 44px; }
.menu-empty {
  min-height: 420px;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 14px;
  text-align: center;
  padding: 48px 20px;
  color: var(--menu-muted);
}
.menu-empty-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--menu-sand-light);
  color: var(--menu-blue);
  border: 2px solid var(--menu-blue);
}
.menu-empty h2 {
  font-family: "Caprasimo", cursive;
  font-weight: 400;
  color: var(--menu-dark);
  font-size: 32px;
  margin: 0;
}
.menu-empty-cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  background: var(--menu-yellow);
  color: var(--menu-blue);
  font-size: 15px;
  font-weight: 800;
  letter-spacing: .06em;
  text-transform: uppercase;
  padding: 14px 24px;
  border-radius: 999px;
  text-decoration: none;
  transition: transform .2s ease;
}
.menu-empty-cta:hover { transform: translateY(-2px); }
@media (max-width: 1080px) {
  .menu-category { grid-template-columns: 1fr; }
  .menu-product-grid { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .menu-product { grid-template-columns: 72px 1fr; }
  .menu-product-media { width: 72px; height: 72px; }
  .menu-product strong { grid-column: 2; }
}
`;
