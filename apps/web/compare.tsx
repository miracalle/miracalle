"use client";
import { finishFilter } from "./keyboard";
import { MenuPicker, numbered } from "./menu-picker";
import { useState } from "react";
import {
  findAreas,
  byId,
  labels,
  topics,
  percent,
  interval,
  visits,
  sourceNote,
  archiveNote,
  format,
  areaLabel,
  ensu,
  locatel,
} from "@miracalle/contracts/places.ts";
import {
  neighborhoods,
  neighborhoodLabel,
  findNeighborhoods,
  compareHistory,
} from "@miracalle/contracts/neighborhood.ts";
import Icon from "./icon";

const options = findAreas("");
const names = new Map(neighborhoods.map((n, i) => [n, String(i)]));
export function Compare() {
  const [local, setLocal] = useState(false);
  const [cities, setCities] = useState(["toluca", "monterrey"]);
  const [hoods, setHoods] = useState(["", ""]);
  const [priority, setPriority] = useState(1);
  const [year, setYear] = useState("2022");
  const [query, setQuery] = useState(["", ""]);
  const [x, y] = hoods.map((h) => (h ? neighborhoods[Number(h)] : undefined));
  const selected = cities.map((id) => byId.get(id)!);
  const pair = local ? hoods : cities;
  const setPair = local ? setHoods : setCities;
  return (
    <section className="tool">
      <div className="switch">
        <button aria-pressed={!local} onClick={() => setLocal(false)}>
          Áreas urbanas
        </button>
        <button aria-pressed={local} onClick={() => setLocal(true)}>
          Colonias de CDMX
        </button>
      </div>
      <p>
        <a className="arrow" href="/comparar/municipios">
          Comparar municipios con el Censo 2020 <Icon name="arrow" size={18} />
        </a>
      </p>
      <p>
        {local
          ? archiveNote
          : "Porcentaje de adultos que mencionaron cada problema en septiembre de 2026. Elige un tema para ponerlo primero y revisa los intervalos de confianza antes de interpretar una diferencia."}
      </p>
      <div className="selectors">
        {pair.map((id, i) => {
          const side = i ? "B" : "A";
          const current = local && id ? neighborhoods[Number(id)] : null;
          const matches = local ? findNeighborhoods(query[i]) : [];
          return (
            <div key={side} className="field">
              {local && (
                <label>
                  Busca la colonia {side}
                  <input
                    type="search"
                    autoCorrect="off"
                    autoComplete="off"
                    enterKeyHint="done"
                    onKeyDown={finishFilter}
                    placeholder="Escribe un nombre"
                    value={query[i]}
                    onChange={(e) => setQuery(query.map((q, k) => (i === k ? e.target.value : q)))}
                  />
                </label>
              )}
              <label>
                {local ? "Colonia" : "Área urbana"} {side}
                <select
                  value={id}
                  onChange={(e) => {
                    setPair(pair.map((v, j) => (j === i ? e.target.value : v)));
                    setQuery(query.map((q, k) => (i === k ? "" : q)));
                  }}
                >
                  {local ? (
                    <>
                      <option value="">Elige una colonia</option>
                      {current && !matches.includes(current) && (
                        <option value={id}>{neighborhoodLabel(current)}</option>
                      )}
                      {matches
                        .filter((n) => names.get(n) !== pair[1 - i])
                        .map((n) => (
                          <option value={names.get(n)} key={names.get(n)}>
                            {neighborhoodLabel(n)}
                          </option>
                        ))}
                    </>
                  ) : (
                    options
                      .filter((a) => a.id !== pair[1 - i])
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {areaLabel(a)}
                        </option>
                      ))
                  )}
                </select>
              </label>
              {local && !matches.length && <span role="status">Sin resultados. Prueba con otro nombre.</span>}
            </div>
          );
        })}
        {local ? (
          <label>
            Año
            <MenuPicker
              label="Año"
              value={year}
              options={["2022", "2021", "2020", "2019"].map((y) => [y, y] as const)}
              choose={setYear}
            />
          </label>
        ) : (
          <label>
            Mi prioridad
            <MenuPicker label="Mi prioridad" value={priority} options={numbered(labels)} choose={setPriority} />
          </label>
        )}
      </div>
      {local ? (
        <div>
          {x && y ? (
            <div className="table-wrap">
              <table>
                <caption>Solicitudes de Locatel en {year}</caption>
                <thead>
                  <tr>
                    <th>Tema</th>
                    <th>{neighborhoodLabel(x)}</th>
                    <th>{neighborhoodLabel(y)}</th>
                  </tr>
                </thead>
                <tbody>
                  {compareHistory(x, y, year).map((r) => (
                    <tr key={r.key}>
                      <th scope="row">{r.label}</th>
                      {[r.a, r.b].map((n, i) => (
                        <td key={i}>{n === undefined ? "Sin dato" : format(n)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="callout">Selecciona dos colonias para ver las solicitudes por tema.</p>
          )}
          <p>
            Las etiquetas de colonia son las del archivo original. La participación, el tamaño de las zonas y la
            cobertura cambian. No se puede deducir qué colonia tiene mejores servicios.
          </p>
          <p className="note">
            En 2019 la serie empieza en junio. Faltan siete días en agosto de 2020.{" "}
            <a href={locatel}>ADIP, Ciudad de México · Locatel</a>. Agregaciones de Miracalle,{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.{" "}
            <a href="/datos/locatel-cdmx">Ver archivo completo de ocho temas</a>.
          </p>
        </div>
      ) : (
        <>
          <div className="pair-grid">
            {[priority, ...labels.map((_, i) => i).filter((i) => i !== priority)].map((i) => (
              <article key={i} className="panel">
                <h2>{topics[i]}</h2>
                {selected.map((a) => {
                  const m = a.metrics[i];
                  return (
                    <div key={a.id} className="reading">
                      <div className="split">
                        <a href={a.path}>{a.name}</a>
                        <b>{m.precision === "baja" ? "Sin comparar" : percent(m.value)}</b>
                      </div>
                      {m.precision !== "baja" && (
                        <div className="bar">
                          <span style={{ width: m.value + "%" }} />
                        </div>
                      )}
                      <span className="note">
                        {m.precision === "baja"
                          ? "Precisión baja"
                          : "Intervalo al 90 % de " + interval(m) + " · Precisión " + m.precision}
                      </span>
                    </div>
                  );
                })}
                <p>
                  <b>En tu visita</b> · {visits[i]}
                </p>
              </article>
            ))}
          </div>
          <p className="note">
            {sourceNote} <a href={ensu}>Ver publicación</a>.
          </p>
        </>
      )}
      <p className="note inline">
        <Icon name="shield" size={18} />
        Las selecciones se quedan en esta página y no aparecen en la URL.
      </p>
    </section>
  );
}
