import sources from "@miracalle/contracts/references.json";
import {
  heat,
  app,
  series,
  environment,
  services,
  compareTowns,
  national,
  serviceGrid,
  catalog,
  chalco,
  suac,
  type PageInfo,
} from "./site";

export type Publication = {
  page: PageInfo;
  published: string;
  updated?: string;
  title: string;
  summary: string;
  sources: (keyof typeof sources)[];
};

export const publications: Publication[] = [
  {
    page: heat,
    published: "2026-12-15T03:16:00Z",
    title: "Mapa de calor y solicitudes por colonia",
    summary:
      "Recorre las calles y abre los registros de 2022 en CDMX y de alumbrado en Chalco de 2025–2026. Puedes marcar un cruce, agregar una foto y guardar un borrador privado en este navegador.",
    sources: ["archive", "chalcoLights", "geo", "osm"],
  },
  {
    page: services,
    published: "2026-12-14T22:47:43Z",
    title: "Alumbrado, fugas y pipas en 2,478 municipios y alcaldías",
    summary:
      "Explora los inventarios de luminarias y 4,186,627 solicitudes de tres servicios en 2024. El mapa distingue los ceros de los datos faltantes y explica qué inventarios permiten calcular un porcentaje.",
    sources: ["government", "governmentResults", "lightingTable", "requestsTable", "municipalFrame"],
  },
  {
    page: compareTowns,
    published: "2026-12-14T22:17:40Z",
    title: "Compara las calles de dos municipios o alcaldías",
    summary:
      "Elige dos lugares por nombre, localidad o clave y compara ocho indicadores del Censo 2020. Cada porcentaje incluye el número de manzanas que lo sustentan y un enlace al mapa correspondiente.",
    sources: ["environment", "urbanMethods", "townDirectory"],
  },
  {
    page: environment,
    published: "2026-12-14T22:07:12Z",
    title: "Banquetas, rampas y otros seis indicadores por municipio",
    summary:
      "El mapa del Censo 2020 muestra 1,512,867 manzanas de 4,908 localidades. Busca una localidad o una clave municipal y revisa el número de manzanas clasificadas, las exclusiones y los porcentajes de cada indicador.",
    sources: ["environment", "urbanMethods", "censusBounds", "townDirectory"],
  },
  {
    page: series,
    published: "2026-12-14T19:55:29Z",
    title: "Cinco trimestres para comparar los servicios de tu ciudad",
    summary:
      "Recorre las mediciones de septiembre de 2025 a septiembre de 2026 en los mapas y las 91 fichas. La gráfica incluye los intervalos de confianza y el archivo reúne 4,600 estimaciones del INEGI.",
    sources: ["survey", "jun26", "mar26", "dec25", "sep25", "tables"],
  },
  {
    page: app,
    published: "2026-12-14T19:41:55Z",
    updated: "2026-12-16T19:45:00Z",
    title: "Miracalle para iPhone y Android",
    summary:
      "Descarga la app gratis en México desde el App Store o Google Play. También puedes usar Miracalle en el navegador y guardar una copia de los mapas para consultarlos sin conexión.",
    sources: ["safari", "chrome", "environment", "government"],
  },
  {
    page: catalog,
    published: "2026-12-14T19:27:53Z",
    updated: "2026-12-14T22:47:43Z",
    title: "Archivos abiertos para tus propios análisis",
    summary:
      "Descarga seis archivos con cifras municipales de 2020 y 2024, estimaciones de la ENSU y solicitudes históricas de CDMX. Cada fila conserva el periodo, la institución que publicó los datos y el enlace a su fuente.",
    sources: ["tables", "archive", "geo", "environment", "government"],
  },
  {
    page: serviceGrid,
    published: "2026-12-14T19:09:34Z",
    title: "Las solicitudes de Locatel en 814 zonas de CDMX",
    summary:
      "El mapa reúne 327,663 solicitudes de ocho servicios entre junio de 2019 y diciembre de 2022. Para proteger la privacidad, cada grupo visible contiene al menos diez registros del mismo tema.",
    sources: ["archive", "geo"],
  },
  {
    page: suac,
    published: "2026-12-14T18:38:34Z",
    title: "Cómo consultar un folio del SUAC en CDMX",
    summary:
      "Encuentra el portal de atención ciudadana de la capital y revisa qué conviene guardar después de solicitar una reparación.",
    sources: ["suac", "cdmx"],
  },
  {
    page: chalco,
    published: "2026-12-14T16:49:56Z",
    title: "Alumbrado en Chalco, zona por zona",
    summary:
      "Explora 1,001 solicitudes de reparación de luminarias en 40 zonas del municipio. La página explica por qué quedaron fuera del mapa otros 203 registros del periodo 2025–2026.",
    sources: ["chalcoLights", "geo"],
  },
  {
    page: national,
    published: "2026-12-14T16:46:05Z",
    updated: "2026-12-14T19:55:29Z",
    title: "Un mapa para recorrer 91 áreas urbanas de México",
    summary:
      "Elige un servicio y una ciudad para consultar la percepción de sus habitantes. La ubicación de cada punto es una referencia del área que estudia la encuesta.",
    sources: ["survey", "geo"],
  },
];
export const visiblePublications = publications
  .filter((item) => !item.page.noindex)
  .sort(
    (a, b) =>
      (b.updated ?? b.published).localeCompare(a.updated ?? a.published) || b.published.localeCompare(a.published),
  );

export function credit(key: keyof typeof sources) {
  const source = sources[key];
  const stamp =
    "published" in source
      ? "Publicado el " + source.published
      : "updated" in source
        ? "Actualizado el " + source.updated
        : "created" in source
          ? "Ficha del " + source.created
          : "";
  return { url: source.url, text: [source.publisher, source.title, stamp].filter(Boolean).join(" · ") };
}
