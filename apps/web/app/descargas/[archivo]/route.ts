import { notFound } from "next/navigation";
import { areas, topics, counts } from "@miracalle/contracts/places.ts";
import { grid, districtName } from "@miracalle/contracts/grid.ts";
import history from "@miracalle/contracts/history.json";
import refs from "@miracalle/contracts/references.json";
import { periods, asymmetric, estimate, issue } from "@miracalle/contracts/surveys.ts";
import municipalities from "@miracalle/contracts/towns.json";
import { regions, amenities, measure, type UrbanArea } from "@miracalle/contracts/urban.ts";
import { serviceGroups } from "@miracalle/contracts/service-data.ts";
import { municipalSummary } from "@miracalle/contracts/services.ts";
import { services, environment, national, series, archive, serviceGrid, url } from "@/site";
import { datasets, type Dataset } from "@/datasets";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => datasets.map(({ file }) => ({ archivo: file }));

type Cell = number | string;
function records(d: Dataset): Cell[][] {
  if (d.page === services) {
    const status = [
      "ofrecio",
      "total",
      "favorable",
      "rechazada",
      "pendiente",
      "otro",
      "sin_identificar",
      "sin_especificar",
    ];
    return [
      [
        "anio",
        "entidad",
        "cvegeo",
        "municipio_o_demarcacion",
        "presto_alumbrado",
        "luminarias",
        "en_funcionamiento",
        "fuera_de_servicio",
        "estado_sin_identificar",
        "estado_sin_especificar",
        "porcentaje_fuera_de_servicio",
        ...["alumbrado_25", "fugas_5", "pipas_4"].flatMap((category) => status.map((name) => category + "_" + name)),
        "inventario_m2s7p1",
        "solicitudes_m2s2p1",
        "resultados_inegi",
        "publicacion_resultados",
      ],
      ...regions.flatMap((state) =>
        serviceGroups[state.code].map((town) => {
          const value = municipalSummary(town).values[0];
          return [
            2024,
            state.official,
            town.code,
            town.name,
            town.lights.status,
            ...town.lights.counts.map((n) => n ?? ""),
            value === null ? "" : Number(value.toFixed(6)),
            ...town.requests.flatMap((r) => [r.status, ...r.counts.map((n) => n ?? "")]),
            refs.lightingFile.url,
            refs.requestsFile.url,
            refs.governmentResults.url,
            refs.governmentResults.published,
          ];
        }),
      ),
    ];
  }
  if (d.page === environment) {
    const towns: Record<string, UrbanArea[]> = municipalities;
    return [
      [
        "desde",
        "hasta",
        "entidad",
        "cvegeo",
        "municipio_o_demarcacion",
        "localidades",
        "manzanas",
        "tema",
        "variable_inegi",
        "todas",
        "solo_algunas",
        "ninguna",
        "no_aplica",
        "no_especificado",
        "clasificadas",
        "porcentaje_todas",
        "publicacion_original",
      ],
      ...regions.flatMap((state) =>
        towns[state.code].flatMap((town) =>
          amenities.map((item, i) => {
            const m = measure(town, i, 0);
            return [
              "2020-02-03",
              "2020-02-14",
              state.official,
              town.code,
              town.name,
              town.places,
              town.blocks,
              item.label,
              item.field,
              ...(town.blocks ? [...town.counts[i], m.n] : ["", "", "", "", "", ""]),
              m.value === null ? "" : Number(m.value.toFixed(6)),
              refs.environment.published,
            ];
          }),
        ),
      ),
    ];
  }
  if (d.page === series)
    return [
      [
        "mes",
        "nivel",
        "entidad",
        "area_urbana",
        "problema",
        "porcentaje",
        "ic90_inf",
        "ic90_sup",
        "precision",
        "intervalo_asimetrico",
        "resultados_inegi",
        "publicacion_resultados",
      ],
      ...periods.flatMap((period) =>
        [undefined, ...areas].flatMap((area) =>
          topics.map((topic, i) => {
            const m = estimate(area, i, period);
            return [
              period,
              area ? "Área urbana" : "Conjunto urbano",
              area?.state ?? "",
              area?.label ?? "",
              topic,
              m.value,
              m.low,
              m.high,
              m.precision,
              asymmetric(area, i, period) ? "Sí" : "No",
              issue(period).url,
              issue(period).published,
            ];
          }),
        ),
      ),
    ];
  if (d.page === national)
    return [
      [
        "mes",
        "entidad",
        "area_urbana",
        "problema",
        "porcentaje",
        "ic90_inf",
        "ic90_sup",
        "precision",
        "resultados_inegi",
        "publicacion_resultados",
      ],
      ...areas.flatMap((a) =>
        a.metrics.map((m, i) => [
          "2026-09",
          a.state,
          a.label,
          topics[i],
          m.value,
          m.low,
          m.high,
          m.precision,
          refs.survey.url,
          refs.survey.published,
        ]),
      ),
    ];
  if (d.page === archive)
    return [
      ["mes", "tema", "solicitudes", "sin_alcaldia", "creacion_ficha_original"],
      ...history.months.map((m) => [m.month, counts[m.topic], m.count, m.missing, refs.archive.created]),
    ];
  if (d.page === serviceGrid)
    return [
      [
        "desde",
        "hasta",
        "alcaldia",
        "lat_centro",
        "lon_centro",
        "tema",
        "solicitudes",
        "creacion_ficha_original",
        "limites_inegi",
      ],
      ...grid.cells.flatMap((c) =>
        Object.entries(c.counts).map(([topic, value]) => {
          if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 10)
            throw Error("Grupo insuficiente");
          return [
            "2019-06-01",
            "2022-12-31",
            districtName(c.code),
            c.lat,
            c.lon,
            counts[topic],
            value,
            refs.archive.created,
            refs.geo.url,
          ];
        }),
      ),
    ];
  throw Error("Archivo desconocido");
}
function field(value: Cell) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string" || /^\s*[=+@\-＝＋＠－]|[\x00-\x1f]/u.test(value)) throw Error("Dato no apto para CSV");
  return '"' + value.replaceAll('"', '""') + '"';
}
export async function GET(_: Request, ctx: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await ctx.params;
  const d = datasets.find((r) => r.file === archivo);
  if (!d) notFound();
  const [header, ...rows] = records(d);
  if (rows.length !== d.rows || rows.some((r) => r.length !== header.length))
    throw Error("Cambió el conjunto de datos");
  const source = [d.sourceLabel, d.source.url, d.license, url(d.page.path)];
  const result = [
    [...header, "fuente", "url_original", "licencia", "elaboracion_miracalle"],
    ...rows.map((r) => r.concat(source)),
  ]
    .map((r) => r.map(field).join(","))
    .join("\r\n");
  return new Response("\uFEFF" + result + "\r\n", { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
