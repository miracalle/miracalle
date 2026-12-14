import { byId } from "./places.ts";

export const categories = {
  bache:"Bache", agua:"Agua y drenaje", alumbrado:"Alumbrado", banqueta:"Banqueta",
  limpieza:"Limpieza", parque:"Parque", movilidad:"Movilidad", propuesta:"Propuesta", otro:"Otro",
};
export type Category = keyof typeof categories;
export type Report = { area:string; topic:Category; street:string; summary:string; observed:string; photo?:string };
export type Submission = Report & { id:string; publish:true; ai:true; terms:true };
export type Status = "reviewing" | "private" | "published" | "withdrawn";
export type Receipt = {id:string; status:Status; path?:string};
export type PublicCase = {
  path:string; title:string; summary:string; public_place:string; topic:Category;
  published_at:number; updated_at:number; robots:"index,follow"|"noindex,follow";
};
export type CaseDetail = PublicCase & { area:string; observed:string; hasPhoto:boolean };
export const safety = "¿Hay peligro inmediato? Llama al 911 en México. Miracalle no envía ayuda de emergencia.";
export const advice = "Describe solo el espacio público. Evita nombres, rostros, placas, domicilios, datos de contacto y acusaciones. No tomes fotos desde el arroyo vehicular.";
export const aiConsent = "Autorizo enviar el texto, el área, la fecha y la foto que elegí a OpenAI para revisar el reporte automáticamente.";
export const publicConsent = "Autorizo publicar estos datos y la foto en Miracalle y permitir su aparición en buscadores si pasan la revisión.";
export const termsConsent = "Soy mayor de edad, tengo permiso para compartir el material y acepto los términos y el aviso de privacidad.";
export const statuses:Record<Status,string> = {reviewing:"En revisión",private:"Sin publicar",published:"Publicado",withdrawn:"Retirado"};
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function reportText(report:Report){
  if(validateReport(report))return;
  const place=byId.get(report.area)!;
  return [categories[report.topic]+" en "+place.name+", "+place.state,
    report.street.trim(), "Observación del "+report.observed, report.summary.trim()].join("\n");
}
export function validateReport(report:Report) {
  if (!byId.has(report.area)) return "Elige un área urbana.";
  if (!Object.hasOwn(categories,report.topic)) return "Elige un tema.";
  if (typeof report.street!=="string" || report.street.trim().length<4 || report.street.length>90) return "Indica la calle y el cruce en 4 a 90 caracteres.";
  if (typeof report.summary!=="string" || report.summary.trim().length<16 || report.summary.length>500) return "Describe lo que observaste en 16 a 500 caracteres.";
  if (!/^\d{4}-\d\d-\d\d$/.test(report.observed) || !Number.isFinite(Date.parse(report.observed)) ||
      new Date(report.observed).toISOString().slice(0,10)!==report.observed || Date.parse(report.observed)>Date.now() ||
      report.observed<"2000-01-01") return "Revisa la fecha de observación (AAAA-MM-DD).";
  if (/(?:@|https?:|www\.|(?:\d[\s.()\-]*){7}|[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069])/i.test(report.street+" "+report.summary)) return "Quita enlaces, datos de contacto o caracteres de control.";
}
