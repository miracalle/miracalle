import { estimate, periods, type Period } from "./surveys.ts";
import references from "./references.json" with { type: "json" };
import districts from "./districts.json" with { type: "json" };
import history from "./history.json" with { type: "json" };
import { areas, counts, format, percent, type Area } from "./places.ts";

export { districts };
export const surveyRelease = references.survey.url;
export const boroughs = districts.vectors.map((shape) => ({
  ...shape,
  area: areas.find((a) => a.district === shape.code)!,
}));
export const palette = ["#ffeb9e", "#ffbf54", "#fa7e38", "#d33b40", "#932858", "#491d66"];
export const archiveTopics = Object.keys(counts);
export function districtMap(index: number, archive: boolean, period?: Period) {
  const topic = archiveTopics[index];
  const rows = boroughs.map(({ area, ...shape }) => {
    const value = archive
      ? history.boroughs.find((b) => b.district === area.district && b.topic === topic)!.count
      : estimate(area, index, period).value;
    return { ...shape, area, value, display: archive ? format(value) : percent(value) };
  });
  const values = archive
    ? rows.map((r) => r.value)
    : rows.flatMap((r) => periods.map((p) => estimate(r.area, index, p).value));
  const low = Math.min(...values),
    high = Math.max(...values);
  const step = Math.max(1, Math.ceil((high - low) / palette.length));
  const min = Math.floor(low);
  const stops = palette.map((_, i) => min + step * i);
  const entries = rows.map((r) => ({ ...r, level: shade(r.value, stops) }));
  return { entries, stops, missing: archive ? missingPercentage(topic) : null };
}
export function shade(value: number, stops: number[]) {
  return Math.max(0, stops.filter((x) => x <= value).length - 1);
}
export function missingPercentage(topic: string) {
  const items = history.months.filter((m) => m.topic === topic);
  return percent((100 * items.reduce((n, m) => n + m.missing, 0)) / items.reduce((n, m) => n + m.count, 0));
}
export function mapAbbr(area: Area) {
  return (
    {
      "09002": "AZC",
      "09003": "COY",
      "09004": "CUA",
      "09005": "GAM",
      "09006": "IZC",
      "09007": "IZP",
      "09008": "MC",
      "09009": "MA",
      "09010": "AO",
      "09011": "TLH",
      "09012": "TLP",
      "09013": "XOC",
      "09014": "BJ",
      "09015": "CUH",
      "09016": "MH",
      "09017": "VC",
    } as Record<string, string>
  )[area.district!];
}
