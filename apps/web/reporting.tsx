"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { channel, placeFor, reportPlaces, serviceDirectory } from "@miracalle/contracts/places.ts";
import { regions } from "@miracalle/contracts/urban.ts";
import {
  draftLocation,
  draftTopic,
  DraftError,
  forReview,
  localToday,
  readReceipt,
  type Draft,
} from "@miracalle/contracts/drafts.ts";
import {
  categories,
  reportText,
  statuses,
  validateObservation,
  validateReport,
  aiConsent,
  publicConsent,
  termsConsent,
  type Category,
} from "@miracalle/contracts/reports.ts";
import { forZone, problems, zoneSummary } from "@miracalle/contracts/zones.ts";
import {
  approximate,
  codeAt,
  reportAreaId,
  reportCenter,
  nearbyCrossing,
  type Junction,
  type Camera,
} from "@miracalle/contracts/streets.ts";
import { webGrant } from "./integrity";
import { uploadNotice, zoneNotice, zoneVersion, type UploadNotice } from "@miracalle/contracts/integrity.ts";
import { uploadSummary } from "@miracalle/contracts/policy.ts";
import { createDraft, drafts, newToken, preparePhoto, removeDraft, reportAPI } from "./browser-store";
import { StreetMap, StreetSearch, type Cartography } from "./street-map";
import { usePhotoMode } from "@miracalle/report-ui/photo";
import { browserPhotos } from "./photo";
import { MenuPicker, numbered } from "./menu-picker";
import Icon from "./icon";
import { useDialogViewport } from "./keyboard";

