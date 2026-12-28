"use client";

import { useEffect, useRef, useState } from "react";
import { readPins, type CommunityPin } from "@miracalle/contracts/drafts.ts";
import { reportAPI } from "./browser-store";
import Icon from "./icon";

export function useCommunity(hidden: boolean) {
  const [enabled, setEnabled] = useState(false);
  const [feed, setFeed] = useState<ReturnType<typeof readPins>>();
  const [error, setError] = useState(false);
  const [tick, reload] = useState(0);
  useEffect(() => {
    if (process.env.NODE_ENV === "development" || hidden) return;
    let active = true;
    let seq = 0;
    const refresh = async () => {
      const req = ++seq;
      try {
        const state = await reportAPI<{ accepting: boolean }>("estado");
        if (!active || req !== seq) return;
        const open = state.accepting === true;
        setEnabled(open);
        setError(false);
        if (!open) {
          setFeed(undefined);
          return;
        }
        const next = readPins(await reportAPI("public/mapa"));
        if (active && req === seq) setFeed(next);
      } catch {
        if (active && req === seq) {
          setError(true);
          setFeed(undefined);
        }
      }
    };
    void refresh();
    const visibility = () => {
      if (document.hidden) {
        seq++;
        setFeed(undefined);
      } else void refresh();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [hidden, tick]);
  return { enabled, feed, error, retry: () => reload((n) => n + 1) };
}

export function NeighborList({
  rows,
  more,
  error,
  ready,
  selection,
  reset,
  retry,
}: {
  rows: CommunityPin[];
  more?: boolean;
  error: boolean;
  ready: boolean;
  selection: boolean;
  reset: () => void;
  retry: () => void;
}) {
  return (
    <>
      <div className="report-results">
        {selection && (
          <button className="view-back" onClick={reset}>
            <Icon name="back" size={18} />
            Ver toda la zona
          </button>
        )}
        <div className="section-name">
          <h2>En Miracalle</h2>
          <a href="/reportes">Directorio</a>
        </div>
        <span className="response-count">Puntos aproximados{more ? " · 500 más recientes" : ""}</span>
      </div>
      {error ? (
        <div className="nothing">
          <button onClick={retry}>Sin conexión. Reintentar</button>
        </div>
      ) : !ready ? (
        <p role="status" className="nothing">
          Cargando reportes…
        </p>
      ) : !rows.length ? (
        <div className="nothing">
          <p>Sin reportes en esta zona.</p>
          <a href="/reportes">Ver directorio</a>
        </div>
      ) : (
        <ul className="request-list">
          {rows.map((row) => (
            <li key={row.path}>
              <a className="neighbor-link" href={row.path}>
                <Icon name="pin" />
                <span className="request-copy">
                  <strong>{row.title}</strong>
                  <span>{row.observed}</span>
                </span>
                <Icon name="next" size={17} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function FlagDialog({ slug, close }: { slug: string; close: () => void }) {
  const zones = typeof document !== "undefined" && !!document.documentElement.dataset.zones;
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    let active = true;
    reportAPI<{ title: string }>("public/casos/" + slug)
      .then((row) => {
        if (active) setTitle(row.title);
      })
      .catch(() => {
        if (active) setMessage("No se pudo consultar esta publicación.");
      });
    return () => {
      active = false;
      el.close();
    };
  }, [slug]);
  async function submit() {
    if (!reason || busy || !title) return;
    setBusy(true);
    try {
      await reportAPI("public/casos/" + slug + "/avisar", "POST", { reason });
      setTitle("");
      const hidden = zones ? "Reporte oculto en el mapa de este navegador." : "Autor bloqueado en este navegador.";
      setMessage(reason === "bloquear" ? hidden : "Aviso recibido. " + hidden);
    } catch {
      setMessage("No se pudo guardar el aviso. Escríbenos a soporte@miracalle.mx.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      className="report-dialog"
      ref={ref}
      aria-labelledby="flag-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="compose-frame">
        <div className="compose-bar">
          <button className="icon-act" disabled={busy} aria-label="Cerrar" onClick={close}>
            <Icon name="close" />
          </button>
          <h2 id="flag-title">{zones ? "Avisar u ocultar" : "Avisar o bloquear"}</h2>
          {title && (
            <button className="submit-report" disabled={!reason || busy} onClick={() => void submit()}>
              Confirmar
            </button>
          )}
        </div>
        <div className="compose-content">
          {message && <p role="status">{message}</p>}
          {title && (
            <fieldset className="permissions" disabled={busy}>
              <legend>{title}</legend>
              <p>
                Ocultarás {zones ? "este reporte en el mapa" : "los reportes del autor"} en este navegador. Los avisos
                de privacidad retiran el reporte de inmediato.
              </p>
              {Object.entries({
                privacidad: "Datos personales",
                abuso: "Abuso o contenido ofensivo",
                erroneo: "Información incorrecta",
                bloquear: zones ? "Solo ocultar el reporte" : "Solo bloquear al autor",
              }).map(([key, label]) => (
                <label key={key}>
                  <input name="reason" type="radio" checked={reason === key} onChange={() => setReason(key)} />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
        </div>
      </div>
    </dialog>
  );
}
