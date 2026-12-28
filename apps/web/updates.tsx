import { Header } from "./components";
import { updates, feed, url } from "./site";
import { credit, visiblePublications } from "./releases";

const zone = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City",
  dateStyle: "long",
  timeStyle: "short",
});
export function Updates() {
  return (
    <>
      <Header
        page={updates}
        tag="Publicaciones de Miracalle"
        items={visiblePublications.map((item) => item.page)}
        lead="Sigue los cambios en los mapas, las guías y los datos. Mostramos las fechas de Miracalle en hora de Ciudad de México y las de cada fuente junto a su enlace."
      />
      <div className="columns">
        <div className="publication-list">
          {visiblePublications.map((item) => (
            <article key={item.page.path}>
              <time dateTime={item.published}>{zone.format(new Date(item.published))}</time>
              <h2>
                <a href={item.page.path}>{item.title}</a>
              </h2>
              <p>{item.summary}</p>
              {item.updated && (
                <p className="note">
                  Actualización de Miracalle del{" "}
                  <time dateTime={item.updated}>{zone.format(new Date(item.updated))}</time>
                </p>
              )}
              <details>
                <summary>Fuentes originales ({item.sources.length})</summary>
                <ul>
                  {item.sources.map(credit).map((ref) => (
                    <li key={ref.url}>
                      <a href={ref.url}>{ref.text}</a>
                    </li>
                  ))}
                </ul>
              </details>
            </article>
          ))}
        </div>
        <aside>
          <section className="panel mint">
            <h2>Recibe las novedades</h2>
            <p>
              Añade este enlace a tu lector de noticias compatible con Atom. Puedes seguir las publicaciones sin crear
              una cuenta en Miracalle.
            </p>
            <a className="feed-address" href={feed}>
              {url(feed)}
            </a>
          </section>
          <section className="panel">
            <h2>Cómo leer las fechas</h2>
            <p>
              La publicación de un mapa y el periodo que cubre son dos cosas distintas. El mapa de Locatel se publicó en
              2026 con solicitudes de 2019 a 2022.
            </p>
            <a href="/fuentes" className="arrow">
              Fuentes y metodología
            </a>
          </section>
        </aside>
      </div>
    </>
  );
}
