"use client";
import { MenuPicker, numbered } from "./menu-picker";
import { issue, estimate, periodName, released } from "@miracalle/contracts/surveys.ts";
import { SurveyTimeline, TrendLink } from "./periods";
import { useState } from "react";
import { districtLink, readDistrict, initialDistrict } from "@miracalle/contracts/map-links.ts";
import { CopyMap, useMapView } from "./map-share";
import { districtMap, districts, archiveTopics, mapAbbr, palette } from "@miracalle/contracts/map.ts";
import { labels, topics, interval, counts, locatel, format } from "@miracalle/contracts/places.ts";
import Icon from "./icon";

export function MapPanel({ full = false }: { full?: boolean }) {
  const [view, set, panel] = useMapView(initialDistrict, readDistrict);
  const { archive, topic, code, period } = view;
  const select = (code: string) => set({ ...view, code });
  const [preview, hover] = useState("");
  const { entries, stops, missing } = districtMap(topic, archive, period);
  const active = entries.find((r) => r.code === (preview || code))!;
  const { area } = active;
  const metric = estimate(area, topic, period);
  const choices = archive ? archiveTopics.map((t) => counts[t]) : labels;
  return (
    <div className="atlas" ref={panel}>
      <div className="map-controls">
        <div className="switch" aria-label="Fuente de los datos" role="group">
          <button
            aria-pressed={!archive}
            onClick={() => {
              if (archive) set({ ...view, archive: false, topic: 1 });
            }}
          >
            ENSU · 2025–26
          </button>
          <button
            aria-pressed={archive}
            onClick={() => {
              if (!archive) set({ ...view, archive: true, topic: 1 });
            }}
          >
            Solicitudes · 2019–22
          </button>
        </div>
        <label>
          Tema
          <MenuPicker
            label="Tema"
            value={topic}
            options={numbered(choices)}
            choose={(topic) => set({ ...view, topic })}
          />
        </label>
      </div>
      {!archive && (
        <SurveyTimeline area={area} topic={topic} period={period} choose={(period) => set({ ...view, period })} />
      )}
      <div className="map-layout">
        <div className="map-surface">
          <span className="compass" aria-hidden="true">
            N<span>↑</span>
          </span>
          <svg
            aria-label={"Mapa de CDMX por alcaldía · " + choices[topic]}
            role="group"
            className="geography"
            viewBox={districts.view}
            onPointerLeave={() => hover("")}
          >
            {entries.map((row) => (
              <g
                key={row.code}
                role="button"
                tabIndex={0}
                aria-label={mapAbbr(row.area) + " · " + row.area.name + ", " + row.display}
                aria-pressed={code === row.code}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") hover(row.code);
                }}
                onClick={() => {
                  select(row.code);
                  hover("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select(row.code);
                    hover("");
                  }
                }}
              >
                <path fill={palette[row.level]} d={row.path} fillRule="evenodd" />
                <text x={row.point[0]} y={row.point[1]} fill={row.level > 2 ? "white" : "#151c40"}>
                  {mapAbbr(row.area)}
                </text>
              </g>
            ))}
            <path className="outline" d={active.path} fill="none" />
          </svg>
          <div className="legend">
            <b>{archive ? "Solicitudes registradas" : "Adultos que lo mencionaron (%)"}</b>
            <div>
              {stops.map((stop, i) => (
                <span key={stop}>
                  <i style={{ backgroundColor: palette[i] }} />
                  {format(stop)}
                  {i === stops.length - 1 ? "+" : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="map-side">
          <label>
            Alcaldía
            <MenuPicker
              label="Alcaldía"
              value={active.code}
              options={[...entries]
                .sort((a, b) => a.area.name.localeCompare(b.area.name, "es"))
                .map((row) => [row.code, row.area.name] as const)}
              choose={(code) => {
                hover("");
                select(code);
              }}
            />
          </label>
          <div aria-live="polite" aria-atomic="true">
            <div className="figure">{active.display}</div>
            <p>
              {archive ? (
                <>
                  solicitudes por <b>{choices[topic].toLowerCase()}</b> asignadas a {area.name} entre junio de 2019 y
                  diciembre de 2022.
                </>
              ) : (
                <>
                  de adultos en {area.name} mencionó <b>{topics[topic].toLowerCase()}</b> en {periodName(period)}.
                </>
              )}
            </p>
            <p className="note">
              {archive ? (
                <>
                  En este tema, el {missing} de las solicitudes de la ciudad quedó sin alcaldía. El volumen depende
                  también del tamaño de la población y de quién reporta.
                </>
              ) : (
                <>
                  Intervalo al 90 % de {interval(metric)}. Precisión {metric.precision}.{" "}
                  <TrendLink area={area} topic={topic} />
                </>
              )}
            </p>
            <a className="arrow" href={area.path}>
              Explorar {area.name} <Icon name="arrow" size={18} />
            </a>
          </div>
          <CopyMap path={districtLink(view)} />
        </div>
      </div>
      <p className="note">
        {archive ? (
          <>
            <a href={locatel}>ADIP, Gobierno de CDMX · Archivo *0311</a>. Conteos de Miracalle,{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.{" "}
            <a href="/datos/locatel-cdmx">Ver cobertura y faltantes</a>.
          </>
        ) : (
          <>
            <a href={issue(period).url}>
              INEGI · ENSU de {periodName(period)}, publicada el {released(period)}
            </a>
            . Cuadro 9.5. La escala se mantiene entre trimestres.{" "}
          </>
        )}{" "}
        Límites simplificados del <a href={districts.source}>Marco Geoestadístico de INEGI, diciembre de 2025</a>. El
        color cambia de escala con cada tema.
      </p>
      {full && (
        <div className="table-wrap">
          <table>
            <caption>
              {choices[topic]} en las 16 alcaldías de CDMX · {archive ? "2019 a 2022" : periodName(period)}
            </caption>
            <thead>
              <tr>
                <th>Alcaldía</th>
                <th>{archive ? "Solicitudes" : "Porcentaje"}</th>
                {!archive && <th>Intervalo al 90 %</th>}
              </tr>
            </thead>
            <tbody>
              {[...entries]
                .sort((a, b) => b.value - a.value)
                .map((row) => (
                  <tr key={row.code}>
                    <th scope="row">
                      <a href={row.area.path}>{row.area.name}</a>
                    </th>
                    <td>
                      <i className="swatch" style={{ background: palette[row.level] }} />
                      {row.display}
                    </td>
                    {!archive && <td>{interval(estimate(row.area, topic, period))}</td>}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
