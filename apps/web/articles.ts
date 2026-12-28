import toluca from "../../packages/data/toluca/articles.json";
import metepec from "../../packages/data/metepec/articles.json";
import mexico from "../../packages/data/mexico/articles.json";

export type Bar = { label: string; value: number; display: string; detail?: string; url?: string };
export type Desk = "mexico" | "toluca" | "metepec";
type Topic =
  | "Agua"
  | "Obra pública"
  | "Alfeñique"
  | "Empresas"
  | "Auditorías"
  | "Presupuesto"
  | "Transparencia"
  | "Trenes"
  | "Servicios";
/** Clave de `sources`, con página opcional («asf:105»), o número de contrato de Compras MX. */
export type Ref = string;
export type Source = { label: string; url: string; copy?: string; quotes?: string[] };
type Sides = [string, string];
export type Block =
  | { type: "text"; title?: string; text: string[]; aside?: string }
  | { type: "number"; value: string; text: string }
  | { type: "quote"; text: string; who: string; ref: Ref }
  | { type: "document"; title: string; ref: Ref; quotes: string[]; reading?: string }
  | {
      type: "rfc";
      parts: { text: string; reads: string }[];
      names: { name: string; letters: number[]; where: string; ref: Ref; reads: string }[];
    }
  | {
      type: "versus";
      title?: string;
      sides: Sides;
      rows: { label?: string; left: string; leftRef?: Ref; right: string; rightRef?: Ref }[];
    }
  | {
      type: "lanes";
      title: string;
      sides: Sides;
      rows: ({ date: string; side: 0 | 1; text: string; ref?: Ref } | { date: string; line: string })[];
      note?: string;
    }
  | {
      type: "calendar";
      title: string;
      months: string[];
      spans: { from: string; to: string; label: string }[];
      days: { date: string; label: string }[];
    }
  | { type: "digits"; title?: string; rows: { label: string; value: string; ref?: Ref }[]; note?: string }
  | {
      type: "strip";
      title: string;
      limit?: { value: number; label: string };
      items: { label: string; value: number; display: string; hot?: boolean; ref?: Ref }[];
      note?: string;
    }
  | { type: "hundred"; title: string; hot: number; label: string; rest: string }
  | { type: "bars"; title: string; items: Bar[]; note?: string }
  | {
      type: "steps";
      title: string;
      items: { label: string; value: number; display: string; hot?: boolean; ref?: Ref }[];
      note?: string;
    }
  | {
      type: "receipt";
      title: string;
      rows: { label: string; display: string; ref?: Ref }[];
      total: { label: string; display: string };
      note?: string;
    }
  | { type: "schedule"; title: string; contracts: string[] }
  | { type: "table"; title: string; head: string[]; rows: string[][]; note?: string }
  | { type: "company"; name: string; rows: { label: string; text: string }[] }
  | { type: "traces"; title: string; items: { match: string; says: string; ref: Ref }[] }
  | { type: "questions"; title: string; items: string[] };
export type Article = {
  desk: Desk;
  slug: string;
  date: string;
  updated?: string;
  topic: Topic;
  mark: string;
  title: string;
  description: string;
  headline: string;
  lede: string;
  body: Block[];
  contracts: string[];
  pending?: string[];
  sources: Record<string, Source>;
};
const books = { mexico, toluca, metepec };
export const deskNames: Record<Desk, string> = { mexico: "México", toluca: "Toluca", metepec: "Metepec" };
export const articles = (Object.keys(books) as Desk[]).flatMap((desk) =>
  books[desk].articles.map((a) => ({ ...a, desk }) as unknown as Article),
);
export const contractNames: Record<string, string> = { ...mexico.names, ...toluca.names, ...metepec.names };
export const tones: Record<Topic, string> = {
  Agua: "#a7ebd3",
  "Obra pública": "#ffce57",
  Alfeñique: "#d8c6ff",
  Empresas: "#ffb07c",
  Auditorías: "#ffb9ae",
  Presupuesto: "#bcdcff",
  Transparencia: "#d5e8a0",
  Trenes: "#d8c6ff",
  Servicios: "#a6e2f7",
};
