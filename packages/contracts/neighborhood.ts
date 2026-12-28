import local from "./neighborhoods.json" with { type: "json" };
import { areas, normalize, counts } from "./places.ts";

export type Neighborhood = { district: string; name: string; years: Record<string, Record<string, number>> };
export const neighborhoods: Neighborhood[] = local as unknown as Neighborhood[];
export const districts = new Map(areas.filter((a) => a.district).map((a) => [a.district!, a]));
export const neighborhoodLabel = (item: Neighborhood) => item.name + " · " + districts.get(item.district)!.name;
export function findNeighborhoods(term: string) {
  const query = normalize(term);
  return neighborhoods
    .filter((n) => normalize(neighborhoodLabel(n)).includes(query))
    .sort(
      (a, b) =>
        Number(normalize(b.name).startsWith(query)) - Number(normalize(a.name).startsWith(query)) ||
        a.name.localeCompare(b.name, "es"),
    );
}
export function compareHistory(a: Neighborhood, b: Neighborhood, year: string) {
  return Object.keys(counts).map((key) => ({
    key,
    label: counts[key],
    a: a.years[year]?.[key],
    b: b.years[year]?.[key],
  }));
}
