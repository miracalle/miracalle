import refs from "@miracalle/contracts/references.json";
import { describeRegion, inRegion, regions, regionPath, type Region } from "@miracalle/contracts/urban.ts";
import { servicePath } from "@miracalle/contracts/services.ts";
import { serviceMap } from "@miracalle/contracts/service-maps.ts";
import { serviceArea, serviceRows } from "@miracalle/contracts/service-data.ts";
import { Header, ReadMore } from "./components";
import { Sources } from "./references";
import { Downloads } from "./downloads";
import { ServiceExplorer } from "./service-explorer";
import { catalog, guidePages, services, serviceInfo, methods } from "./site";
import "./urban.css";

export function ServicesStory({ region }: { region?: Region }) {
  const page = region ? serviceInfo(region) : services;
  const area = serviceArea(region);
  return (
    <article className="urban-story public-service">
      <Header
        page={page}
        parents={region ? [services] : []}
        tag="Año 2024 · INEGI · CNGMD 2025"
        title={region ? "Alumbrado y agua en " + inRegion(region) : "Alumbrado y agua por municipio"}
        lead={
          region ? (
            <>
              Explora {region.code === "09" ? "las" : "los"} {area.units} {describeRegion(region)}. Consulta cuántas
              lámparas funcionaban y cuántas solicitudes de alumbrado, fugas o pipas se recibieron.
            </>
          ) : (
            <>
              Elige entre 2,478 municipios y alcaldías. Consulta las luminarias fuera de servicio o las solicitudes de
              alumbrado, reparación de fugas y agua en pipas.
            </>
          )
        }
      />
      <ServiceExplorer area={area} rows={serviceRows(region)} map={serviceMap(region)} region={region} />
      <div className="columns">
        <section className="prose">
          <h2>Cómo interpretar las cifras</h2>
          <p>
            Los gobiernos municipales y las alcaldías informaron al INEGI sobre el año 2024. La edición del censo de
            gobiernos se llama CNGMD 2025. El INEGI{" "}
            <a href={refs.governmentRelease.url}>publicó los resultados el 19 de marzo de 2026</a>.
          </p>
          <p>
            Para el porcentaje de lámparas fuera de servicio, Miracalle exige un inventario positivo. La suma de las que
            funcionaban y las que estaban fuera de servicio debe coincidir con el total declarado. En México, 2,209 de
            2,478 registros cumplen ese criterio. Las cifras del país y de cada entidad se calculan sumando primero las
            lámparas de los inventarios completos.
          </p>
          <p>
            Las otras tres capas suman solicitudes con un total informado. El tamaño de la población, las atribuciones
            del municipio y la disponibilidad del trámite influyen en esos conteos. Un trámite puede tener una respuesta
            favorable sin que podamos confirmar una reparación.
          </p>
          <p>
            La ausencia de cifras no equivale a cero. Los límites son una simplificación del{" "}
            <a href={refs.municipalFrame.url}>Marco Geoestadístico 2024</a>. Se omiten islas pequeñas o lejanas del
            dibujo y se conservan todas las claves en las cifras.
          </p>
          <ReadMore page={methods} />
        </section>
        <aside>
          <div className="panel mint">
            <h2>¿Hay una falla hoy?</h2>
            <p>Estas cifras son históricas. Para pedir atención, identifica el cruce y acude al canal oficial.</p>
            <div className="stack">
              <ReadMore page={guidePages[2]} label="Reportar una luminaria" />
              <ReadMore page={guidePages[1]} label="Reportar una fuga en CDMX" />
            </div>
          </div>
          <div className="stack">
            <a className="arrow" href={regionPath(region)}>
              Banquetas y calles en el Censo 2020
            </a>
            {region && <ReadMore page={services} label="Ver las 32 entidades" />}
            <ReadMore page={catalog} label="Descargar datos en CSV" />
          </div>
        </aside>
      </div>
      {!region && <Downloads page={services} />}
      {region && (
        <details className="references">
          <summary>Alumbrado y agua en otras entidades</summary>
          <div className="links">
            {regions
              .filter((r) => r.code !== region.code)
              .map((r) => (
                <a key={r.code} href={servicePath(r)}>
                  {r.name}
                </a>
              ))}
          </div>
        </details>
      )}
      <Sources page={page} />
    </article>
  );
}
