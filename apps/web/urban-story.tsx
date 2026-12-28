import refs from "@miracalle/contracts/references.json";
import { areas, format } from "@miracalle/contracts/places.ts";
import {
  regions,
  regionPath,
  ofRegion,
  describeRegion,
  urbanCountry,
  type Region,
} from "@miracalle/contracts/urban.ts";
import { Header, ReadMore } from "./components";
import { Sources } from "./references";
import { Downloads } from "./downloads";
import { mapFor, urbanAreas } from "./urban-data";
import { UrbanExplorer } from "./urban-explorer";
import { environment, regionInfo, methods, national, catalog, chalco, serviceGrid } from "./site";
import "./urban.css";

export function UrbanStory({ region }: { region?: Region }) {
  const page = region ? regionInfo(region) : environment;
  const subject = region ?? urbanCountry;
  const local = region && areas.filter((a) => [region.name, region.official].includes(a.state));
  return (
    <article className="urban-story">
      <Header
        page={page}
        parents={region ? [environment] : []}
        tag="INEGI · Censo 2020 · Entorno urbano"
        title={region ? "Las calles " + ofRegion(region) : "Servicios por municipio"}
        lead={
          region ? (
            <>
              Consulta las vialidades de <b>{format(region.blocks)} manzanas</b> en {format(region.places)} localidades
              en febrero de 2020.
            </>
          ) : (
            <>
              Explora banquetas, rampas y seis indicadores más en <b>1,512,867 manzanas</b> de México en febrero de
              2020.
            </>
          )
        }
      />
      <UrbanExplorer region={region} rows={urbanAreas(region)} map={mapFor(region)} />
      <div className="columns">
        <section className="prose">
          <h2>Qué se contó en {subject.name}</h2>
          <p>
            El INEGI registró qué había en las vialidades que rodean cada manzana. Miracalle agrupó esos registros con
            las claves del censo. Una manzana cuenta una vez, sin importar cuántas personas viven ahí.
          </p>
          <p>
            La tabla cubre localidades con traza de manzanas de 2,500 habitantes o más, cabeceras municipales y lugares
            que antes cumplían estos criterios. El color resume las manzanas con datos en cada territorio. Las
            condiciones pueden haber cambiado desde 2020.
          </p>
          {region ? (
            <p>
              El catálogo incluye {region.units} {describeRegion(region)}. Los límites del Marco Geoestadístico de 2020
              se simplificaron para la pantalla. Se omiten islas pequeñas o alejadas en el dibujo y se conservan sus
              datos en los totales.
            </p>
          ) : (
            <p>
              El catálogo municipal de 2020 tiene 2,469 claves. La tabla de entorno urbano tiene manzanas para 2,468 y
              permite calcular porcentajes para 2,467. Usamos exclusivamente las {format(subject.blocks)} filas de la
              tabla nacional TI_MANZANA_EU.
            </p>
          )}
          {(!region || region.code === "08") && (
            <p>
              En Ocampo, Chihuahua, la tabla nacional de entorno urbano no tiene filas. El mapa lo indica como «Sin
              datos».
            </p>
          )}
          {(!region || region.code === "07") && (
            <p>
              En Honduras de la Sierra, Chiapas, el resultado quedó sin especificar en las 38 manzanas. Por eso no hay
              porcentaje.
            </p>
          )}
          <p>
            Consulta los <a href={refs.environment.url}>microdatos de Entorno Urbano</a> que el INEGI publicó el{" "}
            <time dateTime={refs.environment.published}>26 de julio de 2021</time>. Los porcentajes y las
            representaciones del mapa son cálculos de Miracalle.
          </p>
          <ReadMore page={methods} label="Cómo se calcularon los porcentajes" />
        </section>
        <aside>
          <div className="panel mint">
            <span className="eyebrow">Otra forma de mirar la calle</span>
            <h2>Qué perciben los vecinos</h2>
            <p>
              La ENSU mide la opinión de los adultos en áreas urbanas. Su cobertura y fechas difieren de las del censo.
            </p>
            <div className="stack">
              {local?.map((a) => (
                <a key={a.path} href={a.path}>
                  {a.name}
                </a>
              ))}
              <ReadMore page={national} label="Explorar las 91 áreas urbanas" />
            </div>
          </div>
          {region?.code === "09" && <ReadMore page={serviceGrid} />}
          {region?.code === "15" && <ReadMore page={chalco} />}
          {region && (
            <div className="stack">
              <ReadMore page={environment} label="Ver las 32 entidades" />
              <ReadMore page={catalog} label="Descargar datos municipales en CSV" />
            </div>
          )}
        </aside>
      </div>
      {!region && <Downloads page={environment} />}
      {region && (
        <details className="references">
          <summary>Otros mapas estatales</summary>
          <div className="links">
            {regions
              .filter((r) => r.code !== region.code)
              .map((r) => (
                <a key={r.code} href={regionPath(r)}>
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
