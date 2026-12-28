import { format } from "./places.ts";
import { urbanPercent, type Region } from "./urban.ts";

export type Count = number | null;
export type RecordGroup = { status: number; counts: Count[] };
export type ServiceTown = { code: string; name: string; lights: RecordGroup; requests: RecordGroup[] };
export type ServiceSummary = {
  code: string;
  name: string;
  units: number;
  coverage: number[];
  values: Count[];
  inventory: number;
  out: number;
  detail?: ServiceTown;
};
export type ServiceView = { topic: number; code: string };
export const serviceTopics = [
  { id: "luminarias", label: "Luminarias fuera de servicio", short: "Luminarias", unit: "% fuera de servicio" },
  { id: "alumbrado", label: "Solicitudes de alumbrado", short: "Alumbrado", unit: "Solicitudes de alumbrado" },
  { id: "fugas", label: "Reparación de fugas de agua", short: "Fugas", unit: "Solicitudes por fugas" },
  { id: "pipas", label: "Agua potable en pipas", short: "Pipas", unit: "Solicitudes de pipas" },
];
export const serviceTones = ["#ffecad", "#ffbe60", "#fa843e", "#d43f4e", "#902967", "#421561"];
export const serviceStart: ServiceView = { topic: 0, code: "" };
export const servicePath = (region?: Region) => "/servicios" + (region ? "/" + region.slug : "");
export const serviceLink = (region?: Region, { topic, code } = serviceStart) =>
  servicePath(region) + "#" + serviceTopics[topic].id + (code ? "/" + code : "");

export function serviceView(hash: string, rows: { code: string }[]): ServiceView | undefined {
  if (!hash) return serviceStart;
  if (!hash.startsWith("#")) return;
  const parts = hash.slice(1).split("/");
  const topic = serviceTopics.findIndex((item) => item.id === parts[0]);
  if (topic === -1 || parts.length > 2 || (parts.length === 2 && !rows.some((r) => r.code === parts[1]))) return;
  return { topic, code: parts[1] ?? "" };
}

export function inventoryKnown({ counts: [total, on, off] }: RecordGroup) {
  return total !== null && total > 0 && on !== null && off !== null && on + off === total;
}

export function summarize(area: { code: string; name: string }, towns: ServiceTown[]): ServiceSummary {
  const complete = towns.filter((row) => inventoryKnown(row.lights));
  const inventory = complete.reduce((sum, row) => sum + row.lights.counts[0]!, 0);
  const out = complete.reduce((sum, row) => sum + row.lights.counts[2]!, 0);
  const counts = serviceTopics
    .slice(1)
    .map((_, i) => towns.map((row) => row.requests[i].counts[0]).filter((n) => n !== null));
  return {
    code: area.code,
    name: area.name,
    units: towns.length,
    inventory,
    out,
    values: [
      inventory ? (out * 100) / inventory : null,
      ...counts.map((c) => (c.length ? c.reduce((n, v) => n + v, 0) : null)),
    ],
    coverage: [complete.length, ...counts.map((c) => c.length)],
  };
}

export function municipalSummary(town: ServiceTown): ServiceSummary {
  return { ...summarize(town, [town]), detail: town };
}

export const serviceValue = (value: Count, topic: number) =>
  topic === 0 ? urbanPercent(value) : value === null ? "Sin datos" : format(value);
export const labelsForStatus = [
  "Total",
  "Favorable",
  "Rechazada",
  "Pendiente",
  "Otro estatus",
  "Sin identificar",
  "Sin especificar",
];
export const labelsForLights = [
  "Total",
  "En funcionamiento",
  "Fuera de servicio",
  "Sin identificar",
  "Sin especificar",
];
const reasons: Record<number, string> = {
  0: "El trámite no aplica.",
  1: "No se informó una cifra para este rubro.",
  9: "El municipio no identificó si ofreció este servicio.",
  97: "El municipio no contó con elementos para responder la sección.",
  98: "El INEGI marcó la información como no disponible.",
};
export function gapReason(town: ServiceTown, topic: number) {
  const record = topic === 0 ? town.lights : town.requests[topic - 1];
  if (record.status === 2)
    return topic === 0
      ? "El municipio indicó que no prestó el servicio de alumbrado."
      : "El municipio indicó que no ofreció este trámite.";
  if (topic === 0 && record.counts[0] !== null) {
    return record.counts[0] === 0
      ? "El inventario es de cero lámparas. No hay una proporción que calcular."
      : "El inventario no permite distinguir el estado de todas las lámparas. Omitimos el porcentaje.";
  }
  return reasons[record.status] ?? "No hay una cifra publicada.";
}

export function serviceCuts(topic: number, local: boolean) {
  if (!topic) return local ? [1, 5, 10, 20, 40] : [3, 5, 7, 9, 13];
  return local ? [1, 50, 250, 1000, 5000] : [5000, 15000, 30000, 60000, 100000];
}
export const serviceTone = (value: Count, cuts: number[]) =>
  value === null ? "#caccce" : serviceTones[cuts.filter((c) => value >= c).length];
