import { categories, type Report, type Receipt, type Submission, uuid, validateReport } from "./reports.ts";
import {
  approximate,
  bounds,
  distance,
  extent,
  position,
  within,
  type Point,
  type Filter,
  type Frame,
  type Camera,
} from "./streets.ts";

export class DraftError extends Error {}
export function requestError(path: string, status: number, reason?: string) {
  const message = reason || "No se pudo completar la solicitud.";
  return path === "reportes" && [400, 412, 413, 415, 428].includes(status)
    ? new DraftError(message)
    : new Error(message);
}
export type Draft = Report & {
  id: string;
  revision?: number;
  unclassified?: boolean;
  pin?: Point;
  streetSource?: "search" | "pin";
  receipt?: Receipt;
  pending?: boolean;
  zoneProblem?: number;
  zoneKey?: string;
};
export const draftTopic = (draft: Pick<Draft, "unclassified" | "topic">) =>
  draft.unclassified ? "Por clasificar" : categories[draft.topic];
type LocationFields = Pick<Draft, "area" | "pin" | "street" | "streetSource">;
export function draftLocation(draft: LocationFields, area: string, point?: Point, street?: string): LocationFields {
  const pin = area && point ? { x: point.x, y: point.y } : undefined;
  if (pin && street) return { area, pin, street, streetSource: "search" };
  if (pin && draft.pin && pin.x === draft.pin.x && pin.y === draft.pin.y && area === draft.area) {
    return { area, pin, street: draft.street, streetSource: draft.streetSource };
  }
  if (!draft.streetSource && draft.street && (!draft.area || draft.area === area))
    return { area, pin, street: draft.street };
  return { area, pin, street: "", streetSource: pin ? "pin" : undefined };
}
export type CommunityPin = Point & { path: string; topic: Report["topic"]; title: string; observed: string };
const topicFor: Partial<Record<Filter, Report["topic"]>> = {
  alumbrado: "alumbrado",
  bacheo: "bache",
  coladeras: "agua",
  desazolve: "agua",
  fuga_agua: "agua",
  falta_agua: "agua",
  via_publica: "movilidad",
  recoleccion: "limpieza",
};
export const reportTopic = (filter: Filter) => topicFor[filter] ?? "bache";
export function localToday() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
export function forReview(draft: Draft, consent: boolean[]): Submission {
  if (draft.unclassified) throw new DraftError("Confirma la categoría del reporte.");
  if (consent.length !== 3 || !consent.every((v) => v === true)) throw Error("Confirma los tres permisos.");
  if (!uuid.test(draft.id) || (draft.receipt && draft.receipt.status !== "reviewing"))
    throw Error("Este reporte ya tiene una respuesta.");
  const { area, topic, summary, street, observed, id, photo, pin } = draft;
  const error = validateReport(draft);
  if (error) throw Error(error);
  return {
    area,
    topic,
    summary,
    street,
    observed,
    id,
    photo,
    ai: true,
    publish: true,
    terms: true,
    ...(pin ? { cell: approximate(pin) } : {}),
  };
}

export function readReceipt(value: unknown, id: string): Receipt {
  const r = value as Receipt;
  if (
    !r ||
    r.id !== id ||
    !uuid.test(id) ||
    !["published", "withdrawn", "reviewing", "private"].includes(r.status) ||
    (r.status === "published" && (typeof r.path !== "string" || !/^\/reportes\/[a-z0-9-]{1,160}$/.test(r.path))) ||
    (r.status !== "published" && r.path !== undefined)
  )
    throw Error("No se pudo verificar la respuesta.");
  return { id, status: r.status, path: r.path };
}

export type CommunityCluster = Point & { items: CommunityPin[] };
export function readPins(response: unknown) {
  const data = response as { items?: unknown; more?: unknown } | null;
  if (!Array.isArray(data?.items) || data.items.length > 500 || typeof data.more !== "boolean")
    throw Error("Mapa no disponible.");
  const paths = new Set<string>();
  const items: CommunityPin[] = data.items.map((pin) => {
    if (
      !pin ||
      typeof pin.path !== "string" ||
      !/^\/reportes\/[a-z0-9-]{1,160}$/.test(pin.path) ||
      paths.has(pin.path) ||
      !Number.isSafeInteger(pin.x) ||
      pin.x % 25 ||
      !Number.isSafeInteger(pin.y) ||
      pin.y % 25 ||
      !within(pin.x, pin.y, extent) ||
      typeof pin.title !== "string" ||
      !pin.title ||
      pin.title.length > 280 ||
      typeof pin.topic !== "string" ||
      !Object.hasOwn(categories, pin.topic) ||
      typeof pin.observed !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(pin.observed) ||
      !Number.isFinite(Date.parse(pin.observed)) ||
      new Date(pin.observed).toISOString().slice(0, 10) !== pin.observed
    )
      throw Error("Punto no válido.");
    paths.add(pin.path);
    const { x, y, topic, title, path, observed } = pin;
    return { x, y, topic, title, path, observed };
  });
  return { items, more: data.more };
}
export function communityIn(items: CommunityPin[], filter: Filter, cam: Camera, frame: Frame) {
  const box = bounds(cam, frame);
  const visible = items.filter(
    (pin) => within(pin.x, pin.y, box) && (filter === "all" || pin.topic === reportTopic(filter)),
  );
  const groups: CommunityCluster[] = [];
  for (const pin of visible) {
    const pt = position(pin, cam, frame);
    const existing = groups.find((g) => distance(g, pt) < 50);
    if (existing) existing.items.push(pin);
    else groups.push({ ...pt, items: [pin] });
  }
  return { visible, groups };
}
