"use client";
import { MenuPicker, numbered } from "./menu-picker";
import { estimate, issue, asymmetric, periodName, released } from "@miracalle/contracts/surveys.ts";
import { SurveyTimeline, TrendLink } from "./periods";
import { nationalLink, initialCountry, readNational } from "@miracalle/contracts/map-links.ts";
import { CopyMap, useMapView } from "./map-share";
import {
  colorAt,
  country,
  points,
  pointSource,
  scales,
  stops,
  viewport,
  type Place,
} from "@miracalle/contracts/national.ts";
import { palette } from "@miracalle/contracts/map.ts";
import { labels, topics, areaLabel, percent, interval, findAreas } from "@miracalle/contracts/places.ts";
import Icon from "./icon";

const ordered = findAreas("");
export function CountryMap() {
  const [selection, set] = useMapView(initialCountry, readNational);
  const { topic, id, zoom, period } = selection;
  const setZoom = (zoom: number) => set({ ...selection, zoom });
  const place = points.find((p) => p.id === id)!;
  const { area } = place;
  const score = estimate(area, topic, period);
  const { view, groups, r } = viewport(zoom, place.point);
  function focus(point: Place, multiple: boolean) {
    set({ ...selection, id: point.id, zoom: multiple ? Math.min(scales.length - 1, zoom + 1) : zoom });
  }
  return (
    <div className="atlas">
      <div className="map-controls">
        <div className="switch">
          <button onClick={() => setZoom(0)} disabled={!zoom}>
            Todo México
          </button>
          <button onClick={() => setZoom(zoom - 1)} disabled={!zoom} aria-label="Alejar mapa">
            −
          </button>
          <button onClick={() => setZoom(zoom + 1)} disabled={zoom === scales.length - 1} aria-label="Acercar mapa">
            +
          </button>
        </div>
        <label>
          Tema
          <MenuPicker
            label="Tema"
            value={topic}
            options={numbered(labels)}
            choose={(topic) => set({ ...selection, topic })}
          />
        </label>
      </div>
      <SurveyTimeline area={area} topic={topic} period={period} choose={(period) => set({ ...selection, period })} />
      <div className="map-layout national">
        <div className="map-surface">
          <svg role="group" aria-label={"México · " + labels[topic]} viewBox={view} className="country">
            {country.vectors.map((shape) => (
              <path
                key={shape.code}
                d={shape.path}
                fill="#fffdf3"
                stroke="#a7b1b8"
                strokeWidth={r / 7}
                fillRule="evenodd"
              />
            ))}
            {groups.map((g) => {
              const group = g.places.length > 1;
              const active = g.places.includes(place);
              const p = active ? place : g.places[0];
              const metric = estimate(p.area, topic, period);
              const label = group
                ? "Acercar a " + g.places.length + " zonas, entre ellas " + p.area.name
                : p.area.name + " · " + (metric.precision === "baja" ? "Precisión baja" : percent(metric.value));
              return (
                <g
                  key={p.id}
                  tabIndex={0}
                  role="button"
                  aria-label={label}
                  aria-pressed={active}
                  onClick={() => focus(p, group)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      focus(p, group);
                    }
                  }}
                >
                  <title>{label}</title>
                  {active && (
                    <circle cx={g.x} cy={g.y} r={r * 1.42} stroke="#183dc7" strokeWidth={r * 0.24} fill="none" />
                  )}
                  <circle
                    cx={g.x}
                    cy={g.y}
                    r={r * (group ? 1.11 : 1)}
                    fill={group ? "#171f42" : colorAt(p, topic, period)}
                    stroke={group ? "white" : "#4f4156"}
                    strokeWidth={r * (group ? 0.15 : 0.095)}
                  />
                  {group && (
                    <text x={g.x} y={g.y} fontSize={r * 1.18} fill="white">
                      {g.places.length}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="legend">
            <b>Adultos que lo mencionaron (%)</b>
            <div>
              {stops.map((stop, i) => (
                <span key={stop}>
                  <i style={{ backgroundColor: palette[i] }} />
                  {stop}
                  {i === stops.length - 1 ? "+" : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="map-side">
          <label>
            Área urbana
            <select value={id} onChange={(e) => set({ ...selection, id: e.target.value })}>
              {ordered.map((a) => (
                <option key={a.id} value={a.id}>
                  {areaLabel(a)}
                </option>
              ))}
            </select>
          </label>
          <div aria-live="polite" aria-atomic="true">
            {score.precision === "baja" ? (
              <p>El punto gris corresponde a una estimación de baja precisión, excluida de la comparación.</p>
            ) : (
              <>
                <div className="figure">{percent(score.value)}</div>
                <p>
                  de adultos en {area.name} mencionó <b>{topics[topic].toLowerCase()}</b> en {periodName(period)}.
                </p>
                <p className="note">
                  Intervalo al 90 % de {interval(score)}. Precisión {score.precision}.{" "}
                  {asymmetric(area, topic, period) && "INEGI señala un intervalo asimétrico. "}
                  <TrendLink area={area} topic={topic} />
                </p>
              </>
            )}
            <a className="arrow" href={area.path}>
              Explorar {area.name}
              <Icon name="arrow" size={18} />
            </a>
            <p className="note">
              Ubicación de referencia · <a href={pointSource(place)}>{place.name}, INEGI</a>.
            </p>
          </div>
          <CopyMap path={nationalLink(selection)} />
        </div>
      </div>
      <p className="note">
        Los círculos con número agrupan zonas cercanas. Tócalos para acercar el mapa. Cada punto individual representa
        una estimación de la ENSU, no una ubicación precisa del problema. Puedes elegir el área por nombre.
      </p>
      <p className="note">
        <a href={issue(period).url}>
          INEGI · ENSU de {periodName(period)}, publicada el {released(period)}
        </a>
        . Miracalle simplificó el <a href={country.source}>Marco Geoestadístico de diciembre de 2025</a> y usó
        localidades de referencia del{" "}
        <a href="https://www.inegi.org.mx/servicios/catalogounico/">Catálogo Único de Claves Geoestadísticas</a> y
        puntos interiores de las alcaldías. Consulta la <a href="/fuentes">metodología</a>.
      </p>
      <div className="table-wrap">
        <table>
          <caption>
            {topics[topic]} en las 91 áreas urbanas · {periodName(period)}
          </caption>
          <thead>
            <tr>
              <th>Área urbana</th>
              <th>Porcentaje</th>
              <th>Intervalo al 90 %</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((a) => {
              const m = estimate(a, topic, period);
              return (
                <tr key={a.id}>
                  <th scope="row">
                    <a href={a.path}>{a.name}</a>
                    <small>{a.state}</small>
                  </th>
                  <td>{m.precision === "baja" ? "Precisión baja" : percent(m.value)}</td>
                  <td>
                    {interval(m)}
                    {asymmetric(a, topic, period) && " (asimétrico)"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
