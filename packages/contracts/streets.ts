import type { Regional } from "./regional.ts";
import { areas, normalize, placeFor } from "./places.ts";
import type { IconName } from "./icons.ts";
import refs from "./references.json" with { type: "json" };

export type Point = { x: number; y: number };
export type Camera = Point & {
  scale: number;
  regional?: Regional;
  indicator?: number;
  origin?: Point;
  estimated?: boolean;
};
export type Frame = { width: number; height: number };
export type Box = [number, number, number, number];
export type Tile = [Box, number, number, string, string, string];
type LineLabel = [number, number, number, number, number, number];
type GeoLabel = [string, number, number];
export type Roads = { tiles: Tile[]; names: string[]; labels: LineLabel[]; towns: [string, number, number, string][] };
export type Landscape = { parks: string[]; water: string[]; labels: GeoLabel[] };
export type Atlas = { zones: Zone[]; frames: Record<Filter, Box>; limits: Record<string, number[][][]> };
export type Base = { roads: Roads; land: Landscape };
export type Zone = Point & { code: string; name: string; records: Partial<Record<Kind, RecordData[]>> };
export type RecordData = [opened: number, closed: number, status: number];
export type ReportEntry = { zone: Zone; kind: Kind; data: RecordData; id: string; count: number; index: number };
export type Kind = keyof typeof services;
export type Filter = Kind | "all";
export type Mode = "heat" | "pins";
export type Match = Camera & { name: string; detail: string; street?: string };
export type MapLabel = Point & { title: string; angle: number; size: number; type: "place" | "street" | "main" };
export type Cluster = Point & { zones: Zone[]; count: number };
export const services = {
  bacheo: "Bacheo",
  alumbrado: "Alumbrado",
  fuga_agua: "Fuga de agua",
  falta_agua: "Falta de agua",
  coladeras: "Coladera",
  desazolve: "Desazolve",
  recoleccion: "Recolección de basura",
  via_publica: "Mantenimiento de vía pública",
};
export const serviceIcons: Record<Kind, IconName> = {
  alumbrado: "light",
  bacheo: "report",
  falta_agua: "water",
  fuga_agua: "water",
  desazolve: "drain",
  coladeras: "drain",
  recoleccion: "trash",
  via_publica: "road",
};
export const filters = { all: "Todos", ...services };
export const topics = Object.keys(services) as Kind[];
export const states = [
  "Cerrado",
  "Atendido",
  "Turnado",
  "Recibido",
  "Cancelado",
  "Finalizado",
  "Nuevo",
  "En proceso",
  "Esperando respuesta",
  "Sin estado",
];
export const center: Camera = { x: 8850, y: 6445, scale: 0.82 };
export const cities = [
  { ...center, name: "Ciudad de México", detail: "Locatel · 2022" },
  { x: 11600, y: 8200, scale: 0.8, name: "Chalco", detail: "Alumbrado · 2025–2026" },
  { x: 3610, y: 7910, scale: 0.83, name: "Toluca", detail: "Estado de México" },
];
export const localitySource = (municipality: "025" | "106") =>
  "https://gaia.inegi.org.mx/wscatgeo/v2/localidades/15/" + municipality + "/U";
export const streetSource = "https://www.inegi.org.mx/servicios/catalogounico.html";
export const osmSource = "https://www.openstreetmap.org/copyright";
export const osmDataset =
  "https://github.com/miracalle/miracalle/blob/main/packages/contracts/cartography/openstreetmap.json";
export const colors = {
  ground: "#e4e9ee",
  parks: "#b7deca",
  water: "#92cced",
  edge: "#cbd3dc",
  street: "#ffffff",
  main: "#fff",
  label: "#263750",
  sub: "#4b6079",
};
export const mapPalette = ["#1480fe", "#00b8ed", "#0fd9b4", "#d4e43e", "#ffd226", "#ff691c", "#f83036", "#c8114c"];
const coverage = new Map(areas.filter((a) => a.district).map((a) => [a.district!, a]));
export function district(code: string) {
  return code === "15025" ? "Chalco" : code === "15106" ? "Toluca" : (coverage.get(code)?.name ?? "");
}
export const reportAreaId = (code: string) =>
  code === "15025" ? "chalco" : code === "15106" ? "toluca" : coverage.get(code)?.id;
