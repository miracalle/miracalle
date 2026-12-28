"use client";
import { chalcoLink, readCell } from "@miracalle/contracts/map-links.ts";
import { CopyMap, useMapView } from "./map-share";
import data from "@miracalle/contracts/chalco.json";
import { palette, shade } from "@miracalle/contracts/map.ts";

const stops = [10, 16, 25, 35, 50, 65];
function coordinates(cell: (typeof data.cells)[number]) {
  return cell.lat.toFixed(2) + "° N, " + Math.abs(cell.lon).toFixed(2) + "° O";
}

const parseCell = (hash: string) => readCell(hash, data.cells);
export function Lights() {
  const [index, set] = useMapView(0, parseCell);
  const current = data.cells[index];
  const offset = current.y < 188 ? 1 : -1;
  const label = (i: number) => "Zona " + (i + 1) + " · " + data.cells[i].near;
  return (
    <>
      <div className="map-layout national">
        <div className="map-surface chalco-grid">
          <div className="compass" aria-hidden="true">
            N<span>↑</span>
          </div>
          <svg
            className="country local-map"
            role="group"
            aria-label="Solicitudes de reparación de luminarias por cuadrícula en Chalco"
            viewBox="40 20 960 600"
          >
            <defs>
              <clipPath id="chalco">
                <path d={data.boundary} />
              </clipPath>
            </defs>
            <path d={data.boundary} fill="#ffffff" stroke="#727d99" strokeWidth="2.5" />
            <g clipPath="url(#chalco)">
              {data.cells.map((cell, i) => (
                <rect
                  key={i}
                  x={cell.x - 14.8}
                  y={cell.y - 15.8}
                  width="29.6"
                  height="31.6"
                  rx="2"
                  fill={palette[shade(cell.count, stops)]}
                  stroke="#ffffff"
                  strokeWidth="1.3"
                  onClick={() => set(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      set(i);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-pressed={i === index}
                  aria-label={label(i) + ", " + cell.count + " solicitudes"}
                />
              ))}
            </g>
            <rect
              x={current.x - 15}
              y={current.y - 16}
              width="30"
              height="32"
              fill="none"
              stroke="#172045"
              strokeWidth="5"
              pointerEvents="none"
            />
            <path
              d={`M${current.x} ${current.y + offset * 16}v${offset * 35}`}
              stroke="#172045"
              strokeWidth="3"
              pointerEvents="none"
            />
            <rect
              x={current.x - 35}
              y={current.y + offset * 63 - 22}
              width="70"
              height="45"
              rx="10"
              fill="#172045"
              pointerEvents="none"
            />
            <text x={current.x} y={current.y + offset * 63} fontSize="32" fill="white">
              {current.count}
            </text>
            <g
              className="anchors"
              fill="#293355"
              fontSize="22"
              pointerEvents="none"
              stroke="#ffffff"
              strokeWidth="5"
              paintOrder="stroke"
            >
              <text x="235" y="82">
                Chalco de Díaz Covarrubias
              </text>
              <path d="M290 117L313 251" stroke="#293355" strokeWidth="2" />
              <text x="143" y="493">
                Ayotzingo
              </text>
              <path d="M155 473L211 416" stroke="#293355" strokeWidth="2" />
              <text x="736" y="250">
                Huexoculco
              </text>
              <path d="M644 253L544 267" stroke="#293355" strokeWidth="2" />
            </g>
          </svg>
          <div className="legend">
            <b>Reportes por celda de cerca de 1 km²</b>
            <div>
              {stops.map((n, i) => (
                <span key={n}>
                  <i style={{ backgroundColor: palette[i] }} />
                  {n}
                  {i === stops.length - 1 ? "+" : ""}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="map-side">
          <label>
            Explora las 40 zonas
            <select value={index} onChange={(e) => set(Number(e.target.value))}>
              {data.cells.map((_, i) => (
                <option value={i} key={i}>
                  {i === index ? "Zona " + (i + 1) + " · " + current.count + " reportes" : label(i)}
                </option>
              ))}
            </select>
          </label>
          <div aria-live="polite" aria-atomic="true">
            <div className="figure">{current.count}</div>
            <p>
              reportes de alumbrado en una celda cercana a <b>{current.near}</b>.
            </p>
            <p className="note">
              Centro de la cuadrícula · {coordinates(current)}. Usamos el nombre de la localidad urbana más cercana como
              referencia. La celda puede abarcar varias colonias.
            </p>
          </div>
          <CopyMap path={chalcoLink(current)} />
        </div>
      </div>
      <details className="references">
        <summary>Consultar las 40 zonas en una tabla</summary>
        <div className="table-wrap">
          <table>
            <caption>Solicitudes por celda, de mayor a menor</caption>
            <thead>
              <tr>
                <th>Zona</th>
                <th>Localidad de referencia</th>
                <th>Centro de la celda</th>
                <th>Reportes</th>
              </tr>
            </thead>
            <tbody>
              {data.cells.map((cell, i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  <td>{cell.near}</td>
                  <td>{coordinates(cell)}</td>
                  <td>{cell.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
