import { MapExplorer } from "./map-credits";
import { counts, format, locatel } from "@miracalle/contracts/places.ts";
import { grid, gridTopics } from "@miracalle/contracts/grid.ts";
import { districts } from "@miracalle/contracts/map.ts";
import { serviceGrid, heat, archive, suac, methods } from "./site";
import { Structured, ReadMore } from "./components";
import { ServiceGrid } from "./grid";

export function GridStory() {
  const shown = Object.values(grid.summary).reduce((n, s) => n + s.shown, 0);
  const total = Object.values(grid.summary).reduce((n, s) => n + s.total, 0);
  return (
    <>
      <Structured page={serviceGrid} parents={[heat]} />
      <MapExplorer title="Mapa de solicitudes" />
      <details className="map-credits">
        <summary>Archivo de Locatel · junio de 2019 a diciembre de 2022</summary>
        <p>
          {format(shown)} solicitudes de ocho servicios en {grid.cells.length} zonas.{" "}
          <a href={suac.path}>Reportar al SUAC</a>.
        </p>
        <ServiceGrid />
        <p className="note">
          <a href={locatel}>ADIP · Solicitudes *0311</a>. Selección y agrupación de Miracalle con licencia{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Límites del{" "}
          <a href={districts.source}>INEGI · Marco Geoestadístico de diciembre de 2025</a>.
        </p>
        <section className="block">
          <h2>Qué parte del archivo se puede ubicar</h2>
          <p>
            El archivo completo de estos ocho temas suma {format(total)} solicitudes. Este mapa muestra el{" "}
            {((shown / total) * 100).toFixed(1)} %. El resto se excluye por ubicación faltante o inconsistente o por el
            tamaño del grupo.
          </p>
          <div className="table-wrap">
            <table>
              <caption>Cobertura por servicio en las 16 alcaldías</caption>
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th>En el archivo</th>
                  <th>En el mapa</th>
                  <th>Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {gridTopics.map((key) => {
                  const col = grid.summary[key];
                  return (
                    <tr key={key}>
                      <th scope="row">{counts[key]}</th>
                      <td>{format(col.total)}</td>
                      <td>{format(col.shown)}</td>
                      <td>{((100 * col.shown) / col.total).toFixed(1)} %</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <div className="columns">
          <article className="prose">
            <h2>Cómo leer la cuadrícula</h2>
            <p>
              Cada zona cubre como máximo unos 1.05 por 1.11 km. Redondeamos las coordenadas a centésimas de grado y
              separamos los conteos por alcaldía y tema. Si una celda cruza un límite, cada parte se cuenta por
              separado. El centro mostrado es el de la celda entera.
            </p>
            <p>
              Solo mostramos grupos con al menos diez solicitudes del mismo tema en el periodo completo. Cuando aparece
              una colonia, es una etiqueta frecuente del campo <b>colonia_datos</b> para esa zona en el conjunto de
              temas. La etiqueta necesita al menos diez coincidencias y aparecer en el catálogo agregado. No implica que
              todas las solicitudes correspondan a esa colonia.
            </p>
            <p>
              La cantidad depende de cuánta gente vive y transita en la zona y de quién usa el servicio. Puede haber
              varias solicitudes sobre un mismo problema. Los colores no miden riesgos, tiempos de reparación ni calidad
              de vida.
            </p>
          </article>
          <aside>
            <section className="panel lilac">
              <h2>Dos escalas de lectura</h2>
              <p>
                El total por alcaldía puede incluir solicitudes sin coordenadas útiles. Para conocer el total registrado
                o comparar con la encuesta de INEGI, consulta el mapa por alcaldía.
              </p>
              <ReadMore page={heat} />
            </section>
            <div className="stack">
              <ReadMore page={archive} />
              <ReadMore page={methods} />
            </div>
          </aside>
        </div>
      </details>
    </>
  );
}
