"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as Pointer,
} from "react";
import {
  bounds,
  center,
  colors,
  distance,
  gesture,
  heatOpacity,
  labelsFor,
  maxZoom,
  minZoom,
  moveCamera,
  osmSource,
  overlaps,
  position,
  streetSource,
  suggestions,
  within,
  world,
  zoom,
  type Atlas,
  type Base,
  type Box,
  type Tile,
  type Camera,
  type Cluster,
  type Filter,
  type Frame,
  type Landscape,
  type Match,
  type Point,
  type Roads,
} from "@miracalle/contracts/streets.ts";
import type { CommunityCluster } from "@miracalle/contracts/drafts.ts";
import { cameraAt } from "@miracalle/contracts/start-location.ts";
import { useVisibleResults } from "./keyboard";
import Icon from "./icon";

type Overview = { atlas: Atlas; base: Base; coverage: Box };
export type Cartography = Overview & { expand?: () => void; failed?: boolean; retry?: () => void };
const folder = "/previews/map/";
let loading: Promise<Overview> | undefined;
let extra: Promise<Tile[]> | undefined;
async function get<T>(file: string): Promise<T> {
  const result = await fetch(folder + file + ".json");
  if (!result.ok) throw Error("No se pudo abrir el mapa.");
  return result.json();
}
function loadMap() {
  return (loading ??= Promise.all([
    get<Atlas>("requests"),
    get<Roads & { coverage: Box }>("inegi"),
    get<Landscape>("openstreetmap"),
  ])
    .then(([atlas, roads, land]) => ({ atlas, base: { roads, land }, coverage: roads.coverage }))
    .catch((error) => {
      loading = undefined;
      throw error;
    }));
}
export function useMap() {
  const [overview, setOverview] = useState<Overview>();
  const [tiles, setTiles] = useState<Tile[]>();
  const [failed, setFailed] = useState(false);
  const [needsTiles, extend] = useState(false);
  const [attempt, retry] = useState(0);
  const reload = useCallback(() => retry((n) => n + 1), []);
  const expand = useCallback(() => extend(true), []);
  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!overview)
      loadMap()
        .then((result) => {
          if (active) setOverview(result);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    else if (needsTiles && !tiles) {
      extra ??= get<Tile[]>("vialidades").catch((error) => {
        extra = undefined;
        throw error;
      });
      extra
        .then((result) => {
          if (active) setTiles(result);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    }
    return () => {
      active = false;
    };
  }, [attempt, overview, needsTiles, tiles]);
  const data = useMemo<Cartography | undefined>(() => {
    if (!overview) return;
    if (!tiles) return { ...overview, expand, failed, retry: reload };
    const { roads, land } = overview.base;
    return { ...overview, base: { land, roads: { ...roads, tiles: roads.tiles.concat(tiles) } } };
  }, [overview, tiles, expand, failed, reload]);
  return { data, failed, reload };
}

const vectors = new Map<string, Path2D>();
function vector(d: string) {
  let path = vectors.get(d);
  if (!path) {
    path = new Path2D(d);
    vectors.set(d, path);
  }
  return path;
}
const textures = new Map<Filter, HTMLImageElement>();
function texture(key: Filter) {
  let heat = textures.get(key);
  if (!heat) {
    heat = new Image();
    heat.src = folder + key + ".png";
    textures.set(key, heat);
  }
  return heat;
}
function draw(
  canvas: HTMLCanvasElement,
  data: Cartography,
  cam: Camera,
  frame: Frame,
  heat: Filter | undefined,
  pins: Cluster[],
) {
  const { base, atlas } = data;
  const { width, height } = frame;
  const pixel = Math.min(2, window.devicePixelRatio || 1);
  const ctx = canvas.getContext("2d");
  if (!ctx || width < 1 || height < 1) return;
  if (canvas.width !== Math.round(width * pixel)) canvas.width = Math.round(width * pixel);
  if (canvas.height !== Math.round(height * pixel)) canvas.height = Math.round(height * pixel);
  ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
  ctx.fillStyle = colors.ground;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  const windowBox = bounds(cam, frame);
  if (cam.regional) {
    const town = cam.regional.at(cam);
    ctx.lineJoin = "round";
    for (const area of cam.regional.visible(windowBox)) {
      const path = vector(area.path);
      ctx.save();
      ctx.scale(area.scale, area.scale);
      ctx.fillStyle = cam.regional.color(area, cam.indicator ?? 0);
      ctx.fill(path, "evenodd");
      ctx.strokeStyle = town === area ? "#174cee" : "#fff";
      ctx.lineWidth = (town === area ? 3 : 1.25) / area.scale / cam.scale;
      ctx.stroke(path);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = colors.parks;
    ctx.fill(vector(base.land.parks.join("")), "evenodd");
    ctx.fillStyle = colors.water;
    ctx.fill(vector(base.land.water.join("")), "evenodd");
    const tiles = base.roads.tiles.filter(([box]) => overlaps(box, windowBox));
    ctx.lineCap = ctx.lineJoin = "round";
    function paint(rank: 3 | 4 | 5, color: string, stroke: number) {
      if (!ctx) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = stroke;
      for (const tile of tiles) {
        if (!tile[rank]) continue;
        ctx.save();
        ctx.translate(tile[1], tile[2]);
        ctx.stroke(vector(tile[rank]));
        ctx.restore();
      }
    }
    paint(3, colors.street, Math.max(0.52 / cam.scale, 1.3));
    paint(4, colors.edge, Math.max(2.6 / cam.scale, 3));
    paint(5, colors.edge, Math.max(4.1 / cam.scale, 4.3));
    paint(4, colors.main, Math.max(1.7 / cam.scale, 2.45));
    paint(5, colors.main, Math.max(3 / cam.scale, 3.7));
    if (heat) {
      const image = texture(heat);
      ctx.globalAlpha = heatOpacity(cam.scale);
      if (image.naturalWidth) ctx.drawImage(image, ...atlas.frames[heat]);
    }
  }
  ctx.restore();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = "#ffffffe6";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  const mobile = window.matchMedia("(max-width:820px)").matches;
  const labels = labelsFor(
    base,
    cam,
    frame,
    [
      [width - 78, height - 224, width, height],
      [width - 285, height - 35, width, height],
      [0, 0, width, height > 265 ? (mobile ? 115 : 68) : 0],
      [0, height - (height > 265 ? (mobile ? 80 : 0) : 76), height > 265 ? 176 : 160, height],
      ...pins.map((p) => [p.x - 21, p.y - 21, p.x + 21, p.y + 21] as [number, number, number, number]),
    ],
    atlas.zones,
  );
  for (const { x, y, angle, title, type, size } of labels) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.font = (type === "place" ? "670 " : "510 ") + size + "px system-ui,sans-serif";
    ctx.fillStyle = type === "place" ? colors.label : colors.sub;
    ctx.strokeText(title, 0, 0);
    ctx.fillText(title, 0, 0);
    ctx.restore();
  }
  if (cam.origin) {
    const p = position(cam.origin, cam, frame);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#174cee";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }
}
const blank: Cluster[] = [];
export function StreetMap({
  data,
  cam,
  onCamera,
  onFrame,
  onPick,
  onReady,
  shared,
  onShared,
  heat,
  pins = blank,
  onCluster,
  selected,
  choosing = false,
  locate = true,
}: {
  data: Cartography;
  cam: Camera;
  onCamera: (next: Camera) => void;
  onFrame?: (value: Frame) => void;
  onPick?: (at: Point) => void;
  shared?: CommunityCluster[];
  onShared?: (group: CommunityCluster) => void;
  onReady?: (ready: boolean) => void;
  heat?: Filter;
  pins?: Cluster[];
  onCluster?: (pin: Cluster) => void;
  selected?: Point;
  choosing?: boolean;
  locate?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState<Frame>({ width: 0, height: 0 });
  const fingers = useRef(new Map<number, Point>());
  const origin = useRef<Point | null>(null);
  const latest = useRef(cam);
  const [message, setMessage] = useState("");
  const [locating, setLocating] = useState(false);
  const [imageIssue, setImageIssue] = useState(false);
  const [retry, redraw] = useState(0);
  const seq = useRef(0);
  const repaint = useCallback(() => {
    if (!canvas.current || !frame.width || !frame.height) return;
    draw(canvas.current, data, cam, frame, heat, pins);
    if (!heat || texture(heat).naturalWidth || imageIssue) onReady?.(true);
  }, [data, cam, frame, heat, pins, onReady, imageIssue]);

  useLayoutEffect(() => {
    if (latest.current !== cam) {
      seq.current++;
      latest.current = cam;
      setLocating(false);
      setMessage("");
    }
  }, [cam]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const size = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setFrame({ width, height });
      onFrame?.({ width, height });
    });
    size.observe(el);
    return () => size.disconnect();
  }, [onFrame]);
  useEffect(() => {
    const drawFrame = requestAnimationFrame(repaint);
    return () => cancelAnimationFrame(drawFrame);
  }, [repaint]);
  useEffect(() => {
    if (!heat) return;
    const image = texture(heat);
    const fail = () => setImageIssue(true);
    if (image.complete) {
      if (!image.naturalWidth) fail();
      return;
    }
    image.addEventListener("load", repaint);
    image.addEventListener("error", fail);
    return () => {
      image.removeEventListener("load", repaint);
      image.removeEventListener("error", fail);
    };
  }, [heat, repaint, retry]);
  useEffect(() => {
    setImageIssue(false);
  }, [heat]);
  useEffect(
    () => () => {
      seq.current++;
    },
    [],
  );
  const move = useCallback(
    (next: Camera) => {
      seq.current++;
      setLocating(false);
      setMessage("");
      latest.current = next;
      onCamera(next);
    },
    [onCamera],
  );
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    function wheel(event: WheelEvent) {
      if (!el || event.ctrlKey || event.metaKey || document.activeElement !== el) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const pt = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      move(moveCamera(latest.current, frame, pt, pt, Math.exp(-Math.min(150, Math.max(-150, event.deltaY)) * 0.0035)));
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [frame, move]);
  function pointer(event: Pointer<HTMLCanvasElement>) {
    const list = fingers.current;
    const rect = event.currentTarget.getBoundingClientRect();
    const p = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    if (event.type === "pointerdown") {
      if (event.button !== 0 || list.size >= 2) return;
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      list.set(event.pointerId, p);
      origin.current = list.size === 1 ? p : null;
      return;
    }
    if (!list.has(event.pointerId)) return;
    if (event.type !== "pointermove") {
      list.delete(event.pointerId);
      if (event.type === "pointerup" && origin.current && distance(p, origin.current) < 6) {
        if (choosing) move({ ...world(p, cam, frame), scale: cam.scale });
        else if (cam.regional) move({ ...cam, ...world(p, cam, frame) });
        else onPick?.(p);
      }
      origin.current = null;
      return;
    }
    if (origin.current && distance(origin.current, p) < 5) return;
    origin.current = null;
    const from = gesture([...list.values()]);
    list.set(event.pointerId, p);
    const to = gesture([...list.values()]);
    move(moveCamera(latest.current, frame, from, to, from.span ? to.span / from.span : 1));
  }
  function here() {
    if (!navigator.geolocation) {
      setMessage("El navegador no ofrece ubicación.");
      return;
    }
    const ticket = ++seq.current;
    setLocating(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const next = await cameraAt(data.atlas, coords, "button").catch(() => undefined);
        if (ticket !== seq.current) return;
        setLocating(false);
        if (!next || (choosing && next.regional)) {
          setMessage("Sin calles para esta ubicación. Elige la ciudad al reportar.");
          return;
        }
        move(next);
      },
      () => {
        if (ticket !== seq.current) return;
        setLocating(false);
        setMessage("Ubicación no disponible. Busca una calle.");
      },
      { timeout: 9000, maximumAge: 60000 },
    );
  }
  const [west, north, east, south] = bounds(cam, frame);
  const outside =
    !cam.regional && !!data.expand && (!within(west, north, data.coverage) || !within(east, south, data.coverage));
  useEffect(() => {
    if (outside) data.expand?.();
  }, [outside, data.expand]);
  const pos = selected && position(selected, cam, frame);
  const unit = cam.regional ? 100 : 10;
  const scale =
    [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].filter((m) => m * cam.scale <= 96 * unit).at(-1) ?? 50;
  return (
    <div className="street-map">
      <canvas
        aria-label={
          (cam.regional ? "Mapa de municipios" : "Mapa de calles") +
          ". Usa las flechas para moverte y más o menos para cambiar la escala."
        }
        role="application"
        tabIndex={0}
        ref={canvas}
        onPointerDown={pointer}
        onPointerMove={pointer}
        onPointerCancel={pointer}
        onPointerUp={pointer}
        onLostPointerCapture={pointer}
        onKeyDown={(e) => {
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          const shift = 90;
          const delta: Record<string, Point> = {
            ArrowUp: { x: 0, y: shift },
            ArrowDown: { x: 0, y: -shift },
            ArrowLeft: { x: shift, y: 0 },
            ArrowRight: { x: -shift, y: 0 },
          };
          if (Object.hasOwn(delta, e.key)) move(moveCamera(cam, frame, { x: 0, y: 0 }, delta[e.key]));
          else if (["+", "=", "-"].includes(e.key)) move(zoom(cam, e.key === "-" ? 1 / 1.6 : 1.6));
          else if (e.key === "Home") move(center);
          else return;
          e.preventDefault();
        }}
      />
      {pins
        .filter(
          (pin) =>
            within(pin.x, pin.y, [23, frame.width < 560 ? 133 : 72, frame.width - 23, frame.height - 52]) &&
            (pin.x < frame.width - 81 || pin.y < frame.height - 222),
        )
        .map((pin) => (
          <button
            key={pin.zones[0].code + pin.zones[0].name}
            className="map-cluster"
            style={{ left: pin.x, top: pin.y }}
            onClick={() => onCluster?.(pin)}
            aria-label={pin.count + " solicitudes · " + pin.zones.map((z) => z.name).join(", ")}
          >
            {pin.count}
          </button>
        ))}
      {shared
        ?.filter(
          (pin) =>
            within(pin.x, pin.y, [23, frame.width < 560 ? 133 : 72, frame.width - 23, frame.height - 52]) &&
            (pin.x < frame.width - 81 || pin.y < frame.height - 222),
        )
        .map((group) => (
          <button
            type="button"
            key={group.items[0].path}
            className="map-cluster community-marker"
            style={{ left: group.x, top: group.y }}
            onClick={() => onShared?.(group)}
            aria-label={group.items.length === 1 ? group.items[0].title : group.items.length + " reportes en Miracalle"}
          >
            {group.items.length === 1 ? <Icon name="pin" size={19} /> : group.items.length}
          </button>
        ))}
      {(choosing || (pos && within(pos.x, pos.y, [0, 0, frame.width, frame.height]))) && (
        <span className="map-pin" style={{ left: choosing ? "50%" : pos?.x, top: choosing ? "50%" : pos?.y }}>
          <svg width="35" height="45" viewBox="0 0 36 46" aria-hidden="true">
            <path
              d="M18 44C15 40 2 28 2 18a16 16 0 1 1 32 0c0 10-13 22-16 26Z"
              stroke="#fff"
              strokeWidth="2.5"
              fill="#174cee"
            />
            <circle cx="18" cy="18" r="6" fill="white" />
          </svg>
        </span>
      )}
      <div className="map-controls">
        {locate && (
          <button
            disabled={locating}
            type="button"
            aria-label="Usar mi ubicación"
            title="Usar mi ubicación"
            onClick={here}
          >
            <Icon name="target" />
          </button>
        )}
        <div>
          <button
            type="button"
            aria-label="Acercar"
            disabled={cam.scale >= maxZoom}
            onClick={() => move(zoom(cam, 1.6))}
          >
            <Icon name="plus" />
          </button>
          <button
            type="button"
            aria-label="Alejar"
            disabled={cam.scale <= minZoom}
            onClick={() => move(zoom(cam, 1 / 1.6))}
          >
            <Icon name="minus" />
          </button>
        </div>
      </div>
      {outside &&
        !message &&
        !imageIssue &&
        (data.failed ? (
          <button type="button" className="map-notice" onClick={data.retry}>
            Sin calles. Reintentar
          </button>
        ) : (
          <span className="map-notice" role="status">
            Cargando calles…
          </span>
        ))}
      {(message || imageIssue) && (
        <button
          type="button"
          className="map-notice"
          aria-live="polite"
          onClick={() => {
            if (message) setMessage("");
            else if (heat) {
              textures.delete(heat);
              setImageIssue(false);
              redraw((n) => n + 1);
            }
          }}
        >
          {message || "Sin capa de calor. Reintentar"}
        </button>
      )}
      <div className="map-credit">
        {cam.estimated && !choosing && <small>Zona aproximada</small>}
        <span style={{ width: (scale * cam.scale) / unit }}>{scale >= 1000 ? scale / 1000 + " km" : scale + " m"}</span>
        <a href={cam.regional?.source ?? streetSource} target="_blank" rel="noreferrer">
          INEGI
        </a>
        {!cam.regional && (
          <a target="_blank" rel="noreferrer" href={osmSource}>
            © OpenStreetMap
          </a>
        )}
      </div>
    </div>
  );
}

