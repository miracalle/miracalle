"use client";
import { MenuPicker, numbered } from "./menu-picker";
import { useCallback, useRef } from "react";
import { format } from "@miracalle/contracts/places.ts";
import {
  urbanCountry,
  amenities,
  extents,
  baseView,
  urbanLink,
  regionFor,
  measure,
  urbanPercent,
  urbanTones,
  cutoffs,
  localBreaks,
  parseUrban,
  describeRegion,
  type Region,
  type UrbanArea,
  type UrbanView,
  type UrbanMap,
} from "@miracalle/contracts/urban.ts";
import { serviceLink } from "@miracalle/contracts/services.ts";
import { CopyMap, useMapView } from "./map-share";
import { Atlas, AreaTable } from "./atlas";
import { Search } from "./search";
import Icon from "./icon";

type Props = { region?: Region; rows: UrbanArea[]; map: UrbanMap };
const wording = [
  "en todas sus vialidades",
  "en al menos una vialidad",
  "en algunas vialidades, pero no en todas",
  "en ninguna vialidad",
];

function Breakdown({ row, view }: { row: UrbanArea; view: UrbanView }) {
  const item = amenities[view.topic];
  const m = measure(row, view.topic, view.extent);
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        <div className="eyebrow">{row.code.length === 5 ? "Clave " + row.code + " · " : ""}Censo 2020</div>
        <h2>{row.name}</h2>
        <div className="urban-number">{urbanPercent(m.value)}</div>
        {m.n ? (
          <p>
            <b>
              {format(m.count)} de {format(m.n)} manzanas clasificadas
            </b>{" "}
            {view.extent === 3 ? (m.count === 1 ? "carecía de" : "carecían de") : m.count === 1 ? "tenía" : "tenían"}{" "}
            {item.name} {view.extent === 3 ? "en todas sus vialidades" : wording[view.extent]}.
          </p>
        ) : (
          <p>
            {row.blocks
              ? "En las " + format(row.blocks) + " manzanas el resultado quedó sin especificar."
              : "La tabla de entorno urbano de 2020 no contiene manzanas para este municipio."}
          </p>
        )}
      </div>
      {m.n > 0 && (
        <>
          <div className="urban-distribution" aria-hidden="true">
            {[m.all, m.some, m.none].map((n, i) => (
              <span key={i} style={{ width: (100 * n) / m.n + "%" }} />
            ))}
          </div>
          <dl className="urban-counts">
            {["Todas", "Solo algunas", "Ninguna"].map((s, i) => (
              <div key={s}>
                <dt>{s}</dt>
                <dd>{format([m.all, m.some, m.none][i])}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {row.blocks > 0 && (
        <p className="note">
          Se excluyen del porcentaje {format(m.excluded)} manzanas donde no aplica y {format(m.unknown)} sin
          especificar.
        </p>
      )}
      {m.n > 0 && m.n < 30 && (
        <p className="note">Hay pocas manzanas clasificadas. Cada una pesa mucho en el resultado.</p>
      )}
    </>
  );
}

function IndicatorList({ row, view, choose }: { row: UrbanArea; view: UrbanView; choose: (topic: number) => void }) {
  return (
    <section className="urban-indicators">
      <h2>Ocho indicadores de {row.name}</h2>
      <p>
        {extents[view.extent].label} · Porcentaje de manzanas clasificadas. Toca un indicador para verlo en el mapa.
      </p>
      <div>
        {amenities.map((a, i) => {
          const { value } = measure(row, i, view.extent);
          return (
            <button key={a.id} onClick={() => choose(i)} aria-pressed={view.topic === i}>
              <span className="split">
                <span>{a.label}</span>
                <b>{urbanPercent(value)}</b>
              </span>
              <span className="bar">
                <span style={{ width: (value ?? 0) + "%" }} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function UrbanExplorer({ region, rows, map }: Props) {
  const parse = useCallback((hash: string) => parseUrban(hash, rows), [rows]);
  const [view, change] = useMapView(baseView, parse);
  function set(next: UrbanView) {
    change(next);
    const href = urbanLink(region, next);
    if (location.pathname + location.hash !== href) history.replaceState(null, "", href);
  }
  const surface = useRef<HTMLDivElement>(null);
  const { code, topic, extent } = view;
  const current = rows.find((r) => r.code === code) ?? region ?? urbanCountry;
  const selectedRegion = !region && code ? regionFor(code) : undefined;
  const choose = (code: string) => set({ ...view, code });
  const focus = () => surface.current?.focus({ preventScroll: false });
  return (
    <>
      <div className="urban-toolbar" ref={surface} tabIndex={-1}>
        <div className="urban-head">
          <Search view={view} />
        </div>
        <div className="urban-controls">
          <label>
            Indicador
            <MenuPicker
              label="Indicador"
              value={topic}
              options={numbered(amenities.map((a) => a.label))}
              choose={(topic) => set({ ...view, topic })}
            />
          </label>
          <label>
            Vialidades
            <MenuPicker
              label="Vialidades"
              value={extent}
              options={numbered(["Todas", "Al menos una", "Solo algunas", "Ninguna"])}
              choose={(extent) => set({ ...view, extent })}
            />
          </label>
        </div>
      </div>
      <div className="map-layout urban-layout">
        <Atlas
          map={map}
          rows={rows}
          region={region}
          code={code}
          choose={choose}
          href={selectedRegion ? urbanLink(selectedRegion, { ...view, code: "" }) : undefined}
          value={(row) => measure(row, topic, extent).value}
          display={urbanPercent}
          legend="% de manzanas"
          tones={urbanTones}
          cuts={region ? localBreaks(rows, topic, extent) : cutoffs(topic, extent)}
        />
        <div className="map-side">
          <Breakdown row={current} view={view} />
          {selectedRegion && (
            <a className="btn" href={urbanLink(selectedRegion, { ...view, code: "" })}>
              Ver {describeRegion(selectedRegion)} <Icon name="arrow" size={19} />
            </a>
          )}
          {code && (
            <button className="arrow urban-clear" onClick={() => choose("")}>
              Volver al total {region ? "estatal" : "nacional"}
            </button>
          )}
          {region && (
            <a className="arrow urban-clear" href={urbanLink(undefined, { ...view, code: region.code })}>
              Mapa de México <Icon name="arrow" size={18} />
            </a>
          )}
          <a
            className="arrow urban-clear"
            href={"/comparar/municipios" + (region && code ? "#" + code + "/" + extents[extent].id : "")}
          >
            <Icon name="compare" size={18} /> Comparar dos municipios
          </a>
          <a className="arrow urban-clear" href={serviceLink(region, { code, topic: 0 })}>
            Alumbrado y agua en 2024 <Icon name="arrow" size={17} />
          </a>
          <CopyMap path={urbanLink(region, view)} />
        </div>
      </div>
      <p className="note urban-foot">
        Fuente ·{" "}
        <a href="https://www.inegi.org.mx/programas/ccpv/2020/#Microdatos">INEGI, Censo 2020, Entorno Urbano</a>.
        Cálculos de Miracalle. Los tonos más oscuros representan porcentajes mayores. La escala se ajusta a cada
        indicador, opción de presencia y entidad. Consulta los valores antes de comparar mapas.
      </p>
      <IndicatorList
        row={current}
        view={view}
        choose={(topic) => {
          set({ ...view, topic });
          focus();
        }}
      />
      <AreaTable
        region={region}
        rows={rows}
        code={code}
        select={(code) => {
          choose(code);
          focus();
        }}
        link={(r) => urbanLink(r, { ...view, code: "" })}
        caption={amenities[topic].label + " · " + extents[extent].label}
        headings={["Proporción", "Manzanas", "Clasificadas"]}
        columns={(row) => {
          const { count, n, value } = measure(row, topic, extent);
          return { value, cells: [urbanPercent(value), n ? format(count) : "—", row.blocks ? format(n) : "—"] };
        }}
      />
    </>
  );
}
