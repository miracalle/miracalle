"use client";

import { MenuPicker, numbered } from "./menu-picker";
import { useHomeMap } from "@miracalle/report-ui/position";
import { deviceLocation } from "./initial-location";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { format, placeFor } from "@miracalle/contracts/places.ts";
import { categories, type Category } from "@miracalle/contracts/reports.ts";
import {
  attribution,
  center,
  clusters,
  codeAt,
  district,
  extent,
  filters,
  isChalco,
  labelFor,
  nearZone,
  periodFor,
  recordPage,
  within,
  requestDate,
  serviceIcons,
  services,
  states,
  zonesIn,
  type Camera,
  type Filter,
  type Frame,
  type Mode,
  type ReportEntry,
  type Zone,
} from "@miracalle/contracts/streets.ts";
import { StreetMap, StreetSearch, useMap } from "./street-map";
import { useCommunity, FlagDialog, NeighborList } from "./community";
import { communityIn, reportTopic } from "@miracalle/contracts/drafts.ts";
import { Reporting } from "./reporting";
import Icon from "./icon";

function CaseSummary({ entry, back }: { entry: ReportEntry; back: () => void }) {
  const {
    kind,
    zone,
    data: [opened, closed, status],
  } = entry;
  const source = attribution(zone);
  return (
    <div className="map-detail">
      <button className="view-back" onClick={back}>
        <Icon name="back" size={18} />
        Solicitudes
      </button>
      <h2>{services[kind]}</h2>
      <p>{labelFor(zone)}</p>
      <dl>
        {entry.count > 1 && (
          <div>
            <dt>Solicitudes con estos datos</dt>
            <dd>{format(entry.count)}</dd>
          </div>
        )}
        <div>
          <dt>Estado registrado</dt>
          <dd>{states[status]}</dd>
        </div>
        <div>
          <dt>{opened ? "Solicitud" : "Periodo"}</dt>
          <dd>{requestDate(opened)}</dd>
        </div>
        {!!closed && (
          <div>
            <dt>Conclusión registrada</dt>
            <dd>{requestDate(closed)}</dd>
          </div>
        )}
        <div>
          <dt>Ubicación</dt>
          <dd>{isChalco(zone) ? "Comunidad" : "Colonia"} · aproximada</dd>
        </div>
      </dl>
      <div className="record-origin">
        <a href={source.url} target="_blank" rel="noreferrer">
          {source.title} <Icon name="external" size={15} />
        </a>
        <span>{source.publisher}</span>
        <span>{"created" in source ? "Ficha creada el 5 oct 2022" : "Actualizado el 2 jun 2026"}</span>
      </div>
      <p className="map-caveat">El estado del trámite no confirma una reparación.</p>
    </div>
  );
}

