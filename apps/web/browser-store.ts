import { requestError, type Draft } from "@miracalle/contracts/drafts.ts";
import { uploadHeader } from "@miracalle/contracts/integrity.ts";
import { uuid } from "@miracalle/contracts/reports.ts";

type Table = "borradores" | "acceso";
function access<T>(
  table: Table,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, done: (value: T) => void, abort: (message: string) => void) => void,
) {
  return new Promise<T>((resolve, reject) => {
    const db = indexedDB.open("miracalle", 2);
    let blocked = false;
    db.onupgradeneeded = () => {
      for (const name of ["borradores", "acceso"]) {
        if (!db.result.objectStoreNames.contains(name)) db.result.createObjectStore(name, { keyPath: "id" });
      }
    };
    db.onblocked = db.onerror = () => {
      blocked = true;
      reject(Error("Cierra otras pestañas de Miracalle y revisa el almacenamiento del navegador."));
    };
    db.onsuccess = () => {
      const handle = db.result;
      if (blocked) {
        handle.close();
        return;
      }
      handle.onversionchange = () => handle.close();
      const tx = handle.transaction(table, mode);
      let value: T;
      let error = "No se pudo guardar el cambio en este navegador.";
      const abort = (message: string) => {
        error = message;
        tx.abort();
      };
      tx.oncomplete = () => {
        handle.close();
        resolve(value);
      };
      tx.onabort = () => {
        handle.close();
        reject(Error(error));
      };
      try {
        run(
          tx.objectStore(table),
          (result) => {
            value = result;
          },
          abort,
        );
      } catch {
        abort(error);
      }
    };
  });
}

function modify(item: Draft, remove: boolean) {
  return access<Draft>("borradores", "readwrite", (store, done, abort) => {
    const current = store.get(item.id);
    current.onsuccess = () => {
      const prior = current.result as Draft | undefined;
      if ((prior?.revision ?? 0) !== (item.revision ?? 0) || (!prior && item.revision !== undefined)) {
        abort("El reporte cambió en otra pestaña. Vuelve a Mis reportes para ver la última versión.");
        return;
      }
      if (remove) {
        if (prior?.pending || prior?.receipt?.status === "published") {
          abort("Retira el reporte antes de eliminarlo.");
          return;
        }
        store.delete(item.id);
        done(item);
        return;
      }
      const next = { ...item, revision: (item.revision ?? 0) + 1 };
      store.put(next);
      done(next);
    };
  });
}
export const createDraft = (item: Draft) => modify(item, false);
export const removeDraft = (item: Draft) => modify(item, true);
export async function drafts() {
  return access<Draft[]>("borradores", "readonly", (store, done) => {
    const all = store.getAll();
    all.onsuccess = () =>
      done(
        (all.result as Draft[])
          .filter((item) => uuid.test(item.id))
          .map((item) => ({ ...item, revision: item.revision ?? 0 }))
          .sort((a, b) => b.observed.localeCompare(a.observed)),
      );
  });
}
export async function preparePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 16_000_000)
    throw Error("Elige una foto JPG, PNG o WebP de hasta 16 MB.");
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
    if (Math.min(image.width, image.height) * scale < 100) throw Error("La imagen es demasiado pequeña.");
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("No se pudo preparar la foto.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const body = canvas.toDataURL("image/jpeg", 0.78).split(",")[1];
    if (!body || body.length > 1_500_000) throw Error("Elige otra foto de menor tamaño.");
    return body;
  } finally {
    image.close();
  }
}

export const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, "0")).join("");
function credential(create: boolean) {
  return access<string | undefined>("acceso", create ? "readwrite" : "readonly", (store, done, abort) => {
    const current = store.get("autor");
    current.onsuccess = () => {
      const saved = current.result?.token;
      if (saved && /^[a-f0-9]{64}$/.test(saved)) {
        done(saved);
        return;
      }
      if (!create) {
        done(undefined);
        return;
      }
      if (current.result) {
        abort("No se pudo verificar el acceso a tus reportes.");
        return;
      }
      const token = newToken();
      store.add({ id: "autor", token });
      done(token);
    };
  });
}

export async function reportAPI<T>(
  path: string,
  method = "GET",
  body?: unknown,
  grant?: string,
  zoneKey?: string,
): Promise<T> {
  if (path === "reportes" && method === "POST" && !grant) throw Error("Falta verificar el envío.");
  const token = path === "estado" ? undefined : (zoneKey ?? (await credential(method === "POST")));
  if (!token && path.startsWith("me/")) throw Error("Esta copia no tiene acceso a la publicación.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const result = await fetch("/v1/" + path, {
      method,
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
      headers: token
        ? {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
            ...(grant && path === "reportes" ? { [uploadHeader]: grant } : {}),
          }
        : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!result.ok) throw requestError(path, result.status, (await result.json().catch(() => null))?.error);
    return (await result.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
