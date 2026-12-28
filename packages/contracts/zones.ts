import type { Draft } from "./drafts.ts";
import { approximate } from "./streets.ts";
import { uuid, validateObservation, type Category, type Submission } from "./reports.ts";

export const problems: Record<Category, string[]> = {
  bache: ["Bache en la calle", "Varios baches en el mismo tramo"],
  agua: [
    "Fuga de agua en la vía pública",
    "Coladera sin tapa",
    "Drenaje público obstruido",
    "Falla en el suministro de agua potable",
  ],
  alumbrado: ["Luminaria apagada", "Luminaria intermitente", "Poste de alumbrado público dañado"],
  banqueta: ["Banqueta con pavimento roto", "Obstáculo en la banqueta", "Rampa peatonal dañada"],
  limpieza: ["Basura acumulada", "Escombros acumulados en la vía pública", "Falla en la recolección de basura"],
  parque: ["Juegos infantiles dañados en el parque", "Banca de parque rota", "Falta de mantenimiento en áreas verdes"],
  movilidad: [
    "Semáforo peatonal con luz fundida",
    "Señal vial dañada",
    "Paso peatonal despintado",
    "Ciclovía obstruida",
  ],
  propuesta: ["Hace falta una rampa peatonal", "Hace falta un cruce peatonal", "Hace falta alumbrado público"],
  otro: ["Jardinera pública dañada", "Ramas que obstruyen el paso", "Mobiliario urbano dañado"],
};
export type ZoneSubmission = Pick<
  Submission,
  "id" | "area" | "topic" | "observed" | "cell" | "terms" | "publish" | "ai"
> & { problem: number };

export function zoneSummary(topic: Category, problem: number) {
  if (!Object.hasOwn(problems, topic) || !Number.isSafeInteger(problem)) return;
  return problems[topic][problem];
}
export function forZone(draft: Draft, consent: boolean[]): ZoneSubmission {
  const { id, area, topic, observed, pin, zoneProblem: problem } = draft;
  const error = validateObservation(draft);
  if (error) throw Error(error);
  if (typeof id !== "string" || !uuid.test(id) || (draft.receipt && draft.receipt.status !== "reviewing"))
    throw Error("Revisa el estado del reporte.");
  if (draft.unclassified || problem === undefined || !zoneSummary(topic, problem))
    throw Error("Elige el problema que quieres publicar.");
  if (consent.length !== 3 || !consent.every((v) => v === true)) throw Error("Confirma los tres permisos.");
  return {
    id,
    area,
    topic,
    observed,
    problem,
    ai: true,
    publish: true,
    terms: true,
    ...(pin ? { cell: approximate(pin) } : {}),
  };
}