export function CityView({
  title = "Reportes de tu calle",
  defaultMode = "heat",
  children,
}: {
  title?: string;
  defaultMode?: Mode;
  children: ReactNode;
}) {
  const { data, failed, reload } = useMap();
  const { cam, setCam, stop } = useHomeMap(defaultMode === "pins" ? undefined : data?.atlas, deviceLocation, "");
  const { regional, indicator = 0 } = cam;
  const town = regional?.at(cam);
  const [frame, setFrame] = useState<Frame>({ width: 0, height: 0 });
  const [mode, setMode] = useState<Mode | "neighbors">(defaultMode);
  const [filter, setFilter] = useState<Filter>("all");
  const [entry, setEntry] = useState<ReportEntry>();
  const [selection, setSelection] = useState<Zone[]>();
  const [expanded, setExpanded] = useState(false);
  const [shown, setShown] = useState(28);
  const [dialog, setDialog] = useState<string>();
  const context = new URLSearchParams(dialog?.split("?")[1] ?? "");
  const area = placeFor(context.get("area") ?? "");
  const topic = context.get("tema") ?? "";
  const [pending, setPending] = useState<ReportEntry>();
  const [flag, setFlag] = useState("");
  const [selectedPaths, setPaths] = useState<Set<string>>();
  const { enabled, feed, error, retry } = useCommunity(!!dialog || !!flag);
  const live = !regional && mode === "neighbors" && enabled;
  const neighbors = useMemo(() => communityIn(feed?.items ?? [], filter, cam, frame), [feed, filter, cam, frame]);
  const nearby = selectedPaths ? neighbors.visible.filter((item) => selectedPaths.has(item.path)) : neighbors.visible;
  const [painted, setPainted] = useState(false);
  const previous = useRef<{ cam: Camera; scroll: number; id: string }>(undefined);
  const results = useRef<HTMLDivElement>(null);
  const visible = useMemo(() => (data ? zonesIn(data.atlas, cam, frame, filter) : []), [data, cam, frame, filter]);
  const pins = useMemo(
    () => (mode === "pins" && !entry && !selection ? clusters(visible, filter, cam, frame) : []),
    [mode, visible, filter, cam, frame, entry, selection],
  );
  const { rows, total, more } = useMemo(
    () => recordPage(selection ?? visible, filter, shown),
    [selection, visible, filter, shown],
  );
  const selectedZones = entry ? [entry.zone] : (selection ?? visible);
  const sample = selectedZones[0];
  const scope = periodFor(selectedZones, cam);
  const inToluca = !sample && data && codeAt(data.atlas, cam) === "15106";
  const active = entry?.zone ?? selection?.[0] ?? (mode === "heat" ? pending?.zone : undefined);
  function backToList() {
    const before = previous.current;
    setEntry(undefined);
    setPending(undefined);
    if (!before) return;
    setCam(before.cam);
    previous.current = undefined;
    requestAnimationFrame(() => {
      const el = results.current;
      if (el) {
        el.scrollTop = before.scroll;
        el.querySelectorAll("button[data-row]").forEach((button) => {
          if (button instanceof HTMLButtonElement && button.dataset.row === before.id)
            button.focus({ preventScroll: true });
        });
      }
    });
  }
  const reset = () => {
    previous.current = undefined;
    setPaths(undefined);
    setSelection(undefined);
    setEntry(undefined);
    setPending(undefined);
    setShown(28);
    if (results.current) results.current.scrollTop = 0;
  };
  function change(next: Camera) {
    setCam(next);
    setExpanded(false);
    reset();
  }
  function choose(zones: Zone[]) {
    const z = zones[0];
    reset();
    setSelection(zones);
    setExpanded(true);
    setCam({ x: z.x, y: z.y, scale: Math.min(3.5, Math.max(cam.scale, zones.length === 1 ? 1.35 : cam.scale * 1.4)) });
  }
  useEffect(() => {
    function check() {
      const name = window.location.hash.slice(1);
      const zone = /^zona-(\d{4,5})-(\d{4,5})$/.exec(name);
      if (zone) {
        const x = Number(zone[1]),
          y = Number(zone[2]);
        if (x % 25 === 0 && y % 25 === 0 && within(x, y, extent)) {
          stop();
          setMode("neighbors");
          setFilter("all");
          setCam({ x, y, scale: 1.6 });
        }
      }
      setFlag(/^avisar-[a-z0-9-]{1,160}$/.test(name) ? name.slice(7) : "");
      if (name === "reportar" || name.startsWith("reportar?") || name === "mis-reportes") {
        document.querySelector(".mobile-nav")?.removeAttribute("open");
        stop();
        setDialog(name);
      } else setDialog(undefined);
    }
    function clicked(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.shiftKey ||
        e.button !== 0 ||
        !(e.target instanceof Element)
      )
        return;
      const link = e.target.closest<HTMLAnchorElement>(".mast a");
      if (link?.hash !== "#reportar" && link?.hash !== "#mis-reportes") return;
      e.preventDefault();
      document.querySelector(".mobile-nav")?.removeAttribute("open");
      stop();
      history.replaceState(history.state, "", link.hash);
      setDialog(link.hash === "#reportar" ? "reportar" : "mis-reportes");
    }
    check();
    window.addEventListener("hashchange", check);
    document.addEventListener("click", clicked);
    return () => {
      window.removeEventListener("hashchange", check);
      document.removeEventListener("click", clicked);
    };
  }, [stop]);
  function close() {
    setDialog(undefined);
    setFlag("");
    setPaths(undefined);
    if (flag || dialog) history.replaceState(history.state, "", location.pathname + location.search);
  }
  return (
    <section
      onPointerDownCapture={stop}
      onKeyDownCapture={stop}
      className={"city-view" + (expanded ? " expanded" : "")}
      aria-label="Mapa y reportes"
    >
      <div className="city-map-wrap">
        {data && (
          <StreetMap
            onReady={setPainted}
            data={data}
            cam={cam}
            onCamera={change}
            onFrame={setFrame}
            shared={live ? neighbors.groups : undefined}
            onShared={(group) => {
              if (group.items.length === 1) {
                location.assign(group.items[0].path);
                return;
              }
              reset();
              setPaths(new Set(group.items.map((item) => item.path)));
              setExpanded(true);
            }}
            heat={!regional && (mode === "heat" || (mode === "neighbors" && !enabled)) ? filter : undefined}
            pins={pins}
            onCluster={(p) => choose(p.zones)}
            selected={active}
            onPick={(point) => {
              if (live) {
                reset();
                setExpanded(false);
                return;
              }
              const z = nearZone(visible, cam, frame, point);
              if (z) choose([z]);
              else {
                reset();
                setExpanded(false);
              }
            }}
          />
        )}
        {!painted && (
          <div className="map-wait">
            <picture>
              <source media="(max-width: 600px)" srcSet="/previews/mapa-celular.webp" />
              <img
                src="/previews/mapa.webp"
                alt="Solicitudes de Locatel en 2022. Concentraciones en Roma Norte, Cuauhtémoc y Guerrero, CDMX."
                width="1140"
                height="820"
                fetchPriority="high"
              />
            </picture>
            <a href="/fuentes">INEGI · © OpenStreetMap</a>
            {failed && <button onClick={reload}>No se pudo cargar. Reintentar</button>}
          </div>
        )}
        <div className="map-bar">
          {regional ? (
            <div className="layer-choice">
              <button
                onClick={() => {
                  setMode("heat");
                  change(center);
                }}
              >
                <Icon name="heat" size={18} />
                Mapa de calor de CDMX
              </button>
            </div>
          ) : (
            <div
              className={"layer-choice" + (enabled ? " includes-public" : "")}
              role="group"
              aria-label="Vista del mapa"
            >
              <button
                aria-pressed={mode === "heat" || (mode === "neighbors" && !enabled)}
                onClick={() => {
                  setMode("heat");
                  reset();
                }}
              >
                <Icon name="heat" size={18} />
                Calor
              </button>
              <button
                aria-pressed={mode === "pins"}
                onClick={() => {
                  setMode("pins");
                  reset();
                }}
              >
                <Icon name="pin" size={17} />
                {enabled ? "Archivo" : "Reportes"}
              </button>
              {enabled && (
                <button
                  aria-pressed={live}
                  onClick={() => {
                    setMode("neighbors");
                    reset();
                  }}
                >
                  Miracalle
                </button>
              )}
            </div>
          )}
          {regional && (
            <div className="heat-key" aria-label="Escala de datos municipales">
              {indicator ? "0" : "0 %"}
              <i style={{ background: "linear-gradient(90deg," + regional.tones.join(",") + ")" }} />
              {indicator ? "≥ 5,000" : "≥ 40 %"}
            </div>
          )}
          {!regional && mode === "heat" && total > 0 && (
            <div className="heat-key" aria-label="Densidad relativa de solicitudes">
              Menos
              <i />
              Más
            </div>
          )}
        </div>
      </div>
      <div className="city-rail">
        <div className="map-rail-top">
          <h1>{regional ? "Servicios municipales" : title}</h1>
          {data ? (
            <StreetSearch data={data} cam={cam} placeholder={regional ? "Buscar municipio" : undefined} pick={change} />
          ) : (
            <div className="street-search">
              <Icon name="search" />
              Buscar calle o colonia
            </div>
          )}
          <div className="select-service">
            {regional ? (
              <MenuPicker
                label="Indicador municipal"
                value={indicator}
                options={numbered(regional.topics.map((item) => item.short))}
                choose={(indicator) => setCam({ ...cam, indicator })}
              />
            ) : (
              <MenuPicker
                label="Servicio"
                value={filter}
                options={Object.entries(filters)}
                choose={(value) => {
                  setFilter(value as Filter);
                  reset();
                }}
              />
            )}
            <Icon name="down" size={16} />
          </div>
        </div>
        <div className="rail-body">
          {!regional && (
            <button className="toggle-list" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
              <b>
                {live
                  ? format(nearby.length) + (nearby.length === 1 ? " reporte" : " reportes")
                  : !data || !frame.width
                    ? "Solicitudes por colonia"
                    : entry
                      ? services[entry.kind]
                      : selection?.length === 1
                        ? selection[0].name
                        : format(total) + (total === 1 ? " solicitud" : " solicitudes")}
              </b>
              <span>{live ? "Miracalle" : scope}</span>
              <Icon name="down" size={18} />
            </button>
          )}
          <div className="rail-scroller" ref={results}>
            {!data || !frame.width ? (
              children
            ) : regional ? (
              <div className="municipal-result">
                <h2>{town ? town.name + ", " + town.state : "Elige un municipio"}</h2>
                {town && (
                  <div>
                    <span>{regional.topics[indicator].label}</span>
                    <strong>{regional.value(town, indicator)}</strong>
                  </div>
                )}
                <div>
                  <a className="arrow" href={town?.link(indicator) ?? "/servicios"}>
                    Ver datos municipales <Icon name="arrow" size={18} />
                  </a>
                  <a href={regional.publication} target="_blank" rel="noreferrer">
                    INEGI · 2024 <Icon name="external" size={13} />
                  </a>
                </div>
              </div>
            ) : live ? (
              <NeighborList
                rows={nearby}
                more={feed?.more}
                ready={!!feed}
                error={error}
                selection={!!selectedPaths}
                reset={reset}
                retry={retry}
              />
            ) : entry ? (
              <CaseSummary entry={entry} back={backToList} />
            ) : (
              <>
                <div className="report-results">
                  {selection ? (
                    <button className="view-back" onClick={reset}>
                      <Icon name="back" size={18} />
                      Ver toda la zona
                    </button>
                  ) : null}
                  <div className="section-name">
                    <h2>{selection?.length === 1 ? selection[0].name : "En el mapa"}</h2>
                    <a
                      href={sample && scope !== "CDMX y Chalco" ? attribution(sample).url : "/fuentes"}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {scope} <Icon name="external" size={13} />
                    </a>
                  </div>
                  <span className="response-count">
                    {format(total)} {total === 1 ? "solicitud" : "solicitudes"}
                  </span>
                </div>
                {!rows.length ? (
                  <div className="nothing">
                    {inToluca ? (
                      <>
                        <p>Hay calles de Toluca para preparar tu reporte. El mapa de calor cubre CDMX y Chalco.</p>
                        <a href="/mx/estado-de-mexico/toluca/baches">Ver las obras de pavimentación de Toluca</a>
                      </>
                    ) : (
                      <>
                        <p>Sin solicitudes de este archivo en la zona.</p>
                        {filter !== "all" ? (
                          <button
                            onClick={() => {
                              reset();
                              setFilter("all");
                            }}
                          >
                            Quitar filtro
                          </button>
                        ) : (
                          <button onClick={() => change(center)}>Volver a CDMX</button>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <ul className="request-list">
                    {rows.map((r) => (
                      <li key={r.id}>
                        <button
                          data-row={r.id}
                          onFocus={() => setPending(r)}
                          onBlur={() => setPending(undefined)}
                          onMouseEnter={() => setPending(r)}
                          onMouseLeave={() => setPending(undefined)}
                          onClick={() => {
                            previous.current = { cam, scroll: results.current?.scrollTop ?? 0, id: r.id };
                            setEntry(r);
                            setPending(undefined);
                            setExpanded(true);
                            setCam({ x: r.zone.x, y: r.zone.y, scale: Math.max(1.55, cam.scale) });
                            results.current?.scrollTo(0, 0);
                          }}
                        >
                          <span className={"topic-mark " + r.kind}>
                            <Icon name={serviceIcons[r.kind]} size={21} />
                          </span>
                          <span className="request-copy">
                            <strong>
                              {services[r.kind]}
                              {r.count > 1 ? " · " + format(r.count) + " solicitudes" : ""}
                            </strong>
                            <span>
                              {r.zone.name}
                              {selection?.length === 1 ? "" : " · " + district(r.zone.code)}
                            </span>
                          </span>
                          <span className="request-date">
                            <span>{requestDate(r.data[0], true)}</span>
                            <span>{states[r.data[2]]}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {more && (
                  <button className="more-records" onClick={() => setShown((n) => n + 28)}>
                    Más solicitudes
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {flag && <FlagDialog key={flag} slug={flag} close={close} />}
      {dialog && (
        <Reporting
          key={dialog}
          start={dialog === "mis-reportes" ? "mis-reportes" : "reportar"}
          initialArea={area?.id ?? (dialog.startsWith("reportar") ? town?.area : undefined)}
          automatic={filter === "all" && !Object.hasOwn(categories, topic)}
          initialTopic={Object.hasOwn(categories, topic) ? (topic as Category) : reportTopic(filter)}
          data={data}
          cam={regional ? center : cam}
          close={close}
        />
      )}
    </section>
  );
}
