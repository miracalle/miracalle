import refs from "@miracalle/contracts/references.json";
import { catalog, services, environment, series, national, serviceGrid, archive, url, type PageInfo } from "./site";

const inegi = "https://www.inegi.org.mx/inegi/terminos.html";
const cc = "https://creativecommons.org/licenses/by/4.0/";
const city = "Ciudad de México, México";
const period = "2019-06-01/2022-12-31";

export const datasets = [
  {
    page: services,
    file: "alumbrado-agua-municipal-2024.csv",
    name: "Luminarias y solicitudes de alumbrado, fugas y pipas",
    description:
      "Inventario de alumbrado público y trámites de 2024 de 2,478 municipios y alcaldías. Incluye las cantidades con y sin servicio, la cobertura y el estatus de tres tipos de solicitudes.",
    method:
      "Miracalle enlazó M2S7P1 y M2S2P1 por clave municipal. Solo calculó el porcentaje con inventario completo. Los campos sin cifra quedan vacíos. Conserva la clave como texto de cinco dígitos.",
    label: "Gobiernos municipales · Año 2024",
    rows: 2478,
    source: refs.government,
    sourceLabel: "INEGI · CNGMD 2025",
    license: inegi,
    terms: "Términos de INEGI",
    place: "México",
    period: "2024",
    variables: [
      "Luminarias en funcionamiento",
      "Luminarias fuera de servicio",
      "Solicitudes de alumbrado",
      "Reparación de fugas",
      "Agua potable en pipas",
    ],
  },
  {
    page: environment,
    file: "entorno-urbano-municipios-2020.csv",
    name: "Banquetas, alumbrado y entorno urbano por municipio",
    description:
      "Ocho indicadores del Censo 2020 del INEGI para 2,469 municipios y demarcaciones del catálogo de 2020. Hay 2,468 con manzanas en el archivo y 2,467 con clasificaciones para calcular porcentajes.",
    method:
      "Miracalle agrupó las manzanas por clave municipal. Cada fila separa todas, algunas y ninguna de las vialidades, los casos sin especificar y los que no aplican. Si faltan registros el conteo de clasificaciones queda vacío. Al abrir el CSV conserva la clave municipal como texto de cinco dígitos.",
    label: "Censo · Febrero de 2020",
    rows: 19752,
    source: refs.environment,
    sourceLabel: "INEGI · Censo 2020, Entorno Urbano",
    license: inegi,
    terms: "Términos de INEGI",
    place: "México",
    period: "2020-02-03/2020-02-14",
    variables: [
      "Banquetas",
      "Alumbrado público",
      "Pasos peatonales",
      "Rampas para silla de ruedas",
      "Ciclovías",
      "Drenaje pluvial",
      "Árboles o palmeras",
      "Recubrimiento de la calle",
    ],
  },
  {
    page: series,
    file: "ensu-servicios-2025-09-a-2026-09.csv",
    name: "Servicios urbanos por trimestre",
    description:
      "Cinco trimestres de la ENSU, desde septiembre de 2025 hasta septiembre de 2026. Contiene 4,550 estimaciones locales y 50 del conjunto urbano, con intervalos al 90 % y la fecha de cada publicación.",
    method:
      "Miracalle alineó las áreas y los temas del cuadro 9.5 con sus intervalos y coeficientes de variación, unificó La Laguna y redondeó a dos decimales. El total urbano procede del INEGI. Separa el total de las filas locales y usa las estimaciones de precisión baja solo como referencia.",
    label: "Serie trimestral · 2025 a 2026",
    rows: 4600,
    source: refs.tables,
    sourceLabel: "INEGI · ENSU, cuadro 9.5",
    license: inegi,
    terms: "Términos de INEGI",
    place: "México",
    period: "2025-09/2026-09",
    variables: ["Porcentaje de adultos", "Intervalo de confianza al 90 %", "Precisión"],
  },
  {
    page: national,
    file: "ensu-servicios-2026-09.csv",
    name: "Servicios en 91 áreas urbanas",
    description:
      "910 estimaciones de la ENSU de septiembre de 2026. Cada fila contiene el porcentaje de adultos que mencionó un problema, el intervalo de confianza al 90 % y el nivel de precisión.",
    method:
      "Miracalle unió el cuadro 9.5 con los intervalos y los coeficientes de variación, redondeó los porcentajes a dos decimales y consolidó La Laguna. Usa las cifras de precisión baja solo como referencia.",
    label: "Encuesta · Septiembre de 2026",
    rows: 910,
    source: refs.tables,
    sourceLabel: "INEGI · ENSU, cuadro 9.5",
    license: inegi,
    terms: "Términos de INEGI",
    place: "México",
    period: "2026-09",
    variables: ["Porcentaje de adultos", "Intervalo de confianza al 90 %", "Precisión"],
  },
  {
    page: serviceGrid,
    file: "locatel-zonas-2019-2022.csv",
    name: "Solicitudes por zona de CDMX",
    description:
      "327,663 solicitudes históricas de Locatel en 814 zonas. Cada fila reúne al menos diez solicitudes del mismo tema, alcaldía y celda durante el periodo completo.",
    method:
      "Miracalle agrupó las coordenadas por centésimas de grado y verificó cada alcaldía con límites del INEGI. La latitud y longitud corresponden al centro de la cuadrícula. Se omiten los grupos pequeños y las ubicaciones no verificables.",
    label: "Cuadrícula · Junio de 2019 a diciembre de 2022",
    rows: 4791,
    source: refs.archive,
    sourceLabel: "ADIP CDMX · Solicitudes *0311",
    license: cc,
    terms: "CC BY 4.0",
    place: city,
    period,
    variables: ["Solicitudes por tema y zona"],
  },
  {
    page: archive,
    file: "locatel-meses-2019-2022.csv",
    name: "Solicitudes por mes en CDMX",
    description:
      "675,613 solicitudes de Locatel distribuidas en 43 meses y ocho temas. Incluye el total y, dentro de ese total, la cantidad de solicitudes sin alcaldía registrada.",
    method:
      "Miracalle sumó los registros por mes y tema. Faltan siete días de agosto de 2020 y el catálogo de temas cambió en noviembre de 2021. Los totales del archivo incluyen solicitudes que no se pueden colocar en el mapa.",
    label: "Serie mensual · Junio de 2019 a diciembre de 2022",
    rows: 344,
    source: refs.archive,
    sourceLabel: "ADIP CDMX · Solicitudes *0311",
    license: cc,
    terms: "CC BY 4.0",
    place: city,
    period,
    variables: ["Solicitudes por mes y tema", "Solicitudes sin alcaldía"],
  },
];
export type Dataset = (typeof datasets)[number];
export const download = (d: Dataset) => "/descargas/" + d.file;
const catalogId = url(catalog.path) + "#catalogo";
function record(d: Dataset) {
  const link = url(d.page.path);
  return {
    "@type": "Dataset",
    "@id": link + "#datos",
    url: link,
    name: d.name,
    description: d.description,
    inLanguage: "es-MX",
    isAccessibleForFree: true,
    license: d.license,
    creator: { "@type": "Organization", name: "Miracalle", url: url("/") },
    isBasedOn: [
      d.source.url,
      ...(d.page === services
        ? [
            refs.governmentResults.url,
            refs.lightingFile.url,
            refs.requestsFile.url,
            refs.lightingScope.url,
            refs.requestsScope.url,
          ]
        : d.page === environment
          ? [refs.urbanFile.url, refs.urbanDictionary.url, refs.urbanMethods.url, refs.townDirectory.url]
          : d.page === serviceGrid
            ? [refs.geo.url]
            : d.page === series
              ? [refs.sep25.url, refs.dec25.url, refs.mar26.url, refs.jun26.url, refs.survey.url]
              : d.page === national
                ? [refs.survey.url]
                : []),
    ],
    measurementTechnique: d.method,
    variableMeasured: d.variables,
    temporalCoverage: d.period,
    spatialCoverage: { "@type": "Place", name: d.place },
    includedInDataCatalog: { "@type": "DataCatalog", "@id": catalogId, name: catalog.title, url: url(catalog.path) },
    distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: url(download(d)) }],
  };
}
export function datasetEntity(page: PageInfo) {
  if (page === catalog)
    return {
      "@type": "DataCatalog",
      "@id": catalogId,
      url: url(catalog.path),
      name: catalog.title,
      description: catalog.description,
      dataset: datasets.map(record),
    };
  const d = datasets.find((item) => item.page === page);
  if (d) return record(d);
}
