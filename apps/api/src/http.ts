import { timingSafeEqual } from "node:crypto";
import { placeFor } from "@miracalle/contracts/places.ts";
import { uuid } from "@miracalle/contracts/reports.ts";
import { noticeVersion, zoneVersion } from "@miracalle/contracts/integrity.ts";
import { hash, Invalid, jsonBody, submission } from "./inputs.ts";
import { pages } from "./pages.ts";
import type { Store } from "./store.ts";
import { challenge, consumeGrant, verifyUpload } from "./uploads.ts";
import type { Providers } from "./providers.ts";

function accepting(verifiers: Providers, persistent: boolean, zones: boolean) {
  const full =
    process.env.MIRACALLE_REPORTS === "enabled" &&
    process.env.MIRACALLE_PUBLISHER?.trim() &&
    process.env.MIRACALLE_ADDRESS?.trim();
  return !!(
    persistent &&
    (zones || full) &&
    process.env.MIRACALLE_DECISIONS_KEY?.trim() &&
    process.env.MIRACALLE_ADMIN_TOKEN?.match(/^[a-f0-9]{64}$/) &&
    verifiers.ready()
  );
}
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
const unauthorized = () => new Invalid("Se requiere autorización.", 401);
const notFound = () => new Invalid("No disponible.", 404);
const tokenFor = (request: Request) => {
  const token = request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!token) throw unauthorized();
  return token;
};
export async function handle(request: Request, store: Store | undefined, verifiers: Providers) {
  try {
    const url = new URL(request.url),
      path = url.pathname,
      method = request.method;
    const zones = process.env.MIRACALLE_REPORTS === "zones";
    if (request.headers.get("x-miracalle-mode") === "zones" && !zones)
      throw new Invalid("Publicación por zona en pausa.", 503);
    const open = accepting(verifiers, !!store, zones);
    if (method === "GET" && path === "/v1/estado")
      return json(
        open
          ? {
              accepting: true,
              notice: zones
                ? { mode: "zones", version: zoneVersion }
                : {
                    version: noticeVersion,
                    publisher: process.env.MIRACALLE_PUBLISHER,
                    address: process.env.MIRACALLE_ADDRESS,
                  },
            }
          : { accepting: false },
      );
    if (!store) {
      if (!path.startsWith("/v1/")) throw notFound();
      if ((path === "/v1/public/casos" || path === "/v1/public/mapa") && method === "GET")
        return json({ items: [], more: false });
      if (path.startsWith("/v1/public/")) throw notFound();
      throw new Invalid("Los envíos aún no están disponibles.", 503);
    }
    if (!path.startsWith("/v1/")) {
      if (!open || method !== "GET") throw notFound();
      return pages(path, store, zones);
    }
    if (path === "/v1/moderacion") {
      const admin = process.env.MIRACALLE_ADMIN_TOKEN;
      if (
        !admin ||
        !/^[a-f0-9]{64}$/.test(admin) ||
        !timingSafeEqual(Buffer.from(admin), Buffer.from(tokenFor(request)))
      )
        throw unauthorized();
      if (method === "GET") return json(store.flags());
      if (method === "POST") {
        const { path: target, action } = await jsonBody(request, 512);
        if (typeof target !== "string" || !["withdraw", "ban"].includes(action)) throw new Invalid("Acción inválida.");
        store.moderate(target, action === "ban");
        return json({ ok: true });
      }
    }
    if (["/v1/desafio", "/v1/verificar", "/v1/reportes"].includes(path) && method === "POST") {
      if (!open) throw new Invalid("No se están recibiendo reportes. Conserva tu borrador.", 503);
      const owner = hash(tokenFor(request));
      if (path === "/v1/desafio") {
        const input = await jsonBody(request, 512);
        if (input.noticeVersion !== (zones ? zoneVersion : noticeVersion))
          throw new Invalid("Actualiza Miracalle y vuelve a revisar el aviso antes de publicar.", 412);
        if (
          zones &&
          (input.platform !== "web" ||
            Object.keys(input).some((k) => !["platform", "digest", "noticeVersion"].includes(k)))
        )
          throw new Invalid("Verifica el envío desde la web.");
        return json(challenge(store, owner, input));
      }
      if (path === "/v1/verificar") {
        const proof = await jsonBody(request, zones ? 2_500 : 40_000);
        if (zones && Object.keys(proof).some((k) => k !== "nonce" && k !== "token"))
          throw new Invalid("Verificación inválida.");
        return json(await verifyUpload(store, owner, proof, verifiers));
      }
      const digest = consumeGrant(store.db, owner, request);
      const report = submission(await jsonBody(request, zones ? 512 : 1_600_000, digest), zones);
      return json(await store.submit(report, owner, process.env.MIRACALLE_DECISIONS_KEY!, zones));
    }
    const id = path.match(/^\/v1\/me\/reportes\/([^/]+)$/)?.[1];
    if (id && uuid.test(id)) {
      const owner = hash(tokenFor(request));
      if (method === "GET") return json(store.receipt(id, owner));
      if (method === "DELETE") return json(store.withdraw(id, owner));
    }
    if (method === "GET" && !open) throw notFound();
    const viewer = request.headers.has("authorization") ? hash(tokenFor(request)) : "";
    if (method === "GET" && path === "/v1/public/mapa") {
      const pins = store.pins(viewer);
      return json({ items: pins.slice(0, 500), more: pins.length > 500 });
    }
    if (method === "GET" && path === "/v1/public/casos") {
      const area = url.searchParams.get("area") ?? "",
        page = Number(url.searchParams.get("pagina") ?? 1);
      if ((area && !placeFor(area)) || !Number.isSafeInteger(page) || page < 1 || page > 1e6)
        throw new Invalid("Filtro inválido.");
      const rows = store.list(viewer, page, area);
      return json({ items: rows.slice(0, 20), more: rows.length > 20 });
    }
    const match = path.match(/^\/v1\/public\/casos\/([a-z0-9-]{1,160})(?:\/(foto|avisar))?$/);
    if (match) {
      const target = "/reportes/" + match[1];
      if (method === "POST" && match[2] === "avisar") {
        if (!viewer) throw unauthorized();
        const flag = await jsonBody(request, 256);
        if (zones && Object.keys(flag).length !== 1) throw new Invalid("Elige solo el motivo del aviso.");
        store.flag(target, viewer, flag.reason);
        return json({ ok: true });
      }
      const item = store.one(target, viewer);
      if (!item) throw notFound();
      if (method === "GET" && !match[2]) return json(item);
      if (method === "GET" && match[2] === "foto") {
        const photo = store.photo(target);
        if (!photo) throw notFound();
        return new Response(new Uint8Array(photo), {
          headers: { ...headers, "Content-Type": "image/jpeg", "Content-Disposition": "inline" },
        });
      }
    }
    throw notFound();
  } catch (e) {
    if (e instanceof Invalid) return json({ error: e.message }, e.status);
    return json({ error: "No se pudo completar la operación." }, 500);
  }
}
