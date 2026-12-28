import { areas, byId, counts } from "./places.ts";

import { validPeriod, latest, type Period } from "./surveys.ts";

export const surveyKeys = [
  "alumbrado",
  "baches",
  "transito",
  "coladeras",
  "drenaje",
  "agua-potable",
  "hospitales",
  "basura",
  "parques",
  "transporte",
];
const archiveKeys = Object.keys(counts);
export type District = { code: string; archive: boolean; topic: number; period?: Period };
export type National = { id: string; zoom: number; topic: number; period?: Period };
type Cell = { lat: number; lon: number };

export const initialDistrict: District = { code: "09007", archive: false, topic: 1 };
export const initialCountry: National = { id: "toluca", zoom: 0, topic: 1 };

const suffix = (period?: Period) => (period && period !== latest ? "/" + period : "");

export function districtLink({ code, archive, topic, period }: District) {
  return (
    "/mapa#" +
    (archive ? "locatel" : "ensu") +
    "/" +
    code +
    "/" +
    (archive ? archiveKeys : surveyKeys)[topic] +
    (archive ? "" : suffix(period))
  );
}

export function readDistrict(hash: string): District | undefined {
  const [source, code, key, period, ...extra] = hash.split("/");
  if (extra.length || !code || !areas.some((a) => a.district === code) || (source !== "#locatel" && source !== "#ensu"))
    return;
  const archive = source === "#locatel";
  const topic = (archive ? archiveKeys : surveyKeys).indexOf(key);
  if (period !== undefined && (archive || !validPeriod(period))) return;
  if (topic !== -1) return { code, archive, topic, ...(period ? { period } : {}) };
}

export function nationalLink({ id, topic, zoom, period }: National) {
  return "/mapa/mexico#ensu/" + id + "/" + surveyKeys[topic] + "/" + zoom + suffix(period);
}

export function readNational(hash: string): National | undefined {
  const [source, id, key, level, period, ...extra] = hash.split("/");
  if (source !== "#ensu" || !byId.has(id) || extra.length || !/^[0-3]$/.test(level)) return;
  const topic = surveyKeys.indexOf(key);
  if (period !== undefined && !validPeriod(period)) return;
  if (topic !== -1) return { id, topic, zoom: Number(level), ...(period ? { period } : {}) };
}

function cellCode(cell: Cell) {
  return "#celda/" + cell.lat.toFixed(2) + "/" + cell.lon.toFixed(2);
}

export function chalcoLink(cell: Cell) {
  return "/mx/estado-de-mexico/chalco/alumbrado" + cellCode(cell);
}

export function readCell(hash: string, cells: Cell[]) {
  const index = cells.findIndex((cell) => cellCode(cell) === hash);
  if (index !== -1) return index;
}

export type Trend = { id: string; topic: number };
export const initialTrend: Trend = { id: "total", topic: 1 };
export const trendLink = ({ id, topic }: Trend) => "/datos/ensu#" + id + "/" + surveyKeys[topic];
export function readTrend(hash: string): Trend | undefined {
  if (!hash.startsWith("#")) return;
  const [id, key, ...extra] = hash.slice(1).split("/");
  const topic = surveyKeys.indexOf(key);
  if (!extra.length && topic >= 0 && (id === "total" || byId.has(id))) return { id, topic };
}
