import { Fragment, type ReactNode } from "react";
import { articles, contractNames, tones, type Article, type Block, type Ref } from "./articles";
import { Bars, Teaser, day, days, files, format, pesos, short } from "./article";
import { newsroom, desks, help, articlePath, type PageInfo } from "./site";
import { Header, ReadMore } from "./components";

type Sources = Article["sources"];
type Of<T extends Block["type"]> = Extract<Block, { type: T }>;
const compras = "https://upcp-compranet.buengobierno.gob.mx/";

function target(ref: Ref, sources: Sources) {
  const contract = files.get(ref);
  if (contract) return { url: contract.url, label: "Contrato: " + (contractNames[ref] ?? ref) };
  const [key, page] = ref.split(":");
  const source = sources[key];
  if (!source) throw new Error("Fuente desconocida: " + ref);
  return {
    url: source.url + (page ? "#page=" + page : ""),
    label: source.label + (page ? ", página " + page : ""),
    copy: source.copy,
  };
}
/** Texto con **énfasis** y enlaces [así](clave-de-fuente). */
function Rich({ text, sources }: { text: string; sources: Sources }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link)
          return (
            <a key={i} href={target(link[2], sources).url}>
              <Rich text={link[1]} sources={sources} />
            </a>
          );
        return part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
function Cite({ to, sources, children }: { to: Ref; sources: Sources; children?: ReactNode }) {
  const { url, label } = target(to, sources);
  return (
    <span className="cite">
      <a href={url}>{children ?? label}</a>
    </span>
  );
}
type Props<T extends Block["type"]> = { block: Of<T>; sources: Sources };

