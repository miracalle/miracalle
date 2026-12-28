import {
  areas,
  labels,
  topics,
  channel,
  orderedMetrics,
  percent,
  interval,
  visits,
  surveyNote,
  sourceNote,
  ensu,
  format,
  counts,
  type Area,
} from "@miracalle/contracts/places.ts";
import { nationalLink, districtLink } from "@miracalle/contracts/map-links.ts";
import { serviceLink } from "@miracalle/contracts/services.ts";
import { baseView, measure, regionFor, urbanLink, urbanPercent } from "@miracalle/contracts/urban.ts";
import atlas from "@miracalle/contracts/mexico.json";
import { urbanAreas } from "./urban-data";
import { surveyRelease } from "@miracalle/contracts/map.ts";
import history from "@miracalle/contracts/history.json";
import { archive, serviceGrid, suac, mx, cities, cityInfo, compare, guides, toluca, rain, methods } from "./site";
import { Header, ReadMore, Official } from "./components";
import { SurveyTimeline, TrendLink } from "./periods";
import { Search } from "./search";
import Icon from "./icon";

export function Directory() {
  const states = [...new Set(areas.map((a) => a.state))].sort((a, b) => a.localeCompare(b, "es"));
  return (
    <>
      <Header page={mx} tag="Directorio de México" items={cities} />
      <Search />
      <div className="links">
        <a href="/servicios">Alumbrado y agua en 2024</a>
        <a href="/entorno">Mapa por municipio del Censo 2020</a>
        <a href="/mapa/mexico">Mapa nacional</a>
        <a href="/mapa">Mapa de CDMX</a>
        <a href="/mx/estado-de-mexico/chalco/alumbrado">Alumbrado en Chalco</a>
      </div>
      <div className="directory">
        {states.map((state) => (
          <section key={state}>
            <h2>{state}</h2>
            {areas
              .filter((a) => a.state === state)
              .sort((a, b) => a.name.localeCompare(b.name, "es"))
              .map((a) => (
                <a key={a.path} href={a.path}>
                  {a.name}
                  <Icon name="next" size={16} />
                </a>
              ))}
          </section>
        ))}
      </div>
      <ReadMore page={compare} />
    </>
  );
}
function UrbanReference({ area }: { area: Area }) {
  const code = atlas.points.find((point) => point.id === area.id)!.code.slice(0, 5);
  const region = regionFor(code)!;
  const town = urbanAreas(region).find((row) => row.code === code)!;
  const { value, n } = measure(town, 0, 0);
  return (
    <section className="panel mint">
      <span className="eyebrow">Censo 2020 · {area.district ? "Alcaldía" : "Municipio"} de referencia</span>
      <h2>Banquetas en {town.name}</h2>
      <p>
        En febrero de 2020, el <b>{urbanPercent(value)}</b> de las {format(n)} manzanas con datos tenía banqueta en
        todas sus vialidades. La delimitación del censo puede diferir del área de la encuesta.
      </p>
      <div className="stack">
        <a className="arrow" href={urbanLink(region, { ...baseView, code })}>
          Ver ocho indicadores de {town.name} <Icon name="arrow" size={17} />
        </a>
        <a className="arrow" href={serviceLink(region, { topic: 0, code })}>
          Alumbrado y agua en 2024 <Icon name="arrow" size={17} />
        </a>
      </div>
    </section>
  );
}
export function Profile({ area }: { area: Area }) {
  const metrics = orderedMetrics(area);
  const [top, next] = metrics;
  const contact = channel(area);
  const adjacent = areas.filter((a) => a.state === area.state && a !== area);
  const borough = history.boroughs.filter((b) => b.district === area.district).sort((a, b) => b.count - a.count);
  return (
    <>
      <Header
        page={cityInfo(area)}
        parents={[mx]}
        title={`Servicios públicos en ${area.name}`}
        tag={area.state + " · Septiembre de 2026"}
        lead={
          <>
            El {percent(top.value)} de los adultos del área urbana de {area.label} mencionó{" "}
            <b>{topics[top.index].toLowerCase()}</b>. El {percent(next.value)} señaló {topics[next.index].toLowerCase()}
            .
          </>
        }
      />
      <div className="columns">
        <section>
          <h2>Lo que perciben los vecinos</h2>
          <p>{surveyNote} Abre un tema para ver los cinco trimestres desde septiembre de 2025.</p>
          <div className="metrics">
            {metrics.map((m) => (
              <details key={m.index}>
                <summary>
                  <span className="split">
                    <strong>{topics[m.index]}</strong>
                    <b>{percent(m.value)}</b>
                  </span>
                  <span className="bar">
                    <span style={{ width: m.value + "%" }} />
                  </span>
                  <span className="split note">
                    Intervalo al 90 % de {interval(m)} · Precisión {m.precision}
                    <Icon name="plus" size={17} />
                  </span>
                </summary>
                <SurveyTimeline area={area} topic={m.index} />
                <TrendLink area={area} topic={m.index} />
                <p>
                  {m.precision === "baja"
                    ? "La estimación es imprecisa. Queda fuera de la comparación entre áreas. "
                    : ""}
                  {visits[m.index]}
                </p>
              </details>
            ))}
          </div>
          <p className="note">
            {sourceNote} <a href={ensu}>Consultar los tabulados</a> y el{" "}
            <a href={surveyRelease}>informe publicado el 23 de octubre de 2026</a>.{" "}
            <a href={methods.path}>Cómo leer estas cifras</a>.
          </p>
        </section>
        <aside>
          <UrbanReference area={area} />
          <div className="panel lilac">
            <span className="eyebrow">Antes de elegir una zona</span>
            <h2>En tu próxima visita</h2>
            <p>{visits[top.index]}</p>
            <p>{visits[next.index]}</p>
            <ReadMore page={compare} label="Comparar zonas" />
          </div>
          {contact ? (
            <Official contact={contact} />
          ) : (
            <div className="panel">
              <h3>¿Necesitas reportar?</h3>
              <p>Identifica el municipio que atiende la vialidad y prepara la ubicación sin exponer datos privados.</p>
              <ReadMore page={guides} label="Consultar las guías" />
            </div>
          )}
          {area.district && <ReadMore page={suac} label="Cómo consultar tu folio SUAC" />}
          {area.id === "toluca" && (
            <div className="panel peach">
              <h3>Obras en tu calle</h3>
              <ReadMore page={toluca} />
            </div>
          )}
          {area.id === "monterrey" && (
            <div className="panel mint">
              <h3>Archivo de 2019</h3>
              <ReadMore page={rain} />
            </div>
          )}
          {area.id === "la-laguna" && (
            <p>La Laguna abarca zonas de dos estados. Contamos la estimación una sola vez.</p>
          )}
          {area.id === "los-cabos" && <p>Esta área de estudio incluye San José del Cabo y Cabo San Lucas.</p>}
          {area.id === "zacatecas" && <p>La encuesta incluye Guadalupe en el área de Zacatecas.</p>}
        </aside>
      </div>
      {!!borough.length && (
        <section className="block">
          <h2>Archivo de Locatel en {area.name}</h2>
          <p>
            De junio de 2019 a diciembre de 2022, {format(borough.reduce((n, r) => n + r.count, 0))} solicitudes de
            estos ocho temas tenían asignada la alcaldía {area.name}. Se desconoce la alcaldía del 45.76 % de las
            solicitudes de la serie de CDMX.
          </p>
          <div className="facts">
            {borough.map((r) => (
              <div key={r.topic}>
                <b>{format(r.count)}</b>
                <span>{counts[r.topic]}</span>
              </div>
            ))}
          </div>
          <p>
            Un mismo problema puede generar varias solicitudes. No hay evidencia aquí de una reparación ni de su estado
            actual.
          </p>
          <div className="links">
            <ReadMore page={archive} />
            <a className="arrow" href={serviceGrid.path + "#bacheo/" + area.district}>
              Ver cuadrícula de {area.name}
            </a>
          </div>
        </section>
      )}
      {!!adjacent.length && (
        <section className="block">
          <h2>Otras zonas de {area.state}</h2>
          <div className="links">
            {adjacent.map((a) => (
              <a key={a.id} href={a.path}>
                {a.name}
              </a>
            ))}
          </div>
        </section>
      )}
      <div className="stack">
        <a
          className="arrow"
          href={
            area.district
              ? districtLink({ code: area.district, archive: false, topic: top.index })
              : nationalLink({ id: area.id, zoom: 1, topic: top.index })
          }
        >
          Ver {area.name} en el mapa
        </a>
        <ReadMore page={mx} label="Explorar las 91 áreas urbanas" />
      </div>
    </>
  );
}
