import { estimate, type Period } from "./surveys.ts";
import geography from "./mexico.json" with { type: "json" };
import { byId } from "./places.ts";
import { shade, palette } from "./map.ts";

export const country = geography;
export const points = country.points.map((p) => ({ ...p, area: byId.get(p.id)! }));
export type Place = (typeof points)[number];
export const scales = [1, 3, 10, 35];
export const stops = [0, 20, 40, 60, 75, 90];
export function colorAt(place: Place, topic: number, period?: Period) {
  const metric = estimate(place.area, topic, period);
  return metric.precision === "baja" ? "#858999" : palette[shade(metric.value, stops)];
}
export function viewport(zoom: number, focus: number[]) {
  const factor = scales[zoom];
  const width = 1300 / factor,
    height = 880 / factor;
  const x = (zoom ? focus[0] : 608) - width / 2,
    y = (zoom ? focus[1] : 398) - height / 2;
  type Cluster = { x: number; y: number; places: Place[] };
  const groups: Cluster[] = [];
  for (const p of points) {
    const [cx, cy] = p.point;
    if (cx < x || cx > x + width || cy < y || cy > y + height) continue;
    const group = groups.find((g) => Math.hypot(g.x - cx, g.y - cy) * factor < 43);
    if (group) group.places.push(p);
    else groups.push({ x: cx, y: cy, places: [p] });
  }
  return { groups, view: [x, y, width, height].join(" "), r: 18 / factor };
}
export const pointSource = (place: Place) =>
  place.area.district
    ? "https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgem/09"
    : "https://gaia.inegi.org.mx/wscatgeo/v2/localidades/" + place.code;
