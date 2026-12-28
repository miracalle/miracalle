import refs from "./references.json" with { type: "json" };
import surveys from "./surveys.json" with { type: "json" };
import { type Area, type Metric } from "./places.ts";

export const periods = ["2025-09", "2025-12", "2026-03", "2026-06", "2026-09"] as const;
export type Period = (typeof periods)[number];
export const latest: Period = "2026-09";
const releases = {
  "2025-09": refs.sep25,
  "2025-12": refs.dec25,
  "2026-03": refs.mar26,
  "2026-06": refs.jun26,
  "2026-09": refs.survey,
};
export function validPeriod(value: string): value is Period {
  return periods.some((p) => p === value);
}
export const issue = (period: Period = latest) => releases[period];
const months = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const monthYear = (iso: string) => months[Number(iso.slice(5, 7)) - 1] + " de " + iso.slice(0, 4);
export const periodName = (period: Period = latest) => monthYear(period);
export const shortName = (period: Period) => {
  const word = periodName(period);
  return word[0].toUpperCase() + word.slice(1, 3) + " " + period.slice(0, 4);
};
export function released(period: Period = latest) {
  const date = issue(period).published;
  return Number(date.slice(8)) + " de " + monthYear(date);
}
const byPeriod: Record<Period, Record<string, number[][]>> = surveys;
export function estimate(area: Area | undefined, topic: number, period: Period = latest): Metric {
  if (area && period === latest) return area.metrics[topic];
  const [value, low, high, quality] = byPeriod[period][area?.id ?? "total"][topic];
  return { value, low, high, precision: ["alta", "moderada", "baja"][quality] };
}
export const asymmetric = (area: Area | undefined, topic: number, period: Period = latest) =>
  area?.id === "ciudad-obregon" && topic === 1 && period === "2026-03";
export const seriesNote =
  "Los intervalos muestran la incertidumbre de cada estimación. Una diferencia entre trimestres puede deberse al muestreo. Se necesita una prueba estadística para confirmar un cambio.";
