"use client";
import { finishFilter } from "./keyboard";
import { MenuPicker } from "./menu-picker";
import { useMemo, useState } from "react";
import { normalize } from "@miracalle/contracts/places.ts";
import { regionFor, describeRegion, type Region, type UrbanMap } from "@miracalle/contracts/urban.ts";

type Area = { name: string; code: string };
type AtlasProps<T extends Area> = {
  map: UrbanMap;
  rows: T[];
  region?: Region;
  code: string;
  choose: (code: string) => void;
  href?: string;
  value: (area: T) => number | null;
  display: (value: number | null) => string;
  legend: string;
  cuts: number[];
  tones: string[];
  scale?: number;
  missing?: string;
};
const zoomedBox = ([x, y, w, h]: number[]) => [x - w * 0.21, y - h * 0.21, w * 1.42, h * 1.42];
const label = (row: Area) => row.name + (row.code.length === 5 ? " · " + row.code : "");

export function Atlas<T extends Area>({
  map,
  rows,
  region,
  code,
  choose,
  href,
  value,
  display,
  legend,
  cuts,
  tones,
  scale = 1,
  missing = "#d2d2cc",
}: AtlasProps<T>) {
  const [zoom, setZoom] = useState(false);
  const [hover, setHover] = useState("");
  const lookup = useMemo(() => new Map(rows.map((r) => [r.code, r])), [rows]);
  const active = map.parts.find((p) => p.code === code);
  const focus = lookup.get(hover || code);
  const noData = rows.some((row) => value(row) === null);
  const show = (row: T) => display(value(row)) + " · " + label(row);
  return (
    <div className="map-surface urban-surface">
      <div className="urban-tools">
        <select
          aria-label={region ? (region.code === "09" ? "Alcaldía" : "Municipio") : "Entidad"}
          value={code}
          onChange={(e) => {
            choose(e.target.value);
            if (!e.target.value) setZoom(false);
          }}
        >
          <option value="">{region ? "Total · " + region.name : code ? "Todo México" : "Elige una entidad"}</option>
          {rows.map((r) => (
            <option key={r.code} value={r.code}>
              {label(r)}
            </option>
          ))}
        </select>
        <button disabled={!active} aria-pressed={!!active && zoom} onClick={() => setZoom(!zoom)}>
          {active && zoom ? "Alejar" : "Acercar"}
        </button>
      </div>
      <svg
        className="urban-geometry"
        aria-hidden="true"
        viewBox={(active && zoom ? zoomedBox(active.box) : map.view).join(" ")}
        onMouseLeave={() => setHover("")}
      >
        {map.parts.map((part) => {
          const row = lookup.get(part.code)!;
          const n = value(row);
          return (
            <path
              key={part.code}
              d={part.path}
              fill={n === null ? missing : tones[cuts.filter((bound) => n >= bound).length]}
              vectorEffect="non-scaling-stroke"
              fillRule="evenodd"
              className="urban-shape"
              onClick={() => {
                choose(part.code);
                setHover("");
              }}
              onMouseEnter={() => setHover(part.code)}
              onMouseLeave={() => setHover("")}
            >
              <title>{show(row)}</title>
            </path>
          );
        })}
        {active && (
          <path
            className="urban-outline"
            d={active.path}
            vectorEffect="non-scaling-stroke"
            fill="none"
            pointerEvents="none"
          />
        )}
      </svg>
      {focus &&
        (href && focus.code === code ? (
          <a className="urban-badge" href={href}>
            {display(value(focus))} · Ver {focus.name} →
          </a>
        ) : (
          <span className="urban-badge">{show(focus)}</span>
        ))}
      <div className="legend">
        <b>{legend} · Desde</b>
        <div>
          {[0, ...cuts].map((v, i) => (
            <span key={i}>
              <i style={{ background: tones[i] }} />
              {v / scale}
            </span>
          ))}
        </div>
        {noData && <small>Gris · Sin datos</small>}
      </div>
    </div>
  );
}

type TableProps<T extends Area> = {
  region?: Region;
  rows: T[];
  code: string;
  select: (s: string) => void;
  link: (r: Region) => string;
  caption: string;
  headings: string[];
  columns: (row: T) => { value: number | null; cells: string[] };
};

export function AreaTable<T extends Area>({
  rows,
  region,
  code,
  select,
  link,
  caption,
  headings,
  columns,
}: TableProps<T>) {
  const [term, filter] = useState("");
  const [sort, order] = useState("name");
  const data = useMemo(() => {
    const q = normalize(term);
    const entries = rows
      .filter((r) => normalize(r.name + " " + r.code).includes(q))
      .map((row) => ({ row, ...columns(row) }));
    if (sort !== "name")
      entries.sort((a, b) => {
        if (a.value === null || b.value === null) return Number(a.value === null) - Number(b.value === null);
        return sort === "high" ? b.value - a.value : a.value - b.value;
      });
    return entries;
  }, [rows, columns, sort, term]);
  const name = region ? describeRegion(region) : "entidades";
  return (
    <section className="urban-list">
      <h2>{region ? "Datos por " + (region.code === "09" ? "alcaldía" : "municipio") : "Explora las 32 entidades"}</h2>
      <div className="grid-pickers">
        <label>
          Filtrar {name}
          <input
            type="search"
            autoCorrect="off"
            enterKeyHint="done"
            onKeyDown={finishFilter}
            autoComplete="off"
            value={term}
            placeholder="Nombre o clave"
            onChange={(e) => filter(e.target.value)}
          />
        </label>
        <label>
          Ordenar por
          <MenuPicker
            label="Ordenar por"
            value={sort}
            options={[
              ["name", "Nombre"],
              ["high", "Mayor valor"],
              ["low", "Menor valor"],
            ]}
            choose={order}
          />
        </label>
      </div>
      <div role="status" className="note">
        {data.length} de {rows.length} {name} · {caption}
      </div>
      {!data.length ? (
        <button className="arrow" onClick={() => filter("")}>
          Borrar filtro
        </button>
      ) : (
        <div className="table-wrap" role="region" aria-label={"Tabla de " + name} tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{region ? (region.code === "09" ? "Alcaldía" : "Municipio") : "Entidad"}</th>
                {headings.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(({ row, cells }) => (
                <tr key={row.code} data-active={row.code === code}>
                  <th scope="row">
                    {region ? (
                      <button onClick={() => select(row.code)}>{row.name}</button>
                    ) : (
                      <a href={link(regionFor(row.code)!)}>{row.name}</a>
                    )}
                    <small>{row.code}</small>
                  </th>
                  {cells.map((text, i) => (
                    <td key={headings[i]}>{text}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