export function StreetSearch({
  data,
  cam,
  pick,
  placeholder = "Buscar calle o colonia",
}: {
  data: Cartography;
  cam: Camera;
  pick: (m: Match) => void;
  placeholder?: string;
}) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const suggestionsList = useMemo(
    () => (open ? suggestions(data.atlas, data.base, term, cam) : []),
    [data, term, cam, open],
  );
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const id = useId();
  useVisibleResults(results, open);
  useEffect(() => {
    if (open) results.current?.children[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected, open]);
  const choose = (m: Match) => {
    if (matchMedia("(pointer:coarse)").matches) input.current?.blur();
    setOpen(false);
    setTerm("");
    pick(m);
  };
  return (
    <div
      className="street-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <Icon name="search" size={20} />
      <input
        type="search"
        autoCorrect="off"
        enterKeyHint="search"
        ref={input}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-autocomplete="list"
        aria-activedescendant={open && suggestionsList[selected] ? id + "-" + selected : undefined}
        placeholder={placeholder}
        aria-label={placeholder}
        value={term}
        autoComplete="off"
        onChange={(e) => {
          setTerm(e.target.value);
          setSelected(0);
          setOpen(true);
        }}
        onFocus={() => {
          if (!cam.regional) data.expand?.();
          setOpen(true);
          setSelected(0);
        }}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            setOpen(true);
            setSelected((n) => Math.max(0, Math.min(suggestionsList.length - 1, n + (e.key === "ArrowUp" ? -1 : 1))));
          }
          if (e.key === "Enter" && open) {
            e.preventDefault();
            if (suggestionsList[selected]) choose(suggestionsList[selected]);
          }
        }}
      />
      {open && (
        <div
          ref={results}
          role="listbox"
          id={id}
          aria-label={cam.regional ? "Municipios" : "Calles y colonias"}
          className="street-results"
        >
          {suggestionsList.map((m, i) => (
            <button
              key={m.name + m.detail}
              id={id + "-" + i}
              role="option"
              aria-selected={i === selected}
              tabIndex={-1}
              type="button"
              className={i === selected ? "highlight" : ""}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(m)}
            >
              <span>{m.name}</span>
              <small>{m.detail}</small>
            </button>
          ))}
          {suggestionsList.length === 0 && (
            <span role="option" aria-selected="false" aria-disabled="true">
              {cam.regional ? "Sin coincidencias en México." : "Sin coincidencias en CDMX, Chalco o Toluca."}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