export const isChalco = (zone: Zone) => zone.code === "15025";
export const attribution = (zone: Zone) => (isChalco(zone) ? refs.chalcoLights : refs.archive);
export function period(point: Point & { code?: string }) {
  if (point.code === "15025" || (!point.code && point.x > 10810 && point.y > 7550)) return "Chalco · 2025–26";
  return point.x < 5650 ? "Toluca" : "Locatel · 2022";
}
export function periodFor(zones: Zone[], fallback: Point) {
  if (zones.some(isChalco) && zones.some((z) => !isChalco(z))) return "CDMX y Chalco";
  return period(zones[0] ?? fallback);
}
export const labelFor = (zone: Zone) => zone.name + " · " + district(zone.code);
const baseDate = Date.UTC(2022, 0, 1);
const monthNames = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function requestDate(day: number, short = false) {
  if (!day) return "2025–2026";
  const date = new Date(baseDate + (day - 1) * 86400000);
  return date.getUTCDate() + " " + monthNames[date.getUTCMonth()] + (short ? "" : " " + date.getUTCFullYear());
}
export function recordCount(zone: Zone, filter: Filter) {
  if (filter !== "all") return zone.records[filter]?.length ?? 0;
  return Object.values(zone.records).reduce((n, r) => n + r.length, 0);
}
function nextDistinct(records: RecordData[], index: number) {
  const [day, closed, status] = records[index];
  let end = index + 1;
  while (end < records.length && records[end][0] === day && records[end][1] === closed && records[end][2] === status)
    end++;
  return end;
}
export function matchingRecords(records: RecordData[], index: number) {
  const [day, closed, status] = records[index];
  return records.filter((r) => r[0] === day && r[1] === closed && r[2] === status).length;
}
export function recordPage(selected: Zone[], filter: Filter, take = 25) {
  const streams: { zone: Zone; kind: Kind; data: RecordData[]; i: number }[] = [];
  let total = 0;
  for (const zone of selected) {
    for (const kind of filter === "all" ? topics : [filter]) {
      const data = zone.records[kind];
      if (data?.length) {
        streams.push({ zone, kind, data, i: 0 });
        total += data.length;
      }
    }
  }
  const rows: ReportEntry[] = [];
  for (let i = 0; i < take && i < total; i++) {
    let best = -1,
      day = -1;
    for (let j = 0; j < streams.length; j++) {
      const stream = streams[j];
      const opened = stream.data[stream.i]?.[0];
      if (opened > day) {
        day = opened;
        best = j;
      }
    }
    if (best === -1) break;
    const stream = streams[best],
      { zone, kind } = stream;
    const index = stream.i;
    stream.i = nextDistinct(stream.data, index);
    rows.push({
      zone,
      kind,
      data: stream.data[index],
      count: stream.i - index,
      index,
      id: [zone.code, zone.name, kind, index].join("/"),
    });
    if (stream.i === stream.data.length) streams.splice(best, 1);
  }
  return { total, rows, more: streams.length > 0 };
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const project = (lon: number, lat: number) => ({
  x: Math.round((lon + 100) * 10500),
  y: Math.round((20 - lat) * 11100),
});
export const approximate = (p: Point) => ({ x: Math.round(p.x / 25) * 25, y: Math.round(p.y / 25) * 25 });
export function position(p: Point, camera: Camera, frame: Frame): Point {
  return {
    x: (p.x - camera.x) * camera.scale + frame.width / 2,
    y: (p.y - camera.y) * camera.scale + frame.height / 2,
  };
}
export function world(p: Point, camera: Camera, frame: Frame): Point {
  return {
    x: camera.x + (p.x - frame.width / 2) / camera.scale,
    y: camera.y + (p.y - frame.height / 2) / camera.scale,
  };
}
export function bounds(cam: Camera, frame: Frame, padding = 0): Box {
  const dx = (frame.width / 2 + padding) / cam.scale,
    dy = (frame.height / 2 + padding) / cam.scale;
  return [cam.x - dx, cam.y - dy, cam.x + dx, cam.y + dy];
}
export const within = (x: number, y: number, [l, t, r, b]: Box) => x >= l && x <= r && y >= t && y <= b;
export function overlaps(a: Box, b: Box) {
  return a[0] <= b[2] && a[1] <= b[3] && a[2] >= b[0] && a[3] >= b[1];
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const heatOpacity = (scale: number) => clamp(1 - (scale - 1.3) * 0.13, 0.48, 1);
export const extent: Box = [2000, 4400, 13900, 10650];
export const minZoom = 0.24,
  maxZoom = 6;
export function moveCamera(cam: Camera, frame: Frame, from: Point, to: Point, factor = 1): Camera {
  const scale = clamp(cam.scale * factor, minZoom, maxZoom);
  const at = world(from, cam, frame);
  const [l, t, r, b] = cam.regional ? [9800, -24500, 41300, -2250] : extent;
  const x = clamp(at.x - (to.x - frame.width / 2) / scale, l, r);
  const y = clamp(at.y - (to.y - frame.height / 2) / scale, t, b);
  return { ...cam, x, y, scale };
}
export function zoom(cam: Camera, factor: number) {
  return { ...cam, scale: clamp(cam.scale * factor, minZoom, maxZoom) };
}
export function gesture(points: Point[]) {
  const [a, b] = points;
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(1, distance(a, b)) } : { ...a, span: 0 };
}
export function contains(ring: number[][], p: Point) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i],
      [x2, y2] = ring[j];
    if (y > p.y !== y2 > p.y && p.x < ((x2 - x) * (p.y - y)) / (y2 - y) + x) inside = !inside;
  }
  return inside;
}
export function codeAt(atlas: Atlas, p: Point) {
  for (const [code, rings] of Object.entries(atlas.limits)) {
    if (rings.some((ring) => contains(ring, p))) return code;
  }
  return "";
}
export function reportCenter(atlas: Atlas | undefined, area: string): Point | undefined {
  if (area === "toluca") return cities[2];
  if (area === "chalco") return cities[1];
  const code = placeFor(area)?.district;
  return code ? atlas?.zones.find((z) => z.code === code && codeAt(atlas, z) === code) : undefined;
}
export function validCell(limits: Atlas["limits"], area: string, value: unknown): value is Point {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== 2) return false;
  const p = value as Point;
  if (!Number.isSafeInteger(p.x) || !Number.isSafeInteger(p.y) || p.x % 25 || p.y % 25) return false;
  const code = Object.keys(limits).find((k) => reportAreaId(k) === area);
  if (!code) return false;
  return limits[code].some((ring) => {
    if (contains(ring, p)) return true;
    // A rounded center can land on the other side of a municipal boundary.
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x, y] = ring[j],
        dx = ring[i][0] - x,
        dy = ring[i][1] - y;
      const t = clamp(((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if ((p.x - x - t * dx) ** 2 + (p.y - y - t * dy) ** 2 <= 2 * 12.5 ** 2) return true;
    }
    return false;
  });
}
export function zonesIn(atlas: Atlas, cam: Camera, frame: Frame, filter: Filter) {
  const box = bounds(cam, frame);
  return atlas.zones
    .filter((z) => within(z.x, z.y, box) && recordCount(z, filter) > 0)
    .sort((a, b) => distance(a, cam) - distance(b, cam));
}
export function clusters(zones: Zone[], filter: Filter, cam: Camera, frame: Frame) {
  const items: Cluster[] = [];
  for (const zone of zones) {
    const pt = position(zone, cam, frame);
    const existing = items.find((i) => distance(i, pt) < (cam.scale < 1.2 ? 85 : 61));
    const count = recordCount(zone, filter);
    if (existing) {
      existing.zones.push(zone);
      existing.count += count;
    } else items.push({ ...pt, zones: [zone], count });
  }
  return items;
}
export type Junction = [x: number, y: number, a: number, b: number];
const streetGrid = new WeakMap<Junction[], Map<number, Junction[]>>();
const side = 25;
const block = (x: number, y: number) => Math.floor(x / side) * 1000 + Math.floor(y / side);
export function nearbyCrossing(roads: Roads, junctions: Junction[], point: Point) {
  let grid = streetGrid.get(junctions);
  if (!grid) {
    grid = new Map();
    for (const j of junctions) {
      const id = block(j[0], j[1]);
      const previous = grid.get(id);
      if (previous) previous.push(j);
      else grid.set(id, [j]);
    }
    streetGrid.set(junctions, grid);
  }
  const here = block(point.x, point.y);
  let best = 9,
    name = "";
  for (const column of [-1000, 0, 1000])
    for (const row of [-1, 0, 1]) {
      for (const [x, y, a, b] of grid.get(here + column + row) ?? []) {
        const d = Math.hypot(x - point.x, y - point.y);
        if (d < best) {
          const cross = roads.names[a] + " y " + roads.names[b];
          if (cross.length <= 90) {
            best = d;
            name = cross;
          }
        }
      }
    }
  return name;
}
export function nearZone(list: Zone[], cam: Camera, frame: Frame, at: Point) {
  const tap = world(at, cam, frame);
  let best: Zone | undefined,
    limit = Math.max(24 / cam.scale, 57);
  for (const z of list) {
    const d = distance(tap, z);
    if (d < limit) {
      best = z;
      limit = d;
    }
  }
  return best;
}
const readable = (name: string) =>
  normalize(name)
    .replace(/[.,()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function suggestions(
  atlas: Atlas,
  base: Base | undefined,
  query: string,
  from: Point & Pick<Camera, "regional" | "indicator">,
): Match[] {
  const input = readable(query);
  if (from.regional) return from.regional.suggest(input, from, from.indicator);
  if (!input) return cities;
  const words = input.split(" ");
  const choices = new Map<string, Match & { rank: number }>();
  function add(item: Match, priority: number) {
    const key = readable(item.name);
    if (!words.every((w) => key.includes(w))) return;
    const rank =
      (key === input ? 0 : key.startsWith(input) ? 1 : 2) + priority + Math.min(1, distance(item, from) / 8000) * 0.25;
    if ((choices.get(key)?.rank ?? Infinity) > rank) choices.set(key, { ...item, rank });
  }
  for (const city of cities) add(city, 0);
  for (const [code, a] of coverage) {
    const matches = atlas.zones.filter((z) => z.code === code);
    if (!matches.length) continue;
    const x = matches.reduce((s, z) => s + z.x, 0) / matches.length;
    const y = matches.reduce((s, z) => s + z.y, 0) / matches.length;
    add({ x, y, name: a.name, detail: "Alcaldía · CDMX", scale: 0.5 }, 0.05);
  }
  for (const z of atlas.zones) add({ x: z.x, y: z.y, scale: 1.6, name: z.name, detail: district(z.code) }, 0.2);
  if (base) {
    for (const [name, x, y, code] of base.roads.towns) add({ x, y, name, scale: 1.5, detail: district(code) }, 0.1);
    for (const [name, x, y] of base.land.labels) add({ x, y, name, scale: 1.6, detail: "Ciudad de México" }, 0.1);
    if (input.length >= 3) {
      const names = base.roads.names.map((n) => {
        const k = readable(n);
        return words.every((w) => k.includes(w));
      });
      for (const [id, x, y, , , length] of base.roads.labels) {
        if (!names[id]) continue;
        const name = base.roads.names[id];
        add(
          {
            x,
            y,
            name,
            street: name,
            scale: 3.15,
            detail: x < 5450 ? "Toluca" : x > 10810 && y > 7550 ? "Chalco" : "CDMX",
          },
          0.45 + 1 / length,
        );
      }
    }
  }
  return [...choices.values()].sort((a, b) => a.rank - b.rank).slice(0, 12);
}

export function labelsFor(base: Base, cam: Camera, frame: Frame, occupied: Box[] = [], zones: Zone[] = []) {
  const labels: MapLabel[] = [];
  const box = bounds(cam, frame);
  const filled = occupied.slice();
  if (cam.origin) {
    const p = position(cam.origin, cam, frame);
    filled.push([p.x - 10, p.y - 10, p.x + 10, p.y + 10]);
  }
  function add(x: number, y: number, title: string, type: MapLabel["type"], angle: number, size: number) {
    const pixel = position({ x, y }, cam, frame);
    const width = title.length * size * (type === "place" ? 0.6 : 0.54);
    const radians = (angle * Math.PI) / 180;
    const w = Math.abs(width * Math.cos(radians)) / 2 + 12,
      h = Math.abs(width * Math.sin(radians)) / 2 + size;
    const area: Box = [pixel.x - w, pixel.y - h, pixel.x + w, pixel.y + h];
    if (
      area[0] < 2 ||
      area[1] < 0 ||
      area[2] > frame.width - 2 ||
      area[3] > frame.height ||
      filled.some((other) => overlaps(area, other))
    )
      return;
    labels.push({ ...pixel, title, type, size, angle });
    filled.push(area);
  }
  if (cam.regional) {
    const current = cam.regional.at(cam);
    if (current) {
      add(current.x, current.y, current.name, "place", 0, 14);
      if (!labels.length && cam.origin && current.inside(cam.origin)) {
        const above = { x: cam.origin.x, y: cam.origin.y - 30 / cam.scale };
        if (current.inside(above)) add(above.x, above.y, current.name, "place", 0, 14);
      }
    }
    for (const town of cam.regional.visible(box)) {
      if (town !== current && within(town.x, town.y, box)) add(town.x, town.y, town.name, "place", 0, 13);
    }
    return labels;
  }
  const used = new Set<string>();
  for (const [title, x, y] of base.roads.towns) {
    if (!within(x, y, box)) continue;
    const name = title.split(" [")[0];
    if (name.length <= 30) add(x, y, name, "place", 0, 13);
  }
  if (cam.scale < 0.45) {
    for (const [code, a] of coverage) {
      const row = base.land.labels.find(([name]) => name === a.name);
      if (row) {
        add(row[1], row[2], district(code), "place", 0, 13);
        used.add(a.name);
      }
    }
  }
  for (const [name, x, y] of base.land.labels) {
    if (!within(x, y, box) || used.has(name) || name.length > 30) continue;
    if (cam.scale < 0.5 && name.length > 14) continue;
    add(x, y, name, "place", 0, cam.scale >= 1.6 ? 15 : 13);
    used.add(name);
  }
  for (const z of zones) {
    if (!isChalco(z) || !within(z.x, z.y, box) || z.name.length > 27) continue;
    if (cam.scale > 0.48) add(z.x, z.y, z.name, "place", 0, 12);
  }
  if (cam.scale > 0.43) {
    for (const [id, x, y, angle, rank, length] of base.roads.labels) {
      if (!within(x, y, box) || (!rank && cam.scale < 1.65) || (rank === 1 && cam.scale < 0.7)) continue;
      const title = base.roads.names[id];
      if (used.has(title) || title.length > 36 || length * cam.scale < title.length * 5.5) continue;
      add(x, y, title, rank ? "main" : "street", angle, rank ? 11.5 : 11);
      used.add(title);
    }
  }
  return labels;
}
