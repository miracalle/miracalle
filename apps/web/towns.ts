import data from "../../packages/data/mexico/contracts.json";
import { normalize } from "@miracalle/contracts/places.ts";
import { regionFor } from "@miracalle/contracts/urban.ts";
import type { PageInfo } from "./site";

export type TownContract = {
  id: string;
  title: string;
  amount: number;
  way: "licitacion" | "invitacion" | "directa";
  work: boolean;
  award: string | null;
  start: string | null;
  end: string;
  signed: string | null;
  extended: string | null;
  page: string;
};
export type Town = {
  code: string;
  name: string;
  total: number;
  works: number;
  licitacion: number;
  invitacion: number;
  directa: number;
  signed: number;
  late: number;
  closed: number;
  december: number;
  near: number;
  after: number;
  contracts: TownContract[];
};
export const source = data.source;
export const towns = data.towns as Town[];
export const others = data.others as (TownContract & { buyer: string })[];
export const detailed = towns.filter((t) => t.contracts.length >= 5);
export const record = (c: TownContract) =>
  `https://comprasmx.buengobierno.gob.mx/sitiopublico/#/sitiopublico/detalle/${c.page}/procedimiento`;
export const millions = (n: number) =>
  "$" + (n / 1e6).toLocaleString("es-MX", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " M";
export const stateOf = (t: Town) => regionFor(t.code)!;
export const townPath = (t: Town) => `/contratos/${stateOf(t).slug}/${normalize(t.name).replace(/[^a-z0-9]+/g, "-")}`;

export const townInfo = (t: Town): PageInfo => {
  const title = `Contratos de ${t.name}, ${stateOf(t).name}`;
  return {
    path: townPath(t),
    title: title.length <= 48 ? title : "Contratos de " + t.name,
    description: `Los ${t.contracts.length} contratos de ${t.name}, ${stateOf(t).name}, en Compras MX de 2024 a 2026, con montos, fechas y enlace a cada expediente.`,
  };
};

const place = (t: Town) => (t.name === stateOf(t).name ? t.name : `${t.name}, ${stateOf(t).name},`);
const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
/** Señales de mayor a menor peso; la primera que llega a su mínimo titula la página. */
export function signals(t: Town) {
  const n = t.contracts.length;
  return [
    {
      show: t.near > 0,
      lead: t.near >= 3,
      headline: `${t.near} obras de ${place(t)} rozaron el tope para darse sin concurso`,
      text: `${count(t.near, "obra adjudicada", "obras adjudicadas")} de forma directa entre 95% y 100% del tope más bajo por monto: 458 mil pesos en 2024, 479 mil en 2025 y 499 mil en 2026.`,
    },
    {
      show: t.after > 0,
      lead: t.after >= 3,
      headline: `${t.after} contratos de ${place(t)} se publicaron cuando ya habían terminado`,
      text: `${count(t.after, "contrato aparece publicado", "contratos aparecen publicados")} después de que terminó su plazo, con todo y ampliaciones.`,
    },
    {
      show: t.late > 0,
      lead: t.late >= 3,
      headline: `${t.late} obras de ${place(t)} se firmaron más de un mes después de su inicio`,
      text: `${t.late} de ${count(t.signed, "obra con fecha de firma la registra", "obras con fecha de firma la registran")} más de 30 días después del inicio.`,
    },
    {
      show: t.closed >= 10 && t.december >= 0.25 * t.closed,
      lead: t.closed >= 10 && t.december >= 0.4 * t.closed,
      headline: `${t.december} de ${t.closed} obras de ${place(t)} se adjudicaron en diciembre`,
      text: `${t.december} de ${t.closed} obras de 2024 y 2025 se adjudicaron en diciembre.`,
    },
    {
      show: t.licitacion === 0,
      lead: t.licitacion === 0 && n >= 10,
      headline: `${place(t)} registró ${n} contratos y ninguna licitación pública`,
      text: "Ninguno de sus contratos registrados pasó por licitación pública.",
    },
  ];
}
export const headline = (t: Town) =>
  signals(t).find((s) => s.lead)?.headline ??
  `${place(t)} registró ${t.contracts.length} contratos por ${(t.total / 1e6).toLocaleString("es-MX", { maximumFractionDigits: 1 })} millones de pesos`;
