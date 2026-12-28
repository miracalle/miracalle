import {
  app,
  appStoreUrl,
  googlePlayUrl,
  metadata,
  services,
  environment,
  compareTowns,
  serviceGrid,
  national,
  series,
  compare,
  heat,
  chalco,
  guides,
} from "@/site";
import { Header, ReadMore } from "@/components";
import { Offline } from "@/offline";
import { Sources } from "@/references";

export const generateMetadata = () => metadata(app);
export default function AppPage() {
  return (
    <>
      <Header
        page={app}
        tag="Instalar"
        title="Miracalle en tu celular"
        lead="Guarda el cruce, la fecha y una foto del problema. Tus borradores se quedan en tu dispositivo."
      />
      <div className="app-layout">
        <div className="prose">
          <div className="app-download">
            <img src="/previews/icon-192.png" width="64" height="64" alt="" />
            <div>
              <h2>iPhone y Android™</h2>
              <p>Gratis en México · 18+</p>
            </div>
          </div>
          <div className="links store-links">
            <a href={appStoreUrl}>
              <img src="/app-store-mx.svg" width="144" height="48" alt="Descargar Miracalle en el App Store" />
            </a>
            <a href={googlePlayUrl}>
              <img src="/google-play-mx.png" width="162" height="63" alt="Descargar Miracalle en Google Play" />
            </a>
          </div>
          <h2>Usar sin instalar</h2>
          <a className="btn" href="/#reportar">
            Preparar reporte en la web
          </a>
          <details className="app-install">
            <summary>Agregar a la pantalla de inicio</summary>
            <p>
              En <b>Chrome para Android</b>, abre el menú de tres puntos y elige <b>Agregar a la pantalla principal</b>{" "}
              o <b>Instalar y crear acceso directo</b>.
            </p>
            <p>
              En <b>Safari para iPhone</b>, toca <b>Compartir</b> y <b>Agregar a Inicio</b>. Activa{" "}
              <b>Abrir como app web</b> si aparece y toca <b>Agregar</b>.
            </p>
            <p>
              Para consultar los mapas sin conexión desde el ícono nuevo, ábrelo, vuelve a esta página y guarda la copia
              ahí.
            </p>
          </details>
          <Offline />
        </div>
        <aside>
          <h2>Vista previa de la próxima versión</h2>
          <div className="app-shots">
            <img
              src="/previews/calor.webp"
              width="572"
              height="1243"
              alt="Mapa de calor de solicitudes de Locatel en CDMX con el botón Reportar"
            />
            <img
              src="/previews/reportar.webp"
              width="572"
              height="1243"
              alt="Reporte de bache con el botón Elegir foto y un punto en el cruce de Mérida y Tabasco"
            />
          </div>
          <p>
            Para obtener un folio, usa el <a href="/guias">canal oficial de tu ciudad</a>.
          </p>
          <a href="/privacidad">Privacidad y uso de datos</a>
        </aside>
      </div>
      <section className="block">
        <h2>Qué incluye la copia</h2>
        <div className="stack">
          {[services, environment, serviceGrid, heat, national, series, chalco, compare, compareTowns, guides].map(
            (item) => (
              <ReadMore page={item} key={item.path} />
            ),
          )}
        </div>
      </section>
      <Sources page={app} />
      <small>
        Apple, el logotipo de Apple, iPhone y Safari son marcas de Apple Inc. App Store es una marca de servicio de
        Apple Inc. Android, Google Play y el logotipo de Google Play son marcas de Google LLC.
      </small>
    </>
  );
}
