"use client";
import { MenuPicker, numbered } from "./menu-picker";
import { byId, labels, topics, findAreas, percent, interval, areaLabel } from "@miracalle/contracts/places.ts";
import {
  asymmetric,
  estimate,
  issue,
  periodName,
  periods,
  released,
  seriesNote,
} from "@miracalle/contracts/surveys.ts";
import { initialTrend, readTrend, trendLink, districtLink, nationalLink } from "@miracalle/contracts/map-links.ts";
import { CopyMap, useMapView } from "./map-share";
import Icon from "./icon";

const sorted = findAreas("");
const total = "Conjunto de áreas urbanas";
export function Trends() {
  const [selection, set] = useMapView(initialTrend, readTrend);
  const { id, topic } = selection;
  const area = byId.get(id);
  const label = area?.name ?? total;
  return (
    <section className="trend">
      <div className="selectors">
        <label>
          Zona
          <select value={id} onChange={(e) => set({ id: e.target.value, topic })}>
            <option value="total">{total}</option>
            {sorted.map((a) => (
              <option key={a.id} value={a.id}>
                {areaLabel(a)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Servicio
          <MenuPicker
            label="Servicio"
            value={topic}
            options={numbered(labels)}
            choose={(topic) => set({ id, topic })}
          />
        </label>
      </div>
      <div className="trend-panel">
        <div className="trend-intro" aria-live="polite">
          <div className="eyebrow">{label}</div>
          <h2>{topics[topic]}</h2>
          <p>
            Porcentaje de adultos que mencionó el problema. La marca azul indica la estimación y la línea más clara, su
            intervalo de confianza al 90 %.
          </p>
        </div>
        <div className="trend-axis" aria-hidden="true">
          {[0, 25, 50, 75, 100].map((v) => (
            <span key={v} style={{ left: v + "%" }}>
              {v} %
            </span>
          ))}
        </div>
        {periods.map((p) => {
          const metric = estimate(area, topic, p);
          const { value, low, high, precision } = metric;
          const visible = precision !== "baja";
          const map =
            area &&
            (area.district
              ? districtLink({ code: area.district, archive: false, topic, period: p })
              : nationalLink({ id, topic, period: p, zoom: 1 }));
          return (
            <div key={p} className="trend-row">
              <div className="trend-date">
                <b>{periodName(p)}</b>
                <a href={issue(p).url}>INEGI · {released(p)}</a>
              </div>
              <div className="trend-line" aria-hidden="true">
                {visible && (
                  <>
                    <i style={{ left: low + "%", width: high - low + "%" }} />
                    <span style={{ left: value + "%" }} />
                  </>
                )}
              </div>
              <div className="trend-point">
                <b>{visible ? percent(value) : "Precisión baja"}</b>
                <span>{visible ? "De " + interval(metric) : "Fuera de comparación"}</span>
                {asymmetric(area, topic, p) && <span>Asimétrico</span>}
                {visible && precision === "moderada" && <span>Precisión moderada</span>}
              </div>
              {map && (
                <a className="trend-map" href={map} aria-label={"Mapa de " + label + " de " + periodName(p)}>
                  Mapa <Icon name="arrow" size={17} />
                </a>
              )}
            </div>
          );
        })}
        <div className="trend-foot">
          <p className="note">
            {seriesNote}{" "}
            {!area && "El total es la estimación que publicó el INEGI para el conjunto de zonas encuestadas."}
          </p>
          <CopyMap path={trendLink(selection)} />
        </div>
      </div>
    </section>
  );
}
