import { regions, ofRegion, regionPath } from "@miracalle/contracts/urban.ts";
import { servicePath } from "@miracalle/contracts/services.ts";
import { articles } from "./articles";
import { Bars, Teaser, day, pesos, ways } from "./article";
import { Header, ReadMore } from "./components";
import { contracts, newsroom, watch, metepec, help, townPages, type PageInfo } from "./site";
import { detailed, headline, millions, record, signals, source, stateOf, townPath, towns, type Town } from "./towns";

const total = towns.reduce((n, t) => n + t.contracts.length, 0);
const amount = towns.reduce((n, t) => n + t.total, 0);
const bidding = towns.reduce((n, t) => n + t.licitacion, 0);
const number = (n: number) => n.toLocaleString("es-MX");
const summary = (t: Town) =>
  (t.contracts.length === 1 ? "1 contrato" : t.contracts.length + " contratos") + " · " + millions(t.total);

function Scope() {
  return (
    <p className="note">
      Compras MX solo reúne los contratos que cada ayuntamiento registró en la plataforma federal. Faltan los que pagó y
      publicó por su cuenta, y los de organismos aparte, como los de agua. Consulta del 25 de diciembre de 2026.
    </p>
  );
}
function Ranking({ title, note, by }: { title: string; note: string; by: "near" | "after" | "december" }) {
  const items = [...detailed]
    .sort((a, b) => b[by] - a[by])
    .slice(0, 5)
    .map((t) => ({ label: `${t.name}, ${stateOf(t).name}`, value: t[by], display: number(t[by]), url: townPath(t) }));
  return (
    <section className="panel">
      <h2>{title}</h2>
      <p className="note">{note}</p>
      <Bars items={items} />
    </section>
  );
}
export function ContractDirectory() {
  return (
    <>
      <Header page={contracts} parents={[newsroom]} tag="Contratos" items={townPages} />
      <div className="facts figures">
        <div>
          <b>{towns.length}</b>municipios con contratos registrados
        </div>
        <div>
          <b>{number(total)}</b>contratos, {number(bidding)} por licitación pública
        </div>
        <div>
          <b>{millions(amount)}</b>adjudicados, sin IVA
        </div>
      </div>
      <Scope />
      <div className="three">
        <Ranking
          title="Al borde del tope"
          note="Obras directas que costaron entre 95% y 100% del tope más bajo por monto."
          by="near"
        />
        <Ranking
          title="Publicados tarde"
          note="Contratos que aparecieron cuando su plazo ya había vencido."
          by="after"
        />
        <Ranking
          title="Obra de diciembre"
          note="Obras de 2024 y 2025 adjudicadas en el último mes del año."
          by="december"
        />
      </div>
      <section className="block">
        <h2>Busca tu municipio</h2>
        <div className="states">
          {regions
            .map((r) => ({ r, rows: towns.filter((t) => stateOf(t) === r) }))
            .filter((s) => s.rows.length > 0)
            .map(({ r, rows }) => (
              <details key={r.code} id={r.slug}>
                <summary>
                  {r.name} ({rows.length})
                </summary>
                <ul>
                  {rows.map((t) => (
                    <li key={t.code}>
                      {detailed.includes(t) ? <a href={townPath(t)}>{t.name}</a> : t.name}
                      <div className="note">{summary(t)}</div>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
        </div>
      </section>
      <div className="links">
        <ReadMore page={newsroom} />
        <ReadMore page={watch} />
        <ReadMore page={metepec} />
      </div>
    </>
  );
}
export function TownContracts({ town, page }: { town: Town; page: PageInfo }) {
  const region = stateOf(town);
  const ids = new Set(town.contracts.map((c) => c.id));
  const related = articles.filter((a) => a.contracts.some((id) => ids.has(id))).slice(0, 3);
  const found = signals(town).filter((s) => s.show);
  return (
    <>
      <Header
        page={page}
        parents={[newsroom, contracts]}
        tag={town.name}
        title={headline(town)}
        lead={`${town.contracts.length} contratos del Ayuntamiento de ${town.name}, ${region.name}, en Compras MX de 2024 a 2026.`}
      />
      <div className="facts figures">
        <div>
          <b>{millions(town.total)}</b>adjudicados, sin IVA
        </div>
        <div>
          <b>
            {town.licitacion} de {town.contracts.length}
          </b>
          por licitación pública
        </div>
        <div>
          <b>{town.works}</b>
          {town.works === 1 ? "contrato de obra" : "contratos de obra"}
        </div>
      </div>
      <div className="columns">
        <div className="prose">
          {found.length > 0 && (
            <>
              <h2>Qué dicen las fechas y los montos</h2>
              <ul>
                {found.map((s) => (
                  <li key={s.text}>{s.text}</li>
                ))}
              </ul>
            </>
          )}
          <figure className="panel">
            <figcaption>Cómo se adjudicaron</figcaption>
            <Bars
              items={(["licitacion", "invitacion", "directa"] as const).map((w) => ({
                label: ways[w],
                value: town[w],
                display: number(town[w]),
              }))}
            />
          </figure>
          <h2>Los {town.contracts.length} contratos</h2>
          <ul className="case-list">
            {[...town.contracts]
              .sort((a, b) => b.amount - a.amount)
              .map((c) => (
                <li key={c.id}>
                  <a href={record(c)}>{c.title.trim()}</a> · <b>{pesos(c.amount)}</b>
                  <div className="note">
                    {ways[c.way]}
                    {c.award && ", adjudicada el " + day(c.award)}.{" "}
                    {c.start ? `Plazo del ${day(c.start)} al ${day(c.extended ?? c.end)}.` : ""}
                  </div>
                </li>
              ))}
          </ul>
        </div>
        <aside className="story-side">
          <section>
            <h2>Lo que no sabemos</h2>
            <p>
              Una fecha puede estar mal capturada y un precio cercano al tope no prueba una falta. No hemos pedido la
              versión del Ayuntamiento.
            </p>
            <Scope />
            <ReadMore page={help} label="Aclarar o corregir" />
          </section>
          <section>
            <h2>Fuentes</h2>
            <ul>
              <li>
                <a href={source}>Compras MX: datos abiertos de contratos</a>
              </li>
            </ul>
          </section>
          <section>
            <h2>Más {ofRegion(region)}</h2>
            <ul>
              <li>
                <a href={contracts.path + "#" + region.slug}>Contratos de otros municipios</a>
              </li>
              <li>
                <a href={regionPath(region)}>Banquetas y rampas</a>
              </li>
              <li>
                <a href={servicePath(region)}>Alumbrado, fugas y pipas</a>
              </li>
            </ul>
          </section>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="block">
          <h2>Investigaciones</h2>
          <div className="three">
            {related.map((a) => (
              <Teaser key={a.slug} article={a} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
