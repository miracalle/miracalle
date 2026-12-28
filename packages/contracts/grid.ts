import data from "./grid.json" with { type: "json" };
import { counts, format } from "./places.ts";
import { boroughs, districts, palette, shade } from "./map.ts";

export type GridCell = {
  code: string;
  name: string;
  lat: number;
  lon: number;
  x: number;
  y: number;
  counts: Record<string, number | undefined>;
};
export type GridTopic = keyof typeof data.summary;
export type Selection = { topic: GridTopic; district: string; cell?: string };
export const gridPage = "/mapa/cdmx/solicitudes";
export const grid = data as {
  cells: GridCell[];
  frames: Record<string, string>;
  width: number;
  height: number;
  summary: typeof data.summary;
};
export const gridTopics = Object.keys(counts) as GridTopic[];
export const gridStops = [10, 20, 35, 60, 100, 180];
export const gridBoroughs = [...boroughs].sort((a, b) => a.area.name.localeCompare(b.area.name, "es"));
const names = new Map(boroughs.map((row) => [row.code, row.area.name]));
export const initialGrid: Selection = { topic: "bacheo", district: "todas" };
export const cellKey = (c: GridCell) => c.code + "/" + c.lat.toFixed(2) + "/" + c.lon.toFixed(2);
export const center = (c: GridCell) => c.lat.toFixed(2) + "° N, " + Math.abs(c.lon).toFixed(2) + "° O";
export const districtName = (code: string) => names.get(code) ?? "Toda la CDMX";
export const cellLabel = (c: GridCell) => [c.name, districtName(c.code)].filter(Boolean).join(" · ");
export const gridColor = (value: number) => palette[shade(value, gridStops)];
export const gridView = (district: string) => grid.frames[district] ?? districts.view;
export function gridLink(s: Selection) {
  const cell = s.district === "todas" ? s.cell : s.cell?.split("/").slice(1).join("/");
  return gridPage + "#" + s.topic + "/" + s.district + (cell ? "/" + cell : "");
}
export function readGrid(hash: string): Selection | undefined {
  if (!hash.startsWith("#")) return;
  const [topic, district, ...parts] = hash.slice(1).split("/");
  if (!Object.hasOwn(grid.summary, topic) || !(district === "todas" || names.has(district))) return;
  const state = { topic: topic as GridTopic, district };
  if (!parts.length) return state;
  const cell = (district === "todas" ? parts : [district, ...parts]).join("/");
  const row = grid.cells.find((c) => cellKey(c) === cell && c.counts[topic]);
  if (row && (district === "todas" || district === row.code)) return { ...state, cell };
}
export function visibleGrid({ district, topic, cell }: Selection) {
  const rows = grid.cells
    .filter((c) => (district === "todas" || district === c.code) && c.counts[topic] !== undefined)
    .map((c) => ({ ...c, value: c.counts[topic]!, id: cellKey(c) }))
    .sort((a, b) => b.value - a.value);
  const index = Math.max(
    0,
    rows.findIndex((c) => c.id === cell),
  );
  const selected = rows[index] as (typeof rows)[number] | undefined;
  const total = rows.reduce((n, c) => n + c.value, 0);
  return { rows, index, selected, total, summary: grid.summary[topic] };
}
export function coverage(topic: GridTopic) {
  const m = grid.summary[topic];
  return `En toda la ciudad se muestran ${format(m.shown)} de ${format(m.total)} solicitudes de ${counts[topic].toLowerCase()}. Se excluyen ${format(m.unassigned)} sin alcaldía, ${format(m.invalid)} sin coordenadas utilizables, ${format(m.mismatch)} fuera de la alcaldía registrada y ${format(m.sparse)} en grupos de menos de diez.`;
}
