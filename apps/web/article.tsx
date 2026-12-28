import toluca from "../../packages/data/toluca/contracts.json";
import transfers from "../../packages/data/metepec/transfers.json";
import { tones, type Article, type Bar } from "./articles";
import { articlePath } from "./site";
import { others, towns, record, type TownContract } from "./towns";

export type Contract = {
  id: string;
  amount: number;
  start: string | null;
  end: string;
  signed: string | null;
  extended: string | null;
  url: string;
  note: string;
  tax?: boolean;
};
export const format = (iso: string, style: Intl.DateTimeFormatOptions) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("es-MX", { ...style, timeZone: "UTC" });
export const day = (iso: string) => format(iso, { dateStyle: "long" });
export const short = (iso: string) => format(iso, { day: "numeric", month: "short", year: "numeric" });
export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const procedure = (text: string) =>
  text.startsWith("LICITACIÓN")
    ? "Licitación pública"
    : text.startsWith("INVITACIÓN")
      ? "Invitación a cuando menos tres"
      : "Adjudicación directa";
export const ways = {
  licitacion: "Licitación pública",
  invitacion: "Invitación a cuando menos tres",
  directa: "Adjudicación directa",
};
export const days = (iso: string) => Date.parse(iso) / 864e5;
const buyers: Record<string, string> = { ayuntamiento: "Ayuntamiento de Toluca", agua: "Agua y Saneamiento de Toluca" };
const national = (c: TownContract, buyer: string): Contract => ({
  ...c,
  url: record(c),
  note: `${ways[c.way]} de ${buyer}${c.award ? ", adjudicada el " + day(c.award) : ""}.`,
});
export const files = new Map<string, Contract>(
  [
    ...others.map((c) => national(c, c.buyer)),
    ...towns.flatMap((t) => t.contracts.map((c) => national(c, "Ayuntamiento de " + t.name))),
    ...toluca.contracts.map((c) => ({
      ...c,
      note: `${c.supplier}. ${procedure(c.procedure)} de ${buyers[c.buyer]}, adjudicada el ${day(c.award)}. Contrato ${c.number}.`,
    })),
    ...transfers.contracts.map((c) => ({
      ...c,
      start: null,
      signed: c.award,
      extended: null,
      tax: true,
      note: `${c.supplier}. ${procedure(c.procedure)} de Ayuntamiento de Metepec, firmada el ${day(c.award)}. Contrato ${c.number}.`,
    })),
  ].map((c) => [c.id, c]),
);

export function Bars({ items }: { items: Bar[] }) {
  const top = Math.max(...items.map((i) => i.value));
  return (
    <>
      {items.map((item, i) => (
        <div key={i}>
          {item.url ? <a href={item.url}>{item.label}</a> : item.label} · <b>{item.display}</b>
          {item.detail && <div className="note">{item.detail}</div>}
          <div className="bar" aria-hidden="true">
            <span style={{ width: (100 * item.value) / top + "%" }} />
          </div>
        </div>
      ))}
    </>
  );
}
export function Teaser({ article }: { article: Article }) {
  return (
    <a className="teaser" href={articlePath(article)}>
      <span className="teaser-mark" style={{ background: tones[article.topic] }}>
        {article.mark}
      </span>
      <span className="eyebrow">{article.topic}</span>
      <h3>{article.headline}</h3>
    </a>
  );
}
