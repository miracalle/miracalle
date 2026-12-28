"use client";
import { MenuPicker } from "./menu-picker";
import { useState } from "react";
import { counts, format } from "@miracalle/contracts/places.ts";
import { palette } from "@miracalle/contracts/map.ts";
import {
  type GridTopic,
  gridTopics,
  gridStops,
  grid,
  initialGrid,
  gridBoroughs,
  gridView,
  gridLink,
  readGrid,
  visibleGrid,
  cellLabel,
  center,
  gridColor,
  coverage,
} from "@miracalle/contracts/grid.ts";
import { CopyMap, useMapView } from "./map-share";
import Icon from "./icon";

export function ServiceGrid() {
  const [table, showTable] = useState(false);
  const [view, set, panel] = useMapView(initialGrid, readGrid);
  const { district, topic } = view;
  const city = district === "todas";
  const shapes = gridBoroughs.filter((b) => city || b.code === district);
  const { rows, selected, index, total } = visibleGrid(view);
  const move = (step: number) => set({ ...view, cell: rows[(index + step + rows.length) % rows.length].id });
  return (
    <div className="atlas" ref={panel}>
      <div className="grid-pickers">
        <label>
          Servicio
          <MenuPicker
            label="Servicio"
            value={topic}
            options={gridTopics.map((t) => [t, counts[t]] as const)}
            choose={(topic) => set({ district, topic })}
          />
        </label>
        <label>
          Acercar a una alcaldía
          <MenuPicker
            label="Acercar a una alcaldía"
            value={district}
            options={[["todas", "Toda la CDMX"], ...gridBoroughs.map((b) => [b.code, b.area.name] as const)]}
            choose={(district) => set({ district, topic })}
          />
        </label>
      </div>
      <div className="map-layout service-grid">
        <div className="map-surface">
          <span className="compass" aria-hidden="true">
            N<span>↑</span>
          </span>
          <svg
            className="grid-geometry"
            role="img"
            viewBox={gridView(district)}
            aria-label={counts[topic] + " en " + rows.length + " zonas. Usa la lista para recorrerlas."}
          >
            <defs>
              {shapes.map((b) => (
                <clipPath id={"area-" + b.code} key={b.code}>
                  <path d={b.path} fillRule="evenodd" clipRule="evenodd" />
                </clipPath>
              ))}
            </defs>
            {shapes.map((b) => (
              <path
                key={b.code}
                d={b.path}
                fill="#ffffff"
                fillRule="evenodd"
                stroke="#7987a4"
                strokeWidth={city ? 1.7 : 0.65}
              />
            ))}
            {rows.map((cell) => (
              <rect
                key={cell.id}
                clipPath={"url(#area-" + cell.code + ")"}
                x={cell.x - grid.width / 2}
                y={cell.y - grid.height / 2}
                width={grid.width}
                height={grid.height}
                fill={gridColor(cell.value)}
                stroke="#ffffff"
                strokeWidth={city ? 0.75 : 0.45}
                onClick={() => set({ district: cell.code, topic, cell: cell.id })}
              >
                <title>{cellLabel(cell) + " · " + format(cell.value) + " solicitudes"}</title>
              </rect>
            ))}
            {selected && (
              <g pointerEvents="none" fill="none">
                <circle
                  cx={selected.x}
                  cy={selected.y}
                  r={city ? 15 : 10.2}
                  stroke="white"
                  strokeWidth={city ? 9 : 4.5}
                />
                <circle
                  cx={selected.x}
                  cy={selected.y}
                  r={city ? 15 : 10.2}
                  stroke="#111a40"
                  strokeWidth={city ? 5 : 2.7}
                />
              </g>
            )}
          </svg>
          <div className="legend">
            <b>Solicitudes por zona</b>
            <div>
              {gridStops.map((v, i) => (
                <span key={v}>
                  <i style={{ backgroundColor: palette[i] }} />
                  {v}
                  {i === gridStops.length - 1 ? "+" : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="map-side">
          {selected ? (
            <>
              <label>
                Zona de referencia
                <select value={selected.id} onChange={(e) => set({ ...view, cell: e.target.value })}>
                  {rows.map((c, i) => (
                    <option key={c.id} value={c.id}>
                      {i + 1 + ". " + (c.id === selected.id ? c.name || cellLabel(c) : cellLabel(c))}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid-buttons">
                <button aria-label="Zona anterior" onClick={() => move(-1)} disabled={rows.length === 1}>
                  <Icon name="back" />
                </button>
                <span>
                  Zona {index + 1} de {rows.length}
                </span>
                <button aria-label="Zona siguiente" onClick={() => move(1)} disabled={rows.length === 1}>
                  <Icon name="arrow" />
                </button>
              </div>
              <div aria-live="polite" aria-atomic="true">
                <div className="figure">{format(selected.value)}</div>
                <p>
                  solicitudes de <b>{counts[topic].toLowerCase()}</b> en esta zona de{" "}
                  {gridBoroughs.find((b) => b.code === selected.code)!.area.name}.
                </p>
                <p className="note">
                  {selected.name && (
                    <>
                      Referencia frecuente en el archivo · <b>{selected.name}</b>.<br />
                    </>
                  )}
                  Centro de la cuadrícula · {center(selected)}. La zona puede abarcar varias colonias.
                </p>
              </div>
              <button
                className="arrow grid-zoom"
                onClick={() => set({ ...view, district: city ? selected.code : "todas", cell: selected.id })}
              >
                {city ? "Acercar a la alcaldía" : "Ver toda la CDMX"}
                <Icon name="arrow" size={17} />
              </button>
              <CopyMap path={gridLink({ ...view, cell: selected.id })} />
            </>
          ) : (
            <div role="status">
              <h2>Sin datos publicables</h2>
              <p>
                Ninguna zona cumple el mínimo de diez solicitudes de este tema. Puede haber solicitudes fuera del mapa.
              </p>
              <button className="btn" onClick={() => set({ district: "todas", topic })}>
                Ver toda la CDMX
              </button>
            </div>
          )}
        </div>
      </div>
      <p className="note">
        {format(total)} solicitudes en {format(rows.length)} zonas visibles. {coverage(topic)} Los espacios sin color no
        equivalen a cero.
      </p>
      {!!selected && (
        <details className="references" onToggle={(e) => showTable(e.currentTarget.open)}>
          <summary>Consultar las {rows.length} zonas en una tabla</summary>
          {table && (
            <div className="table-wrap">
              <table>
                <caption>{counts[topic]} de junio de 2019 a diciembre de 2022</caption>
                <thead>
                  <tr>
                    <th>Zona</th>
                    <th>Referencia</th>
                    <th>Centro de la cuadrícula</th>
                    <th>Solicitudes</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c, i) => (
                    <tr key={c.id}>
                      <th scope="row">{i + 1}</th>
                      <td>{cellLabel(c)}</td>
                      <td>{center(c)}</td>
                      <td>{format(c.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      )}
    </div>
  );
}
