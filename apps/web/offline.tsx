"use client";
import { useEffect, useState } from "react";
import Icon from "./icon";

type Plan = { version: string; bytes: number; files: { path: string; integrity: string }[] };
const owned = async () => (await caches.keys()).filter((k) => /^miracalle-mapas-[a-f0-9]{20}$/.test(k));
const key = (plan: Plan) => "miracalle-mapas-" + plan.version;
const supported = () => "serviceWorker" in navigator && "caches" in window && window.isSecureContext;

async function getPlan(): Promise<Plan> {
  const res = await fetch("/mapas-offline.json", {
    cache: "no-store",
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error();
  const plan: Plan = await res.json();
  if (
    !/^[a-f0-9]{20}$/.test(plan.version) ||
    !Array.isArray(plan.files) ||
    !plan.files.length ||
    !plan.files.every(
      (f) => /^\/(?!\/)[a-zA-Z0-9_./-]*$/.test(f.path) && /^sha256-[a-zA-Z0-9+/]{43}=$/.test(f.integrity),
    )
  )
    throw Error();
  return plan;
}

export function Offline() {
  const [saved, setSaved] = useState("");
  const [disabled, disable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [plan, setPlan] = useState<Plan>();
  useEffect(() => {
    let current = true;
    async function inspect() {
      try {
        if (!supported()) throw Error();
        for (const cacheName of (await owned()).reverse()) {
          if (await caches.match("/app", { cacheName, ignoreVary: true })) {
            if (current) setSaved(cacheName);
            break;
          }
        }
        if (current) disable(false);
        const update = await getPlan().catch(() => undefined);
        if (current) setPlan(update);
      } catch {
        if (current) setNotice("Este navegador no permite guardar la copia. Puedes consultar los mapas en línea.");
      }
    }
    void inspect();
    return () => {
      current = false;
    };
  }, []);
  async function save() {
    setBusy(true);
    setNotice("Guardando los mapas en este dispositivo…");
    try {
      const latest = await getPlan();
      const prior = await owned();
      const cacheName = key(latest);
      const timeout = AbortSignal.timeout(90_000);
      const requests = latest.files.map(
        (f) =>
          new Request(f.path, {
            integrity: f.integrity,
            cache: "reload",
            credentials: "omit",
            mode: "same-origin",
            redirect: "error",
            signal: timeout,
          }),
      );
      const cache = await caches.open(cacheName);
      try {
        await cache.addAll(requests);
        const registration = await navigator.serviceWorker.register("/mapas-sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        // ready can resolve with the previous worker, which cannot serve offline street data.
        const next = registration.installing ?? registration.waiting ?? registration.active;
        if (!next) throw Error();
        if (next.state !== "activated")
          await new Promise<void>((resolve, reject) => {
            const limit = AbortSignal.timeout(15000);
            next.addEventListener(
              "statechange",
              () => {
                if (next.state === "activated") resolve();
                if (next.state === "redundant") reject(Error());
              },
              { signal: limit },
            );
            limit.addEventListener("abort", () => reject(limit.reason), { once: true });
          });
      } catch (error) {
        if (!prior.includes(cacheName)) await caches.delete(cacheName);
        throw error;
      }
      setSaved(cacheName);
      setPlan(latest);
      setNotice("Mapas guardados. Puedes abrirlos en este navegador sin conexión.");
      await Promise.allSettled(prior.filter((k) => k !== cacheName).map((k) => caches.delete(k)));
    } catch {
      setNotice("No se completó la descarga. Comprueba tu conexión y el espacio disponible e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await Promise.all((await owned()).map((k) => caches.delete(k)));
      setSaved("");
      const registration = await navigator.serviceWorker.getRegistration("/");
      if (registration?.active?.scriptURL === location.origin + "/mapas-sw.js") await registration.unregister();
      setNotice("Se eliminó la copia de este navegador.");
    } catch {
      setNotice("No se pudo confirmar la eliminación. Revisa el almacenamiento del sitio en el navegador.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel offline" id="sin-conexion">
      <div className="eyebrow">
        {saved ? (plan && key(plan) !== saved ? "Actualización disponible" : "Copia guardada") : "Sin conexión"}
      </div>
      <h2>Mapas para llevar</h2>
      <p>
        Guarda los mapas de las 32 entidades, los comparadores y las guías. Las fichas de ciudades, los archivos CSV y
        los portales oficiales requieren internet.
      </p>
      <div className="links">
        <button className="btn" disabled={disabled || busy} onClick={() => void save()}>
          <Icon name="download" />
          {saved ? "Actualizar mapas" : "Guardar mapas"}
          {plan && " · " + (plan.bytes / 1e6).toFixed(1) + " MB"}
        </button>
        {saved && (
          <button className="arrow" disabled={busy} onClick={() => void remove()}>
            Borrar copia
          </button>
        )}
      </div>
      <div className="offline-status" role="status">
        {notice}
      </div>
      <p className="note">
        La copia se guarda aquí hasta que la borres o el navegador libere espacio. Actualízala cuando tengas conexión
        para recibir los cambios.
      </p>
      <noscript>
        <p>Activa JavaScript para guardar la copia.</p>
      </noscript>
    </section>
  );
}
