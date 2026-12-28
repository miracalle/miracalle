import { format } from "@miracalle/contracts/places.ts";
import refs from "@miracalle/contracts/references.json";
import {
  catalog,
  services,
  environment,
  series,
  serviceGrid,
  national,
  methods,
  repository,
  correctionForm,
  type PageInfo,
} from "./site";
import { datasets, download, type Dataset } from "./datasets";
import { Header, ReadMore } from "./components";
import Icon from "./icon";

function FileCard({ data: d, full = false }: { data: Dataset; full?: boolean }) {
  return (
    <section className="panel data-file">
      <div>
        <div className="eyebrow">{d.label}</div>
        <h2>{d.name}</h2>
        <p>{d.description}</p>
        <p className="note">{d.method}</p>
        <p className="note">
          Fuente · <a href={d.source.url}>{d.sourceLabel}</a> · <a href={d.license}>{d.terms}</a>
          {d.page === serviceGrid && (
            <>
              {" "}
              · <a href={refs.geo.url}>Límites del INEGI</a>
            </>
          )}
        </p>
      </div>
      <div className="data-actions">
        <a className="btn" href={download(d)} download={d.file} aria-label={"Descargar CSV de " + d.name}>
          <Icon name="download" size={18} />
          Descargar CSV
        </a>
        <span className="note">{format(d.rows)} filas · UTF-8</span>
        <ReadMore
          page={full ? d.page : catalog}
          label={
            full
              ? d.page === services
                ? "Ver alumbrado y agua"
                : d.page === environment
                  ? "Ver mapa por municipio"
                  : d.page === series
                    ? "Ver serie trimestral"
                    : d.page === national
                      ? "Ver mapa nacional"
                      : d.page === serviceGrid
                        ? "Ver mapa de CDMX"
                        : "Ver serie mensual"
              : "Todos los datos"
          }
        />
      </div>
    </section>
  );
}
export function Downloads({ page }: { page: PageInfo }) {
  const data = datasets.find((d) => d.page === page);
  return data ? <FileCard data={data} /> : null;
}
export function DataLibrary() {
  return (
    <>
      <Header
        page={catalog}
        tag="Descargas · CSV"
        lead="Lleva los datos del mapa a tu hoja de cálculo. Cada archivo incluye la fuente original, el periodo de observación y las condiciones de uso de los datos."
      />
      <div className="data-files">
        {datasets.map((d) => (
          <FileCard key={d.file} data={d} full />
        ))}
      </div>
      <div className="columns">
        <section className="prose">
          <h2>Cómo citar estos archivos</h2>
          <p>
            Conserva el crédito a la institución original y el enlace a su publicación. Indica el periodo y menciona que
            Miracalle seleccionó y agrupó los datos. Si modificas un archivo, describe también tus cambios.
          </p>
          <p>
            Para las luminarias y los trámites de 2024, cita al{" "}
            <a href={refs.government.url}>INEGI, CNGMD 2025, tablas M2S7P1 y M2S2P1</a>. Los resultados se publicaron el
            19 de marzo de 2026. Miracalle vinculó las tablas y calculó los porcentajes sobre inventarios completos.
          </p>
          <p>
            Para el Censo 2020, cita al <a href={refs.environment.url}>INEGI, Entorno Urbano, tabla TI_MANZANA_EU</a>,
            publicada el 26 de julio de 2021, con agregación municipal de Miracalle.
          </p>
          <p>Para la encuesta puedes usar esta referencia.</p>
          <blockquote>
            INEGI. Encuesta Nacional de Seguridad Pública Urbana, septiembre de 2026, cuadro 9.5. Selección y cálculo de
            Miracalle. <a href={refs.survey.url}>Resultados originales del 23 de octubre de 2026</a>.
          </blockquote>
          <p>
            Para los conteos de CDMX, cita a la{" "}
            <a href={refs.archive.url}>Agencia Digital de Innovación Pública, Solicitudes *0311</a>, de junio de 2019 a
            diciembre de 2022, con agrupación de Miracalle y{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">licencia CC BY 4.0</a>.
          </p>
        </section>
        <aside>
          <section className="panel mint">
            <h2>Antes de comparar</h2>
            <p>
              El censo describe manzanas. La encuesta mide percepción y las solicitudes cuentan trámites. Una fila
              ausente en el mapa puede tener datos insuficientes. No la sustituyas por un cero.
            </p>
            <ReadMore page={methods} />
            <h2>Revisa los cálculos</h2>
            <p>
              Consulta el <a href={repository + "/tree/main/apps/ingest"}>código de preparación de datos</a> y el{" "}
              <a href={repository + "/blob/main/packages/contracts/references.json"}>catálogo de fuentes originales</a>.
            </p>
            <p>
              Si encuentras una diferencia, puedes <a href={correctionForm}>pedir una revisión en GitHub</a>. La
              solicitud es pública. Omite datos personales y folios.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