function Text({ block, sources }: Props<"text">) {
  return (
    <>
      <div className="story-text">
        {block.title && <h2>{block.title}</h2>}
        {block.text.map((t) => (
          <p key={t}>
            <Rich text={t} sources={sources} />
          </p>
        ))}
      </div>
      {block.aside && (
        <p className="story-aside">
          <Rich text={block.aside} sources={sources} />
        </p>
      )}
    </>
  );
}
function Rfc({ block, sources }: Props<"rfc">) {
  return (
    <div className="rfc">
      <div className="rfc-key">
        {block.parts.map((p) => (
          <div key={p.text}>
            <b>{p.text}</b>
            <span>{p.reads}</span>
          </div>
        ))}
      </div>
      <div className="rfc-names">
        {block.names.map((n) => (
          <div key={n.name}>
            <strong>
              {[...n.name].map((c, i) => (
                <Fragment key={i}>{n.letters.includes(i) ? <mark>{c}</mark> : c}</Fragment>
              ))}
            </strong>
            <span>{n.reads}</span>
            <Cite to={n.ref} sources={sources}>
              {n.where}
            </Cite>
          </div>
        ))}
      </div>
    </div>
  );
}
function Versus({ block, sources }: Props<"versus">) {
  const side = (text: string, to: Ref | undefined, head: string) => (
    <div data-side={head}>
      <p>
        <Rich text={text} sources={sources} />
      </p>
      {to && <Cite to={to} sources={sources} />}
    </div>
  );
  return (
    <div className="versus">
      <div className="versus-head" aria-hidden="true">
        {block.sides.map((s) => (
          <b key={s}>{s}</b>
        ))}
      </div>
      {block.rows.map((r) => (
        <div className="versus-row" key={r.left + r.right}>
          {r.label && <h3>{r.label}</h3>}
          {side(r.left, r.leftRef, block.sides[0])}
          {side(r.right, r.rightRef, block.sides[1])}
        </div>
      ))}
    </div>
  );
}
function Lanes({ block, sources }: Props<"lanes">) {
  return (
    <>
      <div className="lanes-head" aria-hidden="true">
        {block.sides.map((s) => (
          <b key={s}>{s}</b>
        ))}
      </div>
      <ol className="lanes">
        {block.rows.map((r) =>
          "line" in r ? (
            <li className="lane-line" key={r.date + r.line}>
              <time>{r.date}</time>
              <b>{r.line}</b>
            </li>
          ) : (
            <li className={r.side ? "lane right" : "lane"} key={r.date + r.text}>
              <time>{r.date}</time>
              <div>
                <span className="lane-side">{block.sides[r.side]}</span>
                <p>
                  <Rich text={r.text} sources={sources} />
                </p>
                {r.ref && <Cite to={r.ref} sources={sources} />}
              </div>
            </li>
          ),
        )}
      </ol>
    </>
  );
}
function Calendar({ block }: Props<"calendar">) {
  const at = (iso: string) => block.spans.findIndex((s) => s.from <= iso && iso <= s.to);
  return (
    <>
      <div className="months">
        {block.months.map((month) => {
          const first = new Date(month + "-01T12:00:00Z");
          const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
          const marks = block.days.filter((d) => d.date.startsWith(month));
          return (
            <div key={month}>
              <table className="month">
                <caption>{format(month + "-01", { month: "long", year: "numeric" })}</caption>
                <thead>
                  <tr>
                    {[..."LMMJVSD"].map((d, i) => (
                      <th key={i} scope="col">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {weeks(first.getUTCDay(), last).map((week, w) => (
                    <tr key={w}>
                      {week.map((d, i) => {
                        if (!d) return <td key={i} />;
                        const iso = month + "-" + String(d).padStart(2, "0"),
                          span = at(iso);
                        return (
                          <td
                            key={i}
                            className={
                              (span >= 0 ? "on tone" + span : "") + (marks.some((m) => m.date === iso) ? " event" : "")
                            }
                          >
                            {d}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {marks.length > 0 && (
                <ul className="month-days">
                  {marks.map((m) => (
                    <li key={m.date + m.label}>
                      <b>{+m.date.slice(8)}</b>
                      {m.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <ul className="keys">
        {block.spans.map((s, i) => (
          <li key={s.label}>
            <i className={"tone" + i} />
            {s.label}
          </li>
        ))}
      </ul>
    </>
  );
}
function weeks(sunday0: number, last: number) {
  const cells: (number | null)[] = [
    ...Array((sunday0 + 6) % 7).fill(null),
    ...Array.from({ length: last }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
function Digits({ block, sources }: Props<"digits">) {
  const values = block.rows.map((r) => r.value);
  let same = 0;
  while (same < values[0].length && values.every((v) => v.length === values[0].length && v[same] === values[0][same]))
    same++;
  return (
    <div className="digits">
      {block.rows.map((r) => (
        <div key={r.label}>
          <strong>
            <span>{r.value.slice(0, same)}</span>
            {same < r.value.length && <mark>{r.value.slice(same)}</mark>}
          </strong>
          {r.ref ? (
            <Cite to={r.ref} sources={sources}>
              {r.label}
            </Cite>
          ) : (
            <span className="cite">{r.label}</span>
          )}
        </div>
      ))}
    </div>
  );
}
function Strip({ block, sources }: Props<"strip">) {
  const all = [...block.items.map((i) => i.value), ...(block.limit ? [block.limit.value] : [])];
  const min = Math.min(...all),
    max = Math.max(...all),
    at = (v: number) => ({ left: 4 + (92 * (v - min)) / (max - min || 1) + "%" });
  return (
    <>
      <div className="strip" aria-hidden="true">
        {block.limit && (
          <span
            className={2 * block.limit.value < min + max ? "strip-limit low" : "strip-limit"}
            style={at(block.limit.value)}
          >
            <b>{block.limit.label}</b>
          </span>
        )}
        {block.items.map((i) => (
          <i
            key={i.label + i.value}
            className={i.hot ? "hot" : ""}
            style={at(i.value)}
            title={i.label + ": " + i.display}
          />
        ))}
      </div>
      <ul className="strip-list">
        {block.items.map((i) => (
          <li key={i.label + i.value} className={i.hot ? "hot" : ""}>
            <b>{i.display}</b>
            {i.ref ? (
              <Cite to={i.ref} sources={sources}>
                {i.label}
              </Cite>
            ) : (
              <span className="cite">{i.label}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
function Hundred({ block }: Props<"hundred">) {
  return (
    <div className="hundred">
      <div role="img" aria-label={`${block.hot} de cada 100: ${block.label}`}>
        {Array.from({ length: 100 }, (_, i) => (
          <i key={i} className={i < block.hot ? "hot" : ""} />
        ))}
      </div>
      <p>
        <b>{block.hot}</b>
        {block.label}
      </p>
      <p>
        <b>{100 - block.hot}</b>
        {block.rest}
      </p>
    </div>
  );
}
function Steps({ block, sources }: Props<"steps">) {
  const top = Math.max(...block.items.map((i) => i.value));
  const hot = block.items.find((i) => i.hot) ?? block.items.at(-1);
  return (
    <ol className="steps">
      {block.items.map((i) => (
        <li key={i.label + i.display} className={i === hot ? "hot" : ""}>
          <div>
            <b>{i.display}</b>
            <i style={{ "--share": i.value / top } as React.CSSProperties} aria-hidden="true" />
          </div>
          {i.ref ? (
            <Cite to={i.ref} sources={sources}>
              {i.label}
            </Cite>
          ) : (
            <span className="cite">{i.label}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
function Receipt({ block, sources }: Props<"receipt">) {
  return (
    <dl className="receipt">
      {block.rows.map((r) => (
        <div key={r.label}>
          <dt>
            {r.ref ? (
              <Cite to={r.ref} sources={sources}>
                {r.label}
              </Cite>
            ) : (
              r.label
            )}
          </dt>
          <dd>{r.display}</dd>
        </div>
      ))}
      <div className="receipt-total">
        <dt>{block.total.label}</dt>
        <dd>{block.total.display}</dd>
      </div>
    </dl>
  );
}
function Schedule({ block }: Props<"schedule">) {
  const rows = block.contracts.map((id) => files.get(id)!);
  const from = Math.min(...rows.flatMap((c) => (c.signed ? [c.start!, c.signed] : [c.start!])).map(days));
  const to = Math.max(...rows.flatMap((c) => [c.end, c.extended, c.signed].filter((d) => d !== null).map(days))) + 1;
  const at = (day: number) => (100 * (day - from)) / (to - from) + "%";
  const span = (start: number, end: number) => ({ left: at(start), width: (100 * (end - start)) / (to - from) + "%" });
  const months: string[] = [];
  for (const d = new Date(from * 864e5); ;) {
    d.setUTCMonth(d.getUTCMonth() + 1, 1);
    if (d.getTime() / 864e5 >= to - 6) break;
    months.push(d.toISOString().slice(0, 10));
  }
  const step = Math.ceil(months.length / 5);
  return (
    <div className="timeline">
      <ul className="keys">
        <li>
          <i className="plan" />
          Plazo original
        </li>
        {rows.some((c) => c.extended) && (
          <li>
            <i className="extra" />
            Ampliación
          </li>
        )}
        {rows.some((c) => c.signed) && (
          <li>
            <i className="sign" />
            Firma registrada
          </li>
        )}
      </ul>
      {months.length > 0 && (
        <div className="timeline-axis note" aria-hidden="true">
          {months
            .filter((_, i) => i % step === 0)
            .map((m) => (
              <span key={m} style={{ left: at(days(m)) }}>
                {format(m, { month: "short" })}
              </span>
            ))}
        </div>
      )}
      {rows.map((c) => {
        const start = days(c.start!),
          end = days(c.end) + 1;
        return (
          <div key={c.id}>
            <b>{contractNames[c.id]}</b>
            <div className="note">
              {short(c.start!)} a {short(c.end)} · {end - start === 1 ? "1 día" : end - start + " días"}
              {c.extended && " · ampliado al " + short(c.extended)} ·{" "}
              {c.signed ? "firma del " + short(c.signed) : "sin fecha de firma"}
            </div>
            <div className="track" aria-hidden="true">
              <span className="plan" style={span(start, end)} />
              {c.extended && <span className="extra" style={span(end, days(c.extended) + 1)} />}
              {c.signed && <span className="sign" style={{ left: at(days(c.signed)) }} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
function Table({ block, sources }: Props<"table">) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {block.head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>
                  <Rich text={cell} sources={sources} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Company({ block, sources }: Props<"company">) {
  return (
    <>
      <h2>{block.name}</h2>
      <dl className="company">
        {block.rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>
              <Rich text={r.text} sources={sources} />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
function Traces({ block, sources }: Props<"traces">) {
  return (
    <ul className="traces">
      {block.items.map((i) => (
        <li key={i.ref + i.says}>
          <span className="match">{i.match}</span>
          <p>
            <Rich text={i.says} sources={sources} />
          </p>
          <Cite to={i.ref} sources={sources} />
        </li>
      ))}
    </ul>
  );
}
function Document({ block, sources }: Props<"document">) {
  return (
    <>
      <div className="document">
        <b>{block.title}</b>
        {block.quotes.map((q) => (
          <blockquote key={q}>
            <Rich text={q} sources={sources} />
          </blockquote>
        ))}
        <Cite to={block.ref} sources={sources} />
      </div>
      {block.reading && (
        <p className="document-reading">
          <Rich text={block.reading} sources={sources} />
        </p>
      )}
    </>
  );
}
const wide = new Set<Block["type"]>([
  "versus",
  "lanes",
  "calendar",
  "rfc",
  "digits",
  "traces",
  "strip",
  "table",
  "steps",
  "number",
  "document",
  "company",
]);
function View({ block, sources }: { block: Block; sources: Sources }) {
  switch (block.type) {
    case "text":
      return <Text block={block} sources={sources} />;
    case "number":
      return (
        <p className="number">
          <b>{block.value}</b>
          <span>
            <Rich text={block.text} sources={sources} />
          </span>
        </p>
      );
    case "quote":
      return (
        <blockquote className="said">
          <p>«{block.text}»</p>
          <footer>
            {block.who}. <Cite to={block.ref} sources={sources} />
          </footer>
        </blockquote>
      );
    case "questions":
      return (
        <>
          <h2>{block.title}</h2>
          <ul>
            {block.items.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </>
      );
    case "document":
      return <Document block={block} sources={sources} />;
    case "company":
      return <Company block={block} sources={sources} />;
  }
  return (
    <figure>
      {"title" in block && block.title && <figcaption>{block.title}</figcaption>}
      <Figure block={block} sources={sources} />
      {"note" in block && block.note && (
        <p className="note">
          <Rich text={block.note} sources={sources} />
        </p>
      )}
    </figure>
  );
}
function Figure({
  block,
  sources,
}: {
  block: Exclude<Block, { type: "text" | "number" | "quote" | "questions" | "document" | "company" }>;
  sources: Sources;
}) {
  switch (block.type) {
    case "rfc":
      return <Rfc block={block} sources={sources} />;
    case "versus":
      return <Versus block={block} sources={sources} />;
    case "lanes":
      return <Lanes block={block} sources={sources} />;
    case "calendar":
      return <Calendar block={block} sources={sources} />;
    case "digits":
      return <Digits block={block} sources={sources} />;
    case "strip":
      return <Strip block={block} sources={sources} />;
    case "hundred":
      return <Hundred block={block} sources={sources} />;
    case "bars":
      return <Bars items={block.items} />;
    case "steps":
      return <Steps block={block} sources={sources} />;
    case "receipt":
      return <Receipt block={block} sources={sources} />;
    case "schedule":
      return <Schedule block={block} sources={sources} />;
    case "table":
      return <Table block={block} sources={sources} />;
    case "traces":
      return <Traces block={block} sources={sources} />;
  }
}
export function Report({ page }: { page: PageInfo }) {
  const article = articles.find((a) => articlePath(a) === page.path)!;
  const { sources } = article;
  const shelf = articles.filter((a) => a.desk === article.desk);
  const index = shelf.indexOf(article);
  const desk = desks[article.desk];
  const rows = article.contracts.map((id) => files.get(id)!);
  const signed = (article.pending ?? []).map((id) => files.get(id)!).filter((c) => c.signed);
  const [opener, ...rest] = article.body[0].type === "text" ? [null, ...article.body] : article.body;
  return (
    <>
      <div className="cover" style={{ "--tone": tones[article.topic] } as React.CSSProperties}>
        <Header
          page={page}
          parents={desk === newsroom ? [newsroom] : [newsroom, desk]}
          tag={article.topic}
          title={article.headline}
          lead={article.lede}
        />
        <p className="byline">
          Miracalle · <time dateTime={article.date}>{day(article.date)}</time>
          {article.updated && article.updated !== article.date && (
            <>
              {" "}
              · Ampliada el <time dateTime={article.updated}>{day(article.updated)}</time>
            </>
          )}
        </p>
        {opener && (
          <div className={"opener opener-" + opener.type}>
            <View block={opener} sources={sources} />
          </div>
        )}
      </div>
      {signed.length > 0 && (
        <p className="update">
          <b>Actualización.</b> Compras MX ya registra la firma de{" "}
          {signed.map((c) => contractNames[c.id] + " (" + short(c.signed!) + ")").join(", ")}.
        </p>
      )}
      <article className="body">
        {rest.map(
          (block, i) =>
            block && (
              <section key={i} className={"part part-" + block.type + (wide.has(block.type) ? " wide" : "")}>
                <View block={block} sources={sources} />
              </section>
            ),
        )}
        {rows.length > 0 && (
          <section className="part">
            <details className="case-files" open={rows.length <= 5}>
              <summary>{rows.length === 1 ? "El expediente" : `Los ${rows.length} expedientes`}</summary>
              <ul>
                {rows.map((c) => (
                  <li key={c.id}>
                    <a href={c.url}>{contractNames[c.id]}</a> · <b>{pesos(c.amount)}</b>
                    <div className="note">{c.note}</div>
                  </li>
                ))}
              </ul>
              <p className="note">Importes {rows[0].tax ? "con" : "sin"} IVA.</p>
            </details>
          </section>
        )}
        <section className="part wide story-sources">
          <h2>Fuentes</h2>
          <ul>
            {Object.entries(sources).map(([k, { copy }]) => (
              <li key={k}>
                <Cite to={k} sources={sources} />
                {copy && (
                  <span className="cite">
                    {" "}
                    · <a href={copy}>copia</a>
                  </span>
                )}
              </li>
            ))}
            {rows.length > 0 && !rows[0].tax && !Object.values(sources).some((s) => s.url === compras) && (
              <li className="cite">
                <a href={compras}>Compras MX: datos abiertos de contratos</a>
              </li>
            )}
          </ul>
          <p className="note">
            {Object.values(sources).some((s) => s.copy) && "«Copia» abre la página guardada en archive.org. "}No hemos
            pedido la versión de las autoridades ni de las empresas.
          </p>
          <ReadMore page={help} label="Aclarar o corregir" />
        </section>
      </article>
      <section className="block">
        <h2>Más investigaciones</h2>
        <div className="three">
          {[1, 2, 3]
            .map((n) => shelf[(index + n) % shelf.length])
            .map((a) => (
              <Teaser key={a.slug} article={a} />
            ))}
        </div>
        <p className="note">
          <a href={desk.path}>Ver todas</a>
        </p>
      </section>
    </>
  );
}
