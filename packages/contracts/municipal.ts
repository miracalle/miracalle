import data from "./towns.json" with { type: "json" };
import index from "./town-index.json" with { type: "json" };
import { normalize } from "./places.ts";
import { regionMatches, regionFor, searchTowns, type UrbanArea } from "./urban.ts";

export const towns: Record<string, UrbanArea[]> = data;
export const byCode = new Map(
  Object.values(towns)
    .flat()
    .map((t) => [t.code, t]),
);
export const townLabel = (town: Pick<UrbanArea, "name" | "code">) =>
  town.name + ", " + regionFor(town.code)!.name + " · " + town.code;
export function municipalMatches(query: string, within = "") {
  const term = normalize(query);
  const choices = within ? index.filter((m) => m.code.startsWith(within)) : index;
  if (!term) return choices.map((r) => ({ id: r.code, title: townLabel(r) }));
  return searchTowns(choices, term).map((row) => ({
    id: row.code,
    title: (row.place ? row.place + " · " : "") + townLabel(row),
  }));
}
export function censusPlaces(query: string, region = "") {
  const term = normalize(query);
  const options = regionMatches(term);
  if (!term && !region) return options;
  const hits = municipalMatches(term, term ? "" : region);
  return term ? [...options, ...hits] : [...hits, ...options];
}
export function comparisonStart(code?: string) {
  const first = code && byCode.has(code) ? code : "15106";
  return [first, first === "14039" ? "15106" : "14039"];
}
