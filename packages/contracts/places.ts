import references from "./references.json" with { type: "json" };
import catalog from "./catalog.json" with { type: "json" };
import country from "./mexico.json" with { type: "json" };
import historic from "./town-index.json" with { type: "json" };
import changes from "./service-names.json" with { type: "json" };
import snapshot from "./environment.json" with { type: "json" };

export const { areas, topics, ensu, locatel, revision } = catalog;
export type Area = (typeof areas)[number];
export type Metric = Area["metrics"][number];
export const labels = [
  "Alumbrado",
  "Baches",
  "Tránsito",
  "Coladeras",
  "Drenaje",
  "Agua potable",
  "Hospitales",
  "Basura",
  "Parques",
  "Transporte",
];
export const visits = [
  "Recorre el camino a tu parada al anochecer en compañía. ¿Dónde termina la zona iluminada?",
  "Revisa el trayecto que usarías a diario desde la banqueta. ¿Hay daños junto a cruces o ciclovías?",
  "Calcula el tiempo de traslado a la hora en que saldrías de casa.",
  "Pregunta si el agua se acumula en los cruces después de la lluvia.",
  "Pregunta a vecinos por desbordamientos recientes y cuánto duraron.",
  "Pregunta con qué frecuencia se corta el suministro y si el edificio cuenta con almacenamiento.",
  "Ubica tu centro de atención y comprueba el tiempo de traslado en transporte público.",
  "Confirma los días de recolección y observa si hay residuos fuera del horario.",
  "Comprueba si hay sombra, accesos sin escalones y juegos en buen estado.",
  "Verifica la frecuencia de paso y el horario del último servicio en tu ruta.",
];
export const counts: Record<string, string> = {
  alumbrado: "Alumbrado",
  bacheo: "Bacheo",
  falta_agua: "Falta de agua",
  fuga_agua: "Fugas de agua",
  coladeras: "Coladeras",
  desazolve: "Desazolve",
  recoleccion: "Basura",
  via_publica: "Vía pública",
};
export const byId = new Map(areas.map((a) => [a.id, a]));
export type ReportArea = Pick<Area, "id" | "name" | "state" | "district" | "label" | "path">;
export const reportPlaces: ReportArea[] = [
  ...areas,
  {
    id: "chalco",
    path: "/mx/estado-de-mexico/chalco/alumbrado",
    name: "Chalco",
    district: null,
    state: "Estado de México",
    label: "Chalco, Estado de México",
  },
];
const names = new Map(historic.map((row) => [row.code, row.name]));
for (const [code, name] of Object.entries(changes)) names.set(code, name);
const areaIds = new Map(country.points.map((p) => [p.code.slice(0, 5), p.id]));
areaIds.set("15025", "chalco");
export const serviceDirectory = Array.from(names, ([code, name]) => ({
  code,
  name,
  aliases: [],
  area: areaIds.get(code) ?? "mx-" + code,
}));
const reportIndex = new Map(reportPlaces.map((place) => [place.id, place]));
for (const { code, name, area } of serviceDirectory) {
  if (reportIndex.has(area)) continue;
  const region = snapshot.regions.find((r) => r.code === code.slice(0, 2))!;
  reportIndex.set(area, {
    id: area,
    name,
    state: region.name,
    district: null,
    label: name + ", " + region.name,
    path: "/servicios/" + region.slug + "#luminarias/" + code,
  });
}
export const placeFor = (id: string) => reportIndex.get(id);
export const featured = ["toluca", "monterrey", "guadalajara"].map((id) => byId.get(id)!);
export const percent = (n: number) => n.toFixed(1) + " %";
export const interval = (m: Metric) => `${m.low.toFixed(1)} a ${percent(m.high)}`;
export const format = (count: number) => count.toLocaleString("es-MX");
export const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export const areaLabel = (a: Area) => a.name + " · " + (a.district ? "CDMX" : a.state);
export const searchable = (a: Area) =>
  normalize(areaLabel(a) + " " + a.label + (a.district ? " Ciudad de México" : ""));
export function findAreas(term: string) {
  const query = normalize(term);
  return areas
    .filter((a) => searchable(a).includes(query))
    .sort(
      (a, b) =>
        Number(normalize(b.name).startsWith(query)) - Number(normalize(a.name).startsWith(query)) ||
        a.name.localeCompare(b.name, "es"),
    );
}
export function orderedMetrics(area: Area) {
  return area.metrics
    .map((metric, index) => ({ ...metric, index }))
    .sort((a, b) => Number(a.precision === "baja") - Number(b.precision === "baja") || b.value - a.value);
}
export const sourceNote =
  "Fuente: INEGI, ENSU, septiembre de 2026, cuadro 9.5. Miracalle combinó y redondeó las estimaciones y los intervalos de confianza al 90 %.";
export const surveyNote =
  "Porcentaje de adultos que percibieron cada problema en su área urbana. Una misma persona pudo señalar varios. La encuesta no mide el estado de una calle.";
export const archiveNote =
  "Archivo de Locatel, junio de 2019 a diciembre de 2022. Solo se muestran grupos de al menos 10 solicitudes por año, tema y colonia. Los espacios sin dato no equivalen a cero. Los conteos no indican fallas únicas ni reparaciones.";
export const notice = "Miracalle es independiente y no representa a ninguna entidad de gobierno.";
export const email = "soporte@miracalle.mx";
export const channels = {
  cdmx: {
    name: "Ciudad de México",
    title: "Locatel · SUAC",
    url: references.suac.url,
    text: "Inicia un reporte en el SUAC o llama al *0311. Guarda el folio para consultar la respuesta.",
  },
  toluca: {
    name: "Toluca",
    title: "Toluca en tus Manos",
    url: references.toluca.url,
    text: "Elige el servicio en la aplicación municipal Toluca en tus Manos. El ayuntamiento admite reportes de baches, luminarias y recolección.",
  },
  monterrey: {
    name: "Monterrey",
    title: "Atención ciudadana · 072",
    url: references.monterrey.url,
    text: "Para un bache en el municipio de Monterrey, llama al 072. Indica la calle, el cruce y el sentido de circulación.",
  },
  guadalajara: {
    name: "Guadalajara",
    title: "Reporta Guadalajara",
    url: references.guadalajara.url,
    text: "Elige Crear reporte en el portal municipal. Después puedes buscar la solicitud por folio.",
  },
};
export const water = {
  name: "Ciudad de México",
  title: "Línea H2O · *426",
  url: references.water.url,
  text: "Para fugas o problemas de suministro en CDMX, llama al *426. Indica el cruce y si el agua sale de la calle o de una toma.",
};
export function channel(area: ReportArea, topic?: string) {
  if (area.district) return topic === "agua" ? water : channels.cdmx;
  if (area.id.startsWith("mx-")) return;
  return Object.values(channels).find(
    (c) => c.name === area.name && (area.id !== "monterrey" || !topic || topic === "bache"),
  );
}
