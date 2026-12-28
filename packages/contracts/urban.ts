import snapshot from "./environment.json" with { type: "json" };
import { normalize } from "./places.ts";

export const { regions, country: urbanCountry, units, covered } = snapshot;
export type Region = (typeof regions)[number];
export type UrbanArea = typeof urbanCountry;
export type DirectoryRow = { code: string; name: string; aliases: string[] };
export type UrbanMap = { view: number[]; parts: { code: string; path: string; box: number[] }[] };
export const environmentPath = "/entorno";
export const amenities = [
  { id: "banquetas", label: "Banquetas", field: "BANQUETA_C", name: "banqueta" },
  { id: "alumbrado", label: "Alumbrado público", field: "ALUMPUB_C", name: "alumbrado público" },
  { id: "pasos-peatonales", label: "Pasos peatonales", field: "PASOPEAT_C", name: "paso peatonal" },
  { id: "rampas", label: "Rampas para silla de ruedas", field: "RAMPAS_C", name: "rampa para silla de ruedas" },
  { id: "ciclovias", label: "Ciclovías", field: "CICLOVIA_C", name: "ciclovía" },
  {
    id: "drenaje",
    label: "Alcantarillas o drenaje pluvial",
    field: "DRENAJEP_C",
    name: "alcantarilla o drenaje pluvial",
  },
  { id: "arboles", label: "Árboles o palmeras", field: "ARBOLES_C", name: "árboles o palmeras" },
  { id: "recubrimiento", label: "Recubrimiento de la calle", field: "RECUCALL_C", name: "recubrimiento de la calle" },
];
export const extents = [
  { id: "todas", label: "En todas las vialidades" },
  { id: "alguna", label: "En al menos una" },
  { id: "parcial", label: "Solo en algunas" },
  { id: "ninguna", label: "En ninguna" },
];
export type UrbanView = { topic: number; extent: number; code: string };
export const baseView: UrbanView = { topic: 0, extent: 0, code: "" };
export const urbanTones = ["#d0e3f8", "#a2d5eb", "#62b9cb", "#378bc0", "#2855b9", "#142169"];
export const regionFor = (code: string) => regions.find((r) => r.code === code.slice(0, 2));
export const regionPath = (r?: Region) => (r ? environmentPath + "/" + r.slug : environmentPath);
export function urbanLink(region?: Region, view: UrbanView = baseView) {
  const { topic, extent, code } = view;
  return regionPath(region) + "#" + amenities[topic].id + "/" + extents[extent].id + (code ? "/" + code : "");
}
export function parseUrban(hash: string, areas: UrbanArea[]): UrbanView | undefined {
  if (!hash) return baseView;
  if (!hash.startsWith("#")) return;
  const parts = hash.slice(1).split("/");
  const topic = amenities.findIndex((t) => t.id === parts[0]);
  const extent = extents.findIndex((e) => e.id === parts[1]);
  if (topic < 0 || extent < 0 || parts.length > 3) return;
  if (parts.length === 3 && !areas.some((a) => a.code === parts[2])) return;
  return { topic, extent, code: parts[2] ?? "" };
}

export function measure(row: UrbanArea, topic: number, extent: number) {
  const [all, some, none, excluded, unknown] = row.counts[topic];
  const n = all + some + none;
  const count = [all, all + some, some, none][extent];
  return { all, some, none, excluded, unknown, n, count, value: n === 0 ? null : (100 * count) / n };
}
export function urbanPercent(value: number | null) {
  if (value === null) return "Sin datos";
  if (value > 0 && value < 0.01) return "<0.01 %";
  if (value < 100 && value > 99.99) return ">99.99 %";
  return Number(value.toFixed(2)) + " %";
}
export function cutoffs(topic: number, extent: number) {
  const { id } = amenities[topic];
  if (id === "ciclovias") {
    if (extent === 0) return [0.01, 0.03, 0.05, 0.1, 0.2];
    if (extent === 3) return [90, 95, 97, 98, 99];
    return [0.1, 0.5, 1, 2, 5];
  }
  const national = measure(urbanCountry, topic, extent).value!;
  if (national < 20) return [2, 5, 10, 15, 25];
  if (national > 70) return [50, 65, 75, 85, 95];
  return [10, 25, 40, 55, 70];
}
export function localBreaks(rows: UrbanArea[], topic: number, extent: number) {
  const values = rows
    .map((r) => measure(r, topic, extent).value)
    .filter((x): x is number => x !== null && x > 0)
    .sort((a, b) => a - b);
  const fixed = cutoffs(topic, extent);
  if (values.length < 6) return fixed;
  const separateZero = values.length < rows.length * 0.8;
  const bins = separateZero ? 5 : 6;
  const result = separateZero ? [0.01] : [];
  for (let i = 1; i < bins; i++) {
    const v = values[Math.floor((values.length * i) / bins)];
    const jump = v < 1 ? 0.01 : v < 10 ? 0.1 : 1;
    result.push(Number((Math.floor(v / jump) * jump).toFixed(2)));
  }
  return result.every((v, i) => v > (result[i - 1] ?? 0) && v < 100) ? result : fixed;
}
export function urbanTone(value: number | null, breaks: number[]) {
  if (value === null) return "#d2d2cc";
  const level = breaks.filter((v) => value >= v).length;
  return urbanTones[level];
}
export function regionMatches(term: string) {
  const states = regions.filter(
    (r) =>
      !term ||
      normalize(r.name + " " + r.official).includes(term) ||
      r.code === term ||
      (r.code === "09" && term === "cdmx") ||
      (r.code === "15" && term === "edomex"),
  );
  return states.map((r) => ({ id: r.code, title: r.name + " · Entidad" }));
}
export function searchTowns(items: DirectoryRow[], input: string) {
  const term = normalize(input);
  if (!term) return [];
  const matches = items.flatMap((row) => {
    const name = normalize(row.name);
    const direct = name.includes(term) || row.code.includes(term);
    const place = direct ? undefined : row.aliases.find((p) => normalize(p).includes(term));
    if (!direct && !place) return [];
    const chosen = place ? normalize(place) : name;
    const rank = chosen === term || row.code === term ? 0 : chosen.startsWith(term) ? 1 : 2;
    return [{ ...row, place, rank }];
  });
  return matches.sort(
    (a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "es-MX") || a.code.localeCompare(b.code),
  );
}
export const inRegion = (r: Region) => (r.code === "15" ? "el " : r.code === "09" ? "la " : "") + r.name;
export const ofRegion = (r: Region) => (r.code === "15" ? "del " + r.name : "de " + inRegion(r));
export const describeRegion = (r: Region) => (r.code === "09" ? "alcaldías" : "municipios");
