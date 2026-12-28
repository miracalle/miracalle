import { createHash } from "node:crypto";
import { validCell } from "@miracalle/contracts/streets.ts";
import atlas from "@miracalle/contracts/cartography/requests.json" with { type: "json" };
import { uuid, validateObservation, validateReport, type Submission } from "@miracalle/contracts/reports.ts";
import { zoneSummary } from "@miracalle/contracts/zones.ts";

export const hash = (text: string) => createHash("sha256").update(text).digest("hex");
export class Invalid extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export async function jsonBody(request: Request, limit = 1_600_000, digest?: string) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !request.body)
    throw new Invalid("Se requiere JSON.", 415);
  const reader = request.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Invalid("El envío excede el límite.", 413);
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks);
  if (digest && createHash("sha256").update(raw).digest("hex") !== digest)
    throw new Invalid("El reporte cambió. Vuelve a verificar el envío.", 412);
  try {
    const result = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
    if (result && typeof result === "object" && !Array.isArray(result)) return result;
  } catch {}
  throw new Invalid("Solicitud inválida.");
}
export function submission(body: Record<string, unknown>, zones = false): Submission {
  const { id, area, topic, observed, photo, ai, publish, terms, cell, problem } = body;
  const allowed = [
    "id",
    "area",
    "topic",
    "observed",
    "ai",
    "publish",
    "terms",
    "cell",
    ...(zones ? ["problem"] : ["street", "summary", "photo"]),
  ];
  if (ai !== true || publish !== true || terms !== true) throw new Invalid("Confirma los tres permisos.");
  if (
    typeof id !== "string" ||
    !uuid.test(id) ||
    typeof area !== "string" ||
    typeof topic !== "string" ||
    typeof observed !== "string" ||
    Object.keys(body).some((k) => !allowed.includes(k)) ||
    (photo !== undefined &&
      (typeof photo !== "string" || photo.length > 1_500_000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)))
  ) {
    throw new Invalid(
      zones ? "Verifica los datos del reporte por zona." : "Verifica el reporte y el formato de la foto.",
    );
  }
  const description = zones && typeof problem === "number" && zoneSummary(topic as Submission["topic"], problem);
  if (zones && !description) throw new Invalid("Elige un problema del menú.");
  const report = {
    id,
    area,
    topic,
    street: zones ? "" : body.street,
    summary: zones ? description : body.summary,
    observed,
    photo,
    ai,
    publish,
    terms,
  } as Submission;
  const error = zones ? validateObservation(report) : validateReport(report);
  if (error) throw new Invalid(error);
  if (cell !== undefined) {
    if (!validCell(atlas.limits, area, cell)) throw new Invalid("Verifica el punto y la ciudad en el mapa.");
    report.cell = { x: cell.x, y: cell.y };
  }
  return { ...report, street: report.street.trim(), summary: report.summary.trim() };
}
