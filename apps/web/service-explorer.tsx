"use client";
import { MenuPicker, numbered } from "./menu-picker";
import { useCallback, useRef } from "react";
import { format } from "@miracalle/contracts/places.ts";
import { regionFor, describeRegion, type Region, type UrbanMap } from "@miracalle/contracts/urban.ts";
import {
  serviceLink,
  serviceStart,
  serviceTopics,
  serviceView,
  serviceValue,
  serviceCuts,
  serviceTones,
  gapReason,
  labelsForLights,
  labelsForStatus,
  type ServiceSummary,
  type ServiceView,
} from "@miracalle/contracts/services.ts";
import refs from "@miracalle/contracts/references.json";
import { Atlas, AreaTable } from "./atlas";
import { CopyMap, useMapView } from "./map-share";
import { Search } from "./search";
import Icon from "./icon";

type Props = { area: ServiceSummary; region?: Region; map: UrbanMap; rows: ServiceSummary[] };
const coverage = (row: ServiceSummary, i: number) => format(row.coverage[i]) + " de " + format(row.units);

function Reading({ row, topic }: { row: ServiceSummary; topic: number }) {
  const { detail, values } = row;
  const measure = serviceTopics[topic];
  const group = topic === 0 ? detail?.lights : detail?.requests[topic - 1];
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        <div className="eyebrow">{detail ? "Clave " + row.code + " · " : ""}Año 2024</div>
        <h2>{row.name}</h2>
        <div className="urban-number">{serviceValue(values[topic], topic)}</div>
        {values[topic] === null ? (
          <p>
            {detail ? gapReason(detail, topic) : "Ningún municipio de la entidad informó una cifra para este trámite."}
          </p>
        ) : topic === 0 ? (
          <p>
            De <b>{format(row.inventory)}</b> lámparas y luminarias, <b>{format(row.out)}</b>{" "}
            {row.out === 1 ? "estaba" : "estaban"} fuera de servicio.
          </p>
        ) : (
          <p>
            Solicitudes{" "}
            {topic === 1
              ? "de instalación, reparación o mantenimiento de alumbrado"
              : topic === 2
                ? "para reparar fugas de agua"
                : "de agua potable en pipas"}{" "}
            recibidas en 2024.
          </p>
        )}
        {!detail && (
          <p className="note">
            Con datos para este cálculo · <b>{coverage(row, topic)}</b>{" "}
            {row.code === "09" ? "alcaldías" : row.code === "00" ? "municipios y alcaldías" : "municipios"}.
          </p>
        )}
      </div>
      {group && group.counts[0] !== null && (
        <details key={row.code + "-" + measure.id} className="record-detail">
          <summary>{topic ? "Estatus de las solicitudes" : "Desglose del inventario"}</summary>
          <dl>
            {(topic ? labelsForStatus : labelsForLights).map((label, i) => (
              <div key={label} className="split">
                <dt>{label}</dt>
                <dd>{group.counts[i] === null ? "—" : format(group.counts[i]!)}</dd>
              </div>
            ))}
          </dl>
          <small>
            El guion indica que el archivo no publica una cantidad.
            {topic !== 0 && " Una respuesta favorable no confirma que se haya resuelto el problema."}
          </small>
        </details>
      )}
    </>
  );
}

export function ServiceExplorer({ area, region, map, rows }: Props) {
  const parse = useCallback((hash: string) => serviceView(hash, rows), [rows]);
  const [view, change] = useMapView(serviceStart, parse);
  const surface = useRef<HTMLDivElement>(null);
  function set(next: ServiceView) {
    change(next);
    const href = serviceLink(region, next);
    if (location.pathname + location.hash !== href) history.replaceState(null, "", href);
  }
  const { code, topic } = view;
  const row = rows.find((r) => r.code === code) ?? area;
  const state = code && !region ? regionFor(code) : undefined;
  const pick = (code: string) => set({ ...view, code });
  const focus = () => surface.current?.focus();
  const metric = serviceTopics[topic];
  const thousands = topic !== 0 && !region;
  return (
    <>
      <div className="urban-toolbar" ref={surface} tabIndex={-1}>
        <div className="urban-head">
          <Search service={view} />
        </div>
        <div className="urban-controls">
          <label>
            Indicador de 2024
            <MenuPicker
              label="Indicador de 2024"
              value={topic}
              options={numbered(serviceTopics.map((t) => t.label))}
              choose={(topic) => set({ ...view, topic })}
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
          choose={pick}
          href={state ? serviceLink(state, { topic, code: "" }) : undefined}
          value={(r) => r.values[topic]}
          display={(n) => serviceValue(n, topic)}
          legend={topic === 0 ? metric.unit : thousands ? "Miles de solicitudes" : "Solicitudes"}
          scale={thousands ? 1000 : 1}
          tones={serviceTones}
          cuts={serviceCuts(topic, !!region)}
          missing="#caccce"
        />
        <div className="map-side">
          <Reading row={row} topic={topic} />
          {state && (
            <a className="btn" href={serviceLink(state, { topic, code: "" })}>
              Ver {describeRegion(state)} <Icon name="arrow" size={19} />
            </a>
          )}
          {code && (
            <button className="arrow urban-clear" onClick={() => pick("")}>
              Volver al total {region ? "estatal" : "nacional"}
            </button>
          )}
          {region && (
            <a className="arrow urban-clear" href={serviceLink(undefined, { topic, code: region.code })}>
              Mapa de México <Icon name="arrow" size={18} />
            </a>
          )}
          <CopyMap path={serviceLink(region, view)} />
        </div>
      </div>
      <p className="note urban-foot">
        Fuente · <a href={refs.government.url}>INEGI, CNGMD 2025</a>. Agrupación de Miracalle. Los tonos oscuros indican
        valores mayores.{" "}
        {topic === 0
          ? "Solo se calculan porcentajes cuando se conoce el estado de todas las lámparas del inventario."
          : "Las solicitudes son trámites recibidos. No permiten comparar el riesgo de una falla."}
      </p>
      <section className="urban-indicators">
        <h2>Los cuatro indicadores de {row.name}</h2>
        <p>Selecciona uno para ver su distribución en el mapa.</p>
        <div>
          {serviceTopics.map((item, i) => (
            <button
              key={item.id}
              aria-pressed={i === topic}
              onClick={() => {
                set({ code, topic: i });
                focus();
              }}
            >
              <span className="split">
                <span>{item.label}</span>
                <b>{serviceValue(row.values[i], i)}</b>
              </span>
            </button>
          ))}
        </div>
      </section>
      <AreaTable
        region={region}
        rows={rows}
        code={code}
        select={(c) => {
          pick(c);
          focus();
        }}
        link={(state) => serviceLink(state, { topic, code: "" })}
        caption={metric.label + " · Año 2024"}
        headings={[
          topic ? "Solicitudes" : "Fuera de servicio",
          ...(!topic ? ["Lámparas fuera", "Inventario incluido"] : []),
          ...(!region ? ["Con datos"] : []),
        ]}
        columns={(r) => {
          const value = r.values[topic];
          return {
            value,
            cells: [
              serviceValue(value, topic),
              ...(!topic ? (value !== null ? [format(r.out), format(r.inventory)] : ["—", "—"]) : []),
              ...(!region ? [coverage(r, topic)] : []),
            ],
          };
        }}
      />
    </>
  );
}
