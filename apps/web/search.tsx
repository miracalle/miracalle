"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useVisibleResults } from "./keyboard";
import { findAreas, areaLabel, normalize } from "@miracalle/contracts/places.ts";
import {
  baseView,
  regionFor,
  regions,
  regionPath,
  searchTowns,
  urbanLink,
  type UrbanView,
} from "@miracalle/contracts/urban.ts";
import directory from "@miracalle/contracts/town-index.json";
import { serviceMatches } from "@miracalle/contracts/service-directory.ts";
import { serviceLink, type ServiceView } from "@miracalle/contracts/services.ts";
import Icon from "./icon";

type Hit = { label: string; path: string; context: string };
function options(text: string, view?: UrbanView, service?: ServiceView): Hit[] {
  const term = normalize(text);
  if (!term) return [];
  const cities =
    view || service
      ? []
      : findAreas(text)
          .slice(0, 4)
          .map((a) => ({
            label: areaLabel(a),
            context: "Encuesta · ENSU",
            path: a.path,
          }));
  const states = regions
    .filter((r) =>
      [r.name, r.official, ...(r.code === "09" ? ["CDMX"] : r.code === "15" ? ["Edomex"] : [])].some((name) =>
        normalize(name).startsWith(term),
      ),
    )
    .slice(0, 3)
    .map((r) => ({
      label: r.name,
      context: service ? "Mapa estatal · Servicios 2024" : "Mapa estatal · Censo 2020",
      path: service
        ? serviceLink(r, { ...service, code: "" })
        : view
          ? urbanLink(r, { ...view, code: "" })
          : regionPath(r),
    }));
  const services = view
    ? []
    : serviceMatches(text)
        .slice(0, service ? 9 : 4)
        .map((row) => ({
          label: row.title,
          context: "Alumbrado y agua · 2024",
          path: serviceLink(regionFor(row.id), { topic: service?.topic ?? 0, code: row.id }),
        }));
  if (service) return [...states, ...services];
  const municipalities = searchTowns(directory, text)
    .slice(0, 8)
    .map((row) => {
      const state = regionFor(row.code)!;
      return {
        label: (row.place ? row.place + " · " : "") + row.name + ", " + state.name,
        context: (state.code === "09" ? "Alcaldía" : "Municipio") + " " + row.code + " · Censo 2020",
        path: urbanLink(state, { ...(view ?? baseView), code: row.code }),
      };
    });
  return [...cities, ...states, ...municipalities.slice(0, 3), ...services, ...municipalities.slice(3)].slice(0, 12);
}

export function Search({ view, service }: { view?: UrbanView; service?: ServiceView }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = useMemo(() => options(text, view, service), [text, view, service]);
  const shown = open && !!text.trim();
  const results = useRef<HTMLDivElement>(null);
  useVisibleResults(results, shown);
  const label = service
    ? "Buscar municipio, alcaldía o clave de 2024"
    : view
      ? "Buscar municipio, localidad o clave"
      : "Buscar ciudad, municipio o alcaldía";
  useEffect(() => {
    if (shown && active >= 0) document.getElementById("option-" + active)?.scrollIntoView({ block: "nearest" });
  }, [active, shown]);
  function end() {
    setOpen(false);
    setActive(-1);
  }
  return (
    <form
      className="search"
      role="search"
      action={service ? "/servicios" : view ? "/entorno" : "/mx"}
      onSubmit={(e) => {
        if (!text.trim()) return;
        e.preventDefault();
        const selected = matches[active < 0 ? 0 : active];
        if (selected) {
          end();
          window.location.assign(selected.path);
        } else setOpen(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) end();
      }}
    >
      <Icon name="search" size={23} />
      <input
        type="search"
        autoCorrect="off"
        enterKeyHint="search"
        aria-label={label}
        autoComplete="off"
        placeholder={
          service
            ? "Municipio, alcaldía o clave"
            : view
              ? "Municipio, localidad o clave"
              : "Busca tu ciudad o municipio"
        }
        value={text}
        role="combobox"
        aria-controls="results"
        aria-expanded={shown}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? "option-" + active : undefined}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault();
            end();
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key) && matches.length) {
            e.preventDefault();
            setOpen(true);
            setActive(
              e.key === "ArrowDown" ? (active + 1) % matches.length : active <= 0 ? matches.length - 1 : active - 1,
            );
          }
        }}
      />
      <button aria-label="Buscar">
        <Icon name="arrow" />
      </button>
      <div id="results" ref={results} role="listbox" aria-label="Lugares encontrados" hidden={!shown}>
        {matches.length ? (
          matches.map((a, i) => (
            <a
              id={"option-" + i}
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              key={a.path}
              href={a.path}
              onMouseDown={(e) => e.preventDefault()}
              onClick={end}
              onMouseMove={() => setActive(i)}
            >
              <div>
                {a.label}
                <small>{a.context}</small>
              </div>
              <Icon name="next" size={15} />
            </a>
          ))
        ) : (
          <span role="option" aria-selected="false" aria-disabled="true">
            Sin coincidencias. Prueba con el municipio o la clave del INEGI.
          </span>
        )}
      </div>
    </form>
  );
}
