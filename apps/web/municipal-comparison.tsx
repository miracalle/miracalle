"use client";
import { MenuPicker, numbered } from "./menu-picker";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  amenities,
  extents,
  measure,
  regionFor,
  urbanLink,
  urbanPercent,
  type UrbanArea,
} from "@miracalle/contracts/urban.ts";
import { byCode, comparisonStart, municipalMatches, townLabel } from "@miracalle/contracts/municipal.ts";
import { format } from "@miracalle/contracts/places.ts";
import Icon from "./icon";

type FieldProps = { side: string; town: UrbanArea; exclude: string; choose: (code: string) => void };
function TownField({ side, town, exclude, choose }: FieldProps) {
  const [term, set] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const matches = useMemo(
    () => (term.trim() ? municipalMatches(term).filter((t) => t.id !== exclude) : []),
    [term, exclude],
  );
  function select(code: string) {
    choose(code);
    set("");
    if (matchMedia("(pointer:coarse)").matches) input.current?.blur();
    else input.current?.focus();
  }
  return (
    <div className="panel town-select">
      <span className="eyebrow">Municipio {side}</span>
      <h2 aria-live="polite">{townLabel(town)}</h2>
      <p>{town.blocks ? format(town.blocks) + " manzanas en el archivo" : "Sin manzanas en el archivo"}</p>
      <label>
        Buscar municipio {side}
        <input
          type="search"
          autoCorrect="off"
          enterKeyHint="search"
          value={term}
          ref={input}
          placeholder="Municipio, localidad o clave"
          autoComplete="off"
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              if (matches.length === 1) select(matches[0].id);
              else if (matchMedia("(pointer:coarse)").matches) e.currentTarget.blur();
            }
            if (e.key === "Escape") set("");
          }}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {term.trim() && (
        <>
          <p role="status" className="note">
            {!matches.length
              ? "Sin coincidencias. Elige un lugar distinto al del otro lado."
              : matches.length === 1
                ? "Un resultado. Pulsa Intro para elegirlo."
                : matches.length > 8
                  ? "Primeros 8 de " + format(matches.length) + " resultados. Escribe más letras para filtrar."
                  : matches.length + " resultados"}
          </p>
          <div className="town-results">
            {matches.slice(0, 8).map((m) => (
              <button key={m.id} className="split" onClick={() => select(m.id)}>
                {m.title}
                <Icon name="next" size={16} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function MunicipalComparison() {
  const [pair, setPair] = useState(() => comparisonStart());
  const [extent, change] = useState(0);
  useEffect(() => {
    function initial() {
      const [id, scope, ...other] = location.hash.slice(1).split("/");
      const index = extents.findIndex((e) => e.id === scope);
      if (!byCode.has(id) || index < 0 || other.length) return;
      setPair(comparisonStart(id));
      change(index);
    }
    initial();
    window.addEventListener("hashchange", initial);
    return () => window.removeEventListener("hashchange", initial);
  }, []);
  const rows = pair.map((k) => byCode.get(k)!);
  return (
    <section className="municipal-comparison">
      <div className="pair-grid">
        {rows.map((town, i) => (
          <TownField
            key={i}
            town={town}
            side={i ? "B" : "A"}
            exclude={pair[1 - i]}
            choose={(code) => setPair(pair.map((id, j) => (i === j ? code : id)))}
          />
        ))}
      </div>
      <label>
        Presencia alrededor de la manzana
        <MenuPicker
          label="Presencia alrededor de la manzana"
          value={extent}
          options={numbered(extents.map((v) => v.label))}
          choose={change}
        />
      </label>
      <p className="note">
        Las claves del censo distinguen lugares con el mismo nombre. Tus búsquedas se hacen en este dispositivo.
      </p>
      <div className="pair-grid">
        {amenities.map((field, i) => (
          <article className="panel" key={field.id}>
            <h2>{field.label}</h2>
            {rows.map((town) => {
              const { count, n, value } = measure(town, i, extent);
              return (
                <div key={town.code} className="reading">
                  <div className="split">
                    <a href={urbanLink(regionFor(town.code), { code: town.code, topic: i, extent })}>
                      {town.name} · {town.code}
                    </a>
                    <b>{urbanPercent(value)}</b>
                  </div>
                  {value !== null && (
                    <div className="bar">
                      <span style={{ width: value + "%" }} />
                    </div>
                  )}
                  <span className="note">
                    {n
                      ? format(count) + " de " + format(n) + " manzanas clasificadas"
                      : town.blocks
                        ? "Todas las manzanas sin especificar"
                        : "Sin manzanas en el archivo"}
                  </span>
                </div>
              );
            })}
          </article>
        ))}
      </div>
    </section>
  );
}
