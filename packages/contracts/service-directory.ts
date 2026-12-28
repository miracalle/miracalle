import { normalize, serviceDirectory, placeFor } from "./places.ts";
import { regionFor, regionMatches, searchTowns } from "./urban.ts";

export { serviceDirectory };
const item = (r: { code: string; name: string }) => ({
  id: r.code,
  title: r.name + ", " + regionFor(r.code)!.name + " · " + r.code,
});
export const serviceMatches = (query: string) => searchTowns(serviceDirectory, query).map(item);

export function additionalReportPlaces(query: string) {
  return searchTowns(serviceDirectory, query).flatMap(({ code }) => {
    const place = placeFor("mx-" + code);
    return place ? [{ id: place.id, title: place.label + " · " + code }] : [];
  });
}

export function servicePlaces(query: string, region = "") {
  const term = normalize(query);
  const states = regionMatches(term);
  if (term) return [...states, ...serviceMatches(term)];
  if (!region) return states;
  const towns = serviceDirectory
    .filter((r) => r.code.startsWith(region))
    .sort((a, b) => a.name.localeCompare(b.name, "es-MX") || a.code.localeCompare(b.code));
  return [...towns.map(item), ...states];
}
