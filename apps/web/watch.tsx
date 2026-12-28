import tolucaNews from "../../packages/data/toluca/news.json";
import tolucaContracts from "../../packages/data/toluca/contracts.json";
import tolucaTransfers from "../../packages/data/toluca/transfers.json";
import metepecNews from "../../packages/data/metepec/news.json";
import metepecContracts from "../../packages/data/metepec/contracts.json";
import metepecTransfers from "../../packages/data/metepec/transfers.json";
import { newsroom, watch, metepec, contracts, toluca, rain, desks, reportage, articlePath } from "./site";
import { Header, ReadMore } from "./components";
import { articles, deskNames, type Article, type Bar } from "./articles";
import { Bars, Teaser, day } from "./article";
import { millions, towns } from "./towns";

type Story = {
  id: string;
  date: string;
  kind: string;
  title: string;
  text: string[];
  chart: string;
  items: Bar[];
  links: { label: string; url: string }[];
  source: string;
};
type Amounts = { contracts: { amount: number }[] };
const books: Record<"toluca" | "metepec", { news: Story[]; portal: Amounts; federal: Amounts }> = {
  toluca: { news: tolucaNews, portal: tolucaContracts, federal: tolucaTransfers },
  metepec: { news: metepecNews, portal: metepecContracts, federal: metepecTransfers },
};
const kinds: Record<string, string> = { cabildo: "Cabildo", contratos: "Contratos", pregunta: "Pregunta abierta" };
const total = (d: Amounts) => millions(d.contracts.reduce((n, c) => n + c.amount, 0));
const link = (s: Story) =>
  s.kind === "cabildo"
    ? "Ver la grabación oficial"
    : s.id.startsWith("aportaciones")
      ? "Consultar Transparencia Presupuestaria"
      : "Consultar Compras MX";

function Front({ article }: { article: Article }) {
  return (
    <a className="front" href={articlePath(article)}>
      <span className="front-mark">{article.mark}</span>
      <span>
        <span className="eyebrow">{article.topic}</span>
        <h2>{article.headline}</h2>
        <p>{article.lede}</p>
      </span>
    </a>
  );
}
export function Newsroom() {
  const shelf = (desk: Article["desk"]) => articles.filter((a) => a.desk === desk);
  const [lead, ...rest] = shelf("mexico");
  const local = [
    { page: watch, desk: "toluca" },
    { page: metepec, desk: "metepec" },
  ] as const;
  return (
    <>
      <Header page={newsroom} tag="Investigaciones" items={reportage} />
      <Front article={lead} />
      <div className="three front-grid">
        {rest.map((a) => (
          <Teaser key={a.slug} article={a} />
        ))}
      </div>
      {local.map(({ page, desk }) => (
        <section className="block" key={desk}>
          <h2>{deskNames[desk]}</h2>
          <div className="three">
            {shelf(desk)
              .slice(0, 3)
              .map((a) => (
                <Teaser key={a.slug} article={a} />
              ))}
          </div>
          <div className="links">
            <ReadMore page={page} label={`Las ${shelf(desk).length} investigaciones de ${deskNames[desk]}`} />
          </div>
        </section>
      ))}
      <section className="block">
        <h2>¿Qué contrató tu municipio?</h2>
        <p>{towns.length} municipios registraron contratos en Compras MX entre 2024 y 2026.</p>
        <div className="links">
          <ReadMore page={contracts} />
          <ReadMore page={rain} />
        </div>
      </section>
    </>
  );
}
export function Watch({ desk }: { desk: keyof typeof books }) {
  const { news, portal, federal } = books[desk];
  const [lead, ...rest] = articles.filter((a) => a.desk === desk);
  return (
    <>
      <Header
        page={desks[desk]}
        parents={[newsroom]}
        tag={deskNames[desk]}
        items={reportage.filter((p) => p.path.startsWith(desks[desk].path + "/"))}
      />
      <Front article={lead} />
      <div className="three front-grid">
        {rest.map((a) => (
          <Teaser key={a.slug} article={a} />
        ))}
      </div>
      <section className="block">
        <h2>Contratos y sesiones de Cabildo</h2>
        <div className="facts figures">
          <div>
            <b>{total(portal)}</b>sin IVA en{" "}
            {portal.contracts.length === 1 ? "un contrato" : portal.contracts.length + " contratos"} de Compras MX desde
            2024
          </div>
          <div>
            <b>{total(federal)}</b>con IVA en {federal.contracts.length} contratos con fondos federales desde 2016
          </div>
          <div>
            <b>{news.filter((s) => s.kind === "cabildo").length}</b>sesiones de Cabildo revisadas
          </div>
        </div>
        <div className="columns">
          <div className="publication-list">
            {news.map((story) => (
              <article key={story.id} id={story.id}>
                <time dateTime={story.date}>
                  {day(story.date)} · {kinds[story.kind]}
                </time>
                <h2>{story.title}</h2>
                {story.text.map((t) => (
                  <p key={t}>{t}</p>
                ))}
                {story.items.length > 0 && (
                  <details>
                    <summary>
                      {story.chart} ({story.items.length})
                    </summary>
                    <Bars items={story.items} />
                  </details>
                )}
                {story.links.length > 0 && (
                  <details>
                    <summary>Votaciones en la grabación ({story.links.length})</summary>
                    <ul>
                      {story.links.map((l) => (
                        <li key={l.url}>
                          <a href={l.url}>{l.label}</a>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <a href={story.source}>{link(story)}</a>
              </article>
            ))}
          </div>
          <aside>
            <ReadMore page={contracts} />
            {desk === "toluca" ? (
              <>
                <ReadMore page={toluca} />
                <ReadMore page={metepec} />
              </>
            ) : (
              <ReadMore page={watch} />
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
