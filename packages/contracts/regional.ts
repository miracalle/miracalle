import proj4 from "proj4";
import { contains, distance, overlaps, within, type Camera, type Match, type Point, type Box } from "./streets.ts";
import grids from "./service-grid.json" with { type: "json" };
import { serviceDirectory, placeFor } from "./places.ts";
import { regions, searchTowns } from "./urban.ts";
import {
  municipalSummary,
  serviceCuts,
  serviceLink,
  serviceTone,
  serviceTones,
  serviceTopics,
  serviceValue,
} from "./services.ts";
import { serviceMap } from "./service-maps.ts";
import { serviceGroups } from "./service-data.ts";
import refs from "./references.json" with { type: "json" };
import type { LocationFix } from "./start-location.ts";

// INEGI Marco Geoestadístico 2024, EPSG:6372. One camera unit represents 100 m.
const projection = proj4(
  "+proj=lcc +lat_0=12 +lon_0=-102 +lat_1=17.5 +lat_2=29.5 +x_0=2500000 +y_0=0 +ellps=GRS80 +units=m +no_defs",
);
const areaIds = new Map(serviceDirectory.map((town) => [town.code, town.area]));
const mapGrid: Record<string, { meters: number; anchors: Record<string, number[]> }> = grids;
function unpack(path: string, scale: number) {
  // The atlas generator emits Mx y followed by relative line segments and Z.
  return path
    .split("M")
    .slice(1)
    .map((ring) => {
      const numbers = ring.slice(0, -1).replace("l", " ").split(" ").map(Number);
      const points: number[][] = [];
      let x = 0,
        y = 0;
      for (let i = 0; i < numbers.length; i += 2) {
        x += numbers[i];
        y += numbers[i + 1];
        points.push([x * scale, y * scale]);
      }
      return points;
    });
}

const sheets = regions.flatMap((region) => {
  const { meters, anchors } = mapGrid[region.code];
  const scale = meters / 100;
  const towns = new Map(serviceGroups[region.code].map((town) => [town.code, town]));
  return serviceMap(region).parts.map(({ code, path, box }) => {
    const { name, values } = municipalSummary(towns.get(code)!);
    const [left, top, width, height] = box.map((v) => v * scale);
    const bounds: Box = [left - scale, top - scale, left + width + scale, top + height + scale];
    // The atlas box frames only the largest piece. Torreón's centre is in another piece.
    let rings = path.includes("ZM") ? unpack(path, scale) : undefined;
    for (const ring of rings ?? [])
      for (const [x, y] of ring) {
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
      }
    const inside = (p: Point) => {
      if (!within(p.x, p.y, bounds)) return false;
      rings ??= unpack(path, scale);
      let hit = false;
      for (const ring of rings) if (contains(ring, p)) hit = !hit;
      return hit;
    };
    const [x, y] = anchors[code]?.map((v) => v * scale) ?? [left + width / 2, top + height / 2];
    const area = areaIds.get(code)!;
    const city = placeFor(area)!.name;
    return {
      code,
      path,
      scale,
      bounds,
      inside,
      name,
      state: region.name,
      values,
      area,
      x,
      y,
      aliases: city === name ? [] : [city],
      link: (topic: number) => serviceLink(region, { code, topic }),
    };
  });
});
type Town = (typeof sheets)[number];

const byCode = new Map(sheets.map((town) => [town.code, town]));
function scaleFor(town: Town) {
  const [l, t, r, b] = town.bounds;
  return Math.min(1.35, Math.max(0.35, 225 / Math.max(r - l, b - t)));
}
function suggest(query: string, from: Point, indicator = 0): Match[] {
  const choices = query
    ? searchTowns(sheets, query)
        .slice(0, 12)
        .map((row) => byCode.get(row.code)!)
    : [...sheets].sort((a, b) => distance(a, from) - distance(b, from)).slice(0, 8);
  return choices.map((t) => ({
    x: t.x,
    y: t.y,
    scale: scaleFor(t),
    regional,
    indicator,
    name: t.name,
    detail: t.state + " · " + t.code,
  }));
}
const cuts = serviceTopics.map((_, i) => serviceCuts(i, true));
const regional = {
  topics: serviceTopics,
  tones: serviceTones,
  source: refs.municipalFrame.url,
  publication: refs.government.url,
  suggest,
  visible: (box: Box) => sheets.filter((town) => overlaps(town.bounds, box)),
  at: (point: Point) => sheets.find((town) => town.inside(point)),
  color: (town: Town, topic: number) => serviceTone(town.values[topic], cuts[topic]),
  value: (town: Town, topic: number) => serviceValue(town.values[topic], topic),
};
export type Regional = typeof regional;
export function regionalCamera({ longitude, latitude }: LocationFix, estimated: boolean): Camera | undefined {
  const [east, north] = projection.forward([longitude, latitude]);
  const origin = { x: east / 100, y: -north / 100 };
  const town = regional.at(origin);
  if (!town) return;
  const scale = scaleFor(town);
  const topic = town.values.findIndex((v) => v !== null);
  return { ...origin, regional, scale, indicator: Math.max(0, topic), ...(estimated ? { estimated } : { origin }) };
}