type Stage = "write" | "review" | "list" | "detail" | "delete" | "withdraw" | "discard";
const permissions = [aiConsent, publicConsent, termsConsent];
const zonePermissions = [
  "Acepto que OpenAI revise la categoría y el problema elegido.",
  "Autorizo publicar el problema, la zona y la fecha en Miracalle.",
  "Tengo 18 años o más y acepto los términos y el aviso de privacidad.",
];
const blankChecks = () => [false, false, false];
const title = {
  write: "Nuevo reporte",
  review: "Revisar reporte",
  list: "Mis reportes",
  detail: "Mi reporte",
  delete: "¿Eliminar borrador?",
  withdraw: "¿Retirar el reporte?",
  discard: "¿Descartar los cambios?",
};
function ReportPlace({
  value,
  region,
  choose,
}: {
  value: string;
  region: string;
  choose: (id: string, state: string) => void;
}) {
  const towns = useMemo(
    () =>
      region
        ? serviceDirectory
            .filter((t) => t.code.startsWith(region))
            .sort((a, b) => a.name.localeCompare(b.name, "es-MX"))
        : [],
    [region],
  );
  return (
    <>
      <label>
        {region ? "Estado" : "Ciudad o alcaldía"}
        <select
          value={region ? "estado-" + region : value}
          onChange={(e) => {
            const id = e.target.value;
            if (id.startsWith("estado-")) choose("", id.slice(7));
            else choose(id, "");
          }}
        >
          <option value="">Elegir ciudad o alcaldía</option>
          {reportPlaces.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {a.district ? "CDMX" : a.state}
            </option>
          ))}
          <optgroup label="Otros municipios por estado">
            {regions
              .filter((r) => r.code !== "09")
              .map((r) => (
                <option key={r.code} value={"estado-" + r.code}>
                  {r.name}
                </option>
              ))}
          </optgroup>
        </select>
      </label>
      {region && (
        <label>
          Municipio
          <select value={value} onChange={(e) => choose(e.target.value, region)}>
            <option value="">Elegir municipio</option>
            {towns.map((t) => (
              <option key={t.code} value={t.area}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
function newDraft(topic: Category, area = ""): Draft {
  return { id: crypto.randomUUID(), topic, street: "", summary: "", area, observed: localToday() };
}
export function Reporting({
  start,
  initialTopic,
  initialArea,
  cam,
  data,
  close,
  automatic,
}: {
  automatic: boolean;
  initialArea?: string;
  initialTopic: Category;
  start: "reportar" | "mis-reportes";
  cam: Camera;
  data?: Cartography;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const description = useRef<HTMLTextAreaElement>(null);
  useDialogViewport(dialog);
  const verification = useRef<HTMLDialogElement>(null);
  const [item, setItem] = useState<Draft>(() => newDraft(initialTopic, initialArea));
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [canCapture, setCanCapture] = useState(false);
  const [saved, setSaved] = useState<Draft[]>([]);
  const [stage, setStage] = useState<Stage>(start === "reportar" ? "write" : "list");
  const [fromList, setFromList] = useState(start === "mis-reportes");
  const [stateFilter, filterByState] = useState("");
  const region = item.area.startsWith("mx-") ? item.area.slice(3, 5) : stateFilter;
  const [chosen, setMap] = useState<Camera>();
  const [junctions, setJunctions] = useState<Junction[]>([]);
  const [checks, setChecks] = useState(blankChecks);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<UploadNotice>();
  const [zones, setZones] = useState(false);
  const enabled = zones || (!!notice && !item.zoneKey);
  const zonePreview = zones && stage === "review";
  const problem = zoneSummary(item.topic, item.zoneProblem ?? -1);
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const [touched, setTouched] = useState(false);
  const [copied, setCopied] = useState(false);
  const running = useRef(false);
  const area = placeFor(item.area);
  const map = useMemo<Camera>(() => {
    if (chosen) return chosen;
    const spot = area && reportCenter(data?.atlas, area.id);
    return spot ? { x: spot.x, y: spot.y, scale: 1.5 } : { ...cam, scale: Math.max(2.4, cam.scale) };
  }, [area, chosen, cam, data?.atlas]);
  const contact = !item.unclassified && area && channel(area, item.topic);
  const share = !item.unclassified && reportText(item);
  const receipt = item.receipt;
  const needsUpdate = item.pending || receipt?.status === "published";
  const showMap = area ? !!area.district || area.id === "toluca" || area.id === "chalco" : !region;
  const displayedPin =
    item.pin && ((enabled && stage === "review") || (item.zoneKey && stage === "detail"))
      ? approximate(item.pin)
      : item.pin;
  const canEdit = !receipt && !item.pending;
  const updating = stage === "write" || stage === "review";
  const confirm = stage === "discard" || stage === "delete" || stage === "withdraw";

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    let active = true;
    if (process.env.NODE_ENV === "development")
      return () => {
        el.close();
      };
    reportAPI("estado")
      .then((r) => {
        if (!active) return;
        const version = document.documentElement.dataset.zones;
        if (version) setZones(version === zoneVersion && zoneNotice(r));
        else setNotice(uploadNotice(r));
      })
      .catch(() => {});
    return () => {
      active = false;
      el.close();
    };
  }, []);
  useEffect(() => {
    if (stage !== "write" || junctions.length) return;
    let active = true;
    fetch("/previews/map/junctions.json")
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (active) setJunctions(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [stage, junctions.length]);
  useEffect(() => {
    if (stage !== "write" || item.streetSource !== "pin" || !item.pin || !data || !junctions.length) return;
    const street = nearbyCrossing(data.base.roads, junctions, item.pin);
    setItem((old) =>
      old.pin === item.pin && old.streetSource === "pin" && old.street !== street ? { ...old, street } : old,
    );
  }, [item.pin, data, junctions, item.streetSource, stage]);
  useEffect(() => {
    let active = true;
    if (stage === "list")
      drafts()
        .then((r) => {
          if (active) setSaved(r);
        })
        .catch(() => {
          if (active) setError("No se pudieron abrir los borradores.");
        });
    const box = dialog.current?.querySelector(".compose-content");
    box?.scrollTo(0, 0);
    return () => {
      active = false;
    };
  }, [stage]);

  useEffect(() => {
    if (!changed && !busy) return;
    function confirmClose(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", confirmClose);
    return () => window.removeEventListener("beforeunload", confirmClose);
  }, [changed, busy]);
  function step(next: Stage) {
    setError("");
    setCopied(false);
    setStage(next);
  }
  function exit() {
    if (busy) return;
    if (stage === "discard") {
      step("write");
      return;
    }
    if (updating && changed) {
      step("discard");
      return;
    }
    close();
  }
  function patch(values: Partial<Draft>) {
    setChecks(blankChecks());
    setError("");
    setChanged(true);
    setItem((old) => ({
      ...old,
      ...values,
      ...(values.topic && values.topic !== old.topic ? { zoneProblem: undefined } : {}),
    }));
  }
  const smart = usePhotoMode(browserPhotos, item, automatic && !fromList, patch, stage === "write");
  const issueOptions: [Category | "smart" | "pending", string][] = (Object.keys(categories) as Category[]).map(
    (key) => [key, categories[key]],
  );
  if (smart.available) issueOptions.unshift(["smart", "Inteligente"]);
  else if (item.unclassified) issueOptions.unshift(["pending", "Elegir categoría"]);
  useEffect(() => {
    if (!("capture" in document.createElement("input")) || !matchMedia("(pointer:coarse)").matches) return;
    let active = true;
    navigator.mediaDevices
      ?.enumerateDevices?.()
      .then((devices) => {
        if (active) setCanCapture(devices.some((device) => device.kind === "videoinput"));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  function pickPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void run(async () => patch({ photo: await preparePhoto(file) }));
  }
  function point(next: Camera, street?: string) {
    filterByState("");
    setTouched(true);
    setMap(next);
    const code = data && codeAt(data.atlas, next);
    const area = code && reportAreaId(code);
    patch(draftLocation(item, area || "", next, street));
  }
  function openDraft(d: Draft) {
    filterByState("");
    setItem(d);
    setChecks(blankChecks());
    setChanged(false);
    setFromList(true);
    setMap(d.pin ? { ...(d.zoneKey ? approximate(d.pin) : d.pin), scale: 3 } : undefined);
    setTouched(!!d.pin);
    step("detail");
  }
  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error && e.name === "Error" ? e.message : "No pudimos confirmar el cambio. Vuelve a intentar.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function keep(d: Draft) {
    const saved = await createDraft(smart.needsChoice ? { ...d, unclassified: true } : d);
    setItem(saved);
    setChanged(false);
    setFromList(true);
    step("detail");
  }
  async function submit() {
    if (!enabled || !checks.every(Boolean) || (item.receipt && item.receipt.status !== "reviewing")) return;
    const body = zones ? forZone(item, checks) : forReview(item, checks);
    const zoneKey = zones ? (item.zoneKey ?? newToken()) : undefined;
    const grant = await webGrant(body, verification.current, zoneKey);
    const pending = await createDraft({ ...item, pending: true, zoneKey });
    setChanged(false);
    setItem(pending);
    try {
      const receipt = readReceipt(await reportAPI("reportes", "POST", body, grant, zoneKey), item.id);
      await keep({ ...pending, receipt, pending: receipt.status === "reviewing" });
    } catch (e) {
      if (e instanceof DraftError && !item.pending) {
        setItem(await createDraft({ ...pending, pending: false }));
        setFromList(true);
        if (item.pin) setMap({ ...item.pin, scale: 2.5 });
        setChecks(blankChecks());
        step("write");
      }
      throw e;
    }
  }
  async function update(method: "GET" | "DELETE") {
    const receipt = readReceipt(
      await reportAPI("me/reportes/" + item.id, method, undefined, undefined, item.zoneKey),
      item.id,
    );
    await keep({ ...item, receipt, pending: receipt.status === "reviewing" });
  }
  function review() {
    if (smart.needsChoice) {
      setError(smart.guidance);
      dialog.current?.querySelector(".compose-content")?.scrollTo(0, 0);
      return;
    }
    const issue = zones ? validateObservation(item) : validateReport(item);
    if (issue) {
      setError(issue);
      return;
    }
    smart.confirmCategory();
    if (item.pin) setMap({ ...(enabled ? approximate(item.pin) : item.pin), scale: 1.55 });
    step("review");
  }
  const back = () => {
    if (stage === "review" && !item.pending) {
      if (item.pin) setMap({ ...item.pin, scale: 2.5 });
      setChecks(blankChecks());
      step("write");
    } else if (confirm) step(stage === "discard" ? "write" : "detail");
    else if (stage === "detail") step("list");
    else if (stage === "write" && fromList && !changed) step("list");
    else exit();
  };
  return (
    <dialog
      ref={dialog}
      className="report-dialog"
      aria-labelledby="report-title"
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
    >
      <dialog className="verify-upload" aria-label="Verificar envío" ref={verification}>
        <h3>Verificar envío</h3>
        <div />
        <button onClick={() => verification.current?.close()}>Cancelar</button>
      </dialog>
      <div className="compose-frame">
        <div className="compose-bar">
          <button
            className="icon-act"
            onClick={back}
            disabled={busy}
            aria-label={stage === "list" || (stage === "write" && !fromList) ? "Cerrar" : "Volver"}
          >
            <Icon name={stage === "list" || (stage === "write" && !fromList) ? "close" : "back"} />
          </button>
          <h2 id="report-title">{stage === "write" && fromList ? "Editar reporte" : title[stage]}</h2>
          {stage === "write" ? (
            <button className="submit-report" disabled={busy} onClick={review}>
              Revisar
            </button>
          ) : stage === "review" ? (
            <button
              className="submit-report"
              disabled={busy || (enabled ? !checks.every(Boolean) || (zones && !problem) : item.pending)}
              onClick={() => void run(() => (enabled ? submit() : keep(item)))}
            >
              {busy && enabled ? "Enviando…" : enabled ? "Publicar" : "Guardar"}
            </button>
          ) : stage === "list" ? (
            <button
              className="icon-act"
              disabled={busy}
              aria-label="Nuevo reporte"
              onClick={() => {
                filterByState("");
                setItem(newDraft(initialTopic));
                setMap(undefined);
                setTouched(false);
                setChecks(blankChecks());
                setChanged(false);
                setFromList(false);
                step("write");
              }}
            >
              <Icon name="plus" />
            </button>
          ) : stage === "detail" ? (
            <details className="item-menu">
              <summary aria-label="Más opciones">
                <Icon name="more" />
              </summary>
              <div onClick={(e) => e.currentTarget.parentElement?.removeAttribute("open")}>
                {canEdit && enabled && (
                  <button disabled={busy} onClick={() => step("write")}>
                    Editar borrador
                  </button>
                )}
                {share && canEdit && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await navigator.clipboard.writeText(share);
                        setCopied(true);
                      })
                    }
                  >
                    Copiar texto
                  </button>
                )}
                {needsUpdate && (
                  <button disabled={busy} onClick={() => void run(() => update("GET"))}>
                    Actualizar estado
                  </button>
                )}
                <button
                  className="destructive"
                  disabled={busy}
                  onClick={() => step(needsUpdate ? "withdraw" : "delete")}
                >
                  {needsUpdate ? "Retirar de Miracalle" : "Eliminar copia local"}
                </button>
              </div>
            </details>
          ) : (
            <span />
          )}
        </div>
        {error && (
          <p role="alert" className="invalid">
            {error}
          </p>
        )}
        <div className="compose-content">
          {stage === "write" && (
            <>
              <fieldset disabled={busy} className="entry-fields">
                <div className="evidence">
                  {item.photo && (
                    <figure className="entry-photo">
                      <img alt="Foto de tu reporte" src={"data:image/jpeg;base64," + item.photo} />
                      <details className="item-menu">
                        <summary aria-label="Opciones de la foto">
                          <Icon name="more" />
                        </summary>
                        <div onClick={(e) => e.currentTarget.closest("details")?.removeAttribute("open")}>
                          {canCapture && <button onClick={() => camera.current?.click()}>Tomar otra foto</button>}
                          <button onClick={() => library.current?.click()}>Cambiar foto</button>
                          <button className="destructive" onClick={() => patch({ photo: undefined })}>
                            Quitar foto
                          </button>
                        </div>
                      </details>
                    </figure>
                  )}
                  {canCapture && (
                    <label className="upload" hidden={!!item.photo}>
                      <Icon name="camera" />
                      Tomar foto
                      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={pickPhoto} />
                    </label>
                  )}
                  <label className="upload" hidden={!!item.photo}>
                    <Icon name={canCapture ? "image" : "camera"} />
                    {canCapture ? "Fototeca" : "Agregar foto"}
                    <input ref={library} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto} />
                  </label>
                </div>
                {zones && <p className="photo-hint">Tu foto y tus notas se quedan en este dispositivo.</p>}
                <label>
                  Problema
                  <MenuPicker
                    label="Problema"
                    smart={smart.available}
                    value={smart.active ? "smart" : item.unclassified ? "pending" : item.topic}
                    options={issueOptions}
                    choose={(value) => {
                      if (value === "smart") smart.choose();
                      else if (value !== "pending") smart.manual(value);
                    }}
                  />
                </label>
                {smart.hint && (
                  <p role="status" className="photo-hint">
                    {smart.hint}
                  </p>
                )}
                {smart.finding && (
                  <div className="photo-suggestion" role="status">
                    <strong>{categories[smart.finding.topic]}</strong>
                    {!item.summary.trim() && <p>{smart.finding.summary}</p>}
                    <button onClick={smart.accept}>Usar sugerencia</button>
                  </div>
                )}
                {data && showMap && (
                  <div className="pick-location">
                    <StreetSearch cam={map} data={data} pick={(next) => point(next, next.street)} />
                    <StreetMap data={data} cam={map} onCamera={point} choosing />
                    {!touched && (
                      <button className="use-center" onClick={() => point(map)}>
                        Usar este punto
                      </button>
                    )}
                    {touched && !item.pin && (
                      <p>
                        Fuera de cobertura. Elige la ciudad{zones ? " para publicar sin punto" : " y escribe la calle"}.
                      </p>
                    )}
                  </div>
                )}
                <ReportPlace
                  value={item.area}
                  region={region}
                  choose={(id, state) => {
                    filterByState(state);
                    setMap(undefined);
                    setTouched(false);
                    patch(draftLocation(item, id));
                  }}
                />
                <label>
                  Calle y cruce{zones && " · Privado, opcional"}
                  <input
                    autoCorrect="off"
                    enterKeyHint="next"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        description.current?.focus();
                      }
                    }}
                    value={item.street}
                    placeholder="Sin número de casa"
                    autoComplete="off"
                    maxLength={90}
                    onChange={(e) => patch({ street: e.target.value, streetSource: undefined })}
                  />
                </label>
                <label>
                  {zones ? "Notas privadas · Opcional" : "¿Qué pasó?"}
                  <textarea
                    ref={description}
                    value={item.summary}
                    rows={3}
                    placeholder="Describe el problema sin incluir datos personales"
                    maxLength={500}
                    onChange={(e) => patch({ summary: e.target.value })}
                  />
                </label>
                <label>
                  Fecha
                  <input
                    type="date"
                    value={item.observed}
                    min="2000-01-01"
                    max={localToday()}
                    onChange={(e) => patch({ observed: e.target.value })}
                  />
                </label>
              </fieldset>
            </>
          )}
          {(stage === "review" || stage === "detail") && (
            <div className="report-preview">
              <p className="report-state">
                {zonePreview
                  ? "Vista pública"
                  : stage === "review"
                    ? "Vista previa"
                    : receipt
                      ? statuses[receipt.status]
                      : item.pending
                        ? "Envío por confirmar"
                        : "Borrador privado"}
              </p>
              <h3>
                {draftTopic(item)}
                {!zonePreview && !item.zoneKey && item.street && " · " + item.street}
              </h3>
              <p>{[area?.label, item.observed].filter(Boolean).join(" · ")}</p>
              {zonePreview && !item.pending ? (
                <fieldset className="entry-fields" disabled={busy}>
                  <label>
                    Problema que se publicará
                    <MenuPicker
                      label="Problema que se publicará"
                      value={item.zoneProblem ?? -1}
                      options={[[-1, "Elegir problema"], ...numbered(problems[item.topic])]}
                      choose={(value) => patch({ zoneProblem: value })}
                    />
                  </label>
                </fieldset>
              ) : (
                <>
                  {problem && <p>{problem}</p>}
                  {!item.zoneKey && item.summary && <p>{item.summary}</p>}
                </>
              )}
              {data && displayedPin && (
                <div className="preview-location">
                  <StreetMap data={data} cam={map} onCamera={setMap} selected={displayedPin} locate={false} />
                </div>
              )}
              {zonePreview ? (
                <p className="private-state">
                  {displayedPin ? "Zona aproximada de 250 m." : "Se mostrará solo la ciudad o el municipio."} La foto,
                  la calle escrita y tus notas son privadas.
                </p>
              ) : (
                displayedPin &&
                enabled &&
                stage === "review" && <p>El punto público se redondea a una cuadrícula de 250 m.</p>
              )}
              {item.zoneKey && stage === "detail" && (item.street || item.summary || item.photo) && (
                <>
                  <p className="report-state">Solo en este dispositivo</p>
                  {item.street && <p>{item.street}</p>}
                  {item.summary && <p>{item.summary}</p>}
                </>
              )}
            </div>
          )}
          {item.photo && ((!zonePreview && stage === "review") || stage === "detail") && (
            <figure className="entry-photo">
              <img alt="Foto de tu reporte" src={"data:image/jpeg;base64," + item.photo} />
            </figure>
          )}
          {stage === "review" &&
            (enabled ? (
              <fieldset className="permissions" disabled={busy}>
                <legend>Antes de publicar</legend>
                {notice && (
                  <p>
                    <b>Responsable del tratamiento</b>
                    <br />
                    {notice.publisher} · {notice.address}
                  </p>
                )}
                <p>
                  {zones
                    ? "Cloudflare Turnstile usa tu IP y datos del navegador para frenar abusos. Puedes retirar el reporte desde Mis reportes."
                    : uploadSummary}
                </p>
                <p>
                  <a href="/privacidad" target="_blank" rel="noreferrer">
                    Aviso de privacidad completo
                  </a>{" "}
                  ·{" "}
                  <a href="/terminos" target="_blank" rel="noreferrer">
                    Términos
                  </a>
                </p>
                {(zones ? zonePermissions : permissions).map((label, i) => (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={checks[i]}
                      onChange={(e) => setChecks(checks.map((v, n) => (n === i ? e.target.checked : v)))}
                    />
                    {label}
                  </label>
                ))}
                {!item.pending && <button onClick={() => void run(() => keep(item))}>Guardar como borrador</button>}
              </fieldset>
            ) : (
              <p className="private-state">
                {item.pending
                  ? "Envío sin confirmar. Tu copia sigue disponible."
                  : "Guarda este borrador en tu navegador. Aún no se puede publicar."}
              </p>
            ))}
          {stage === "detail" && (
            <>
              {copied && <p role="status">Texto copiado</p>}
              {canEdit && (
                <button
                  className="detail-action"
                  disabled={busy}
                  onClick={() => (enabled && !item.unclassified ? review() : step("write"))}
                >
                  {enabled && !item.unclassified ? "Revisar para publicar" : "Editar borrador"}
                </button>
              )}
              {item.pending && enabled && (
                <button disabled={busy} onClick={() => step("review")}>
                  Reintentar envío
                </button>
              )}
              {receipt?.status === "published" && <a href={receipt.path}>Ver publicación</a>}
              {receipt?.status === "private" && (
                <p>
                  La revisión no autorizó la publicación. <a href="/ayuda">Pedir una revisión</a>
                </p>
              )}
              {contact && (
                <a className="official-source" href={contact.url} target="_blank" rel="noreferrer">
                  {contact.title}
                  <Icon name="external" size={18} />
                </a>
              )}
            </>
          )}
          {stage === "list" &&
            (!saved.length ? (
              <div className="empty-reports">
                <h3>No tienes reportes guardados</h3>
              </div>
            ) : (
              <ul className="request-list">
                {saved.map((d) => (
                  <li key={d.id}>
                    <button onClick={() => openDraft(d)}>
                      <span className="request-copy">
                        <strong>
                          {draftTopic(d)} · {d.street || placeFor(d.area)?.label || "Sin calle"}
                        </strong>
                        <span>
                          {d.receipt
                            ? statuses[d.receipt.status]
                            : d.pending
                              ? "Envío por confirmar"
                              : "Borrador privado"}{" "}
                          · {d.observed}
                        </span>
                      </span>
                      <Icon name="next" />
                    </button>
                  </li>
                ))}
              </ul>
            ))}
          {confirm && (
            <div className="permissions">
              <p>
                {stage === "withdraw"
                  ? "Se retirará la publicación. Tu copia local se conserva."
                  : stage === "delete"
                    ? "Se borrarán el texto y la foto de este navegador."
                    : "Perderás los cambios sin guardar."}
              </p>
              {stage === "discard" && (
                <button disabled={busy} onClick={() => void run(() => keep(item))}>
                  Guardar borrador
                </button>
              )}
              <button
                className="destructive"
                disabled={busy}
                onClick={() => {
                  if (stage === "discard") close();
                  else if (stage === "withdraw") void run(() => update("DELETE"));
                  else
                    void run(async () => {
                      await removeDraft(item);
                      setSaved((old) => old.filter((d) => d.id !== item.id));
                      step("list");
                    });
                }}
              >
                {stage === "discard" ? "Descartar" : stage === "withdraw" ? "Retirar" : "Eliminar"}
              </button>
              <button onClick={back} disabled={busy}>
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
