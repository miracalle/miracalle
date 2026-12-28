import type {
  DurableObjectState,
  DurableObjectStorage,
  ImagesBinding,
  OidcTokenBinding,
} from "@cloudflare/workers-types";
import { createProviders, playScope, targetPrincipal, type Providers } from "./providers.ts";
import { playProject } from "@miracalle/contracts/integrity.ts";
import { handle } from "./http.ts";
import { Invalid } from "./inputs.ts";
import { Store, type Database } from "./store.ts";

type Images = { [K in "info" | "input"]: (data: NonNullable<Response["body"]>) => ReturnType<ImagesBinding[K]> };
type Env = {
  REPORTS: { getByName: (name: string) => { fetch: (request: Request) => Promise<Response> } };
  IMAGES: Images;
  PLAY_IDENTITY: OidcTokenBinding;
};

function database(storage: DurableObjectStorage): Database {
  const { sql } = storage;
  return {
    exec: (query) => {
      sql.exec(query);
    },
    prepare: (query) => ({
      get: (...values) => sql.exec(query, ...values).toArray()[0],
      all: (...values) => sql.exec(query, ...values).toArray(),
      run(...values) {
        const cursor = sql.exec(query, ...values);
        return { changes: cursor.rowsWritten };
      },
    }),
    transaction: (apply) => storage.transactionSync(apply),
  };
}

async function sanitize(images: Images, photo?: string) {
  if (!photo) return null;
  const bytes = Buffer.from(photo, "base64");
  const input = () => new Response(bytes).body!;
  try {
    const info = await images.info(input());
    if (
      info.format !== "image/jpeg" ||
      !("width" in info) ||
      Math.min(info.width, info.height) < 100 ||
      info.width * info.height > 4_000_000
    )
      throw new Error();
    // Images can return the original JPEG unchanged when it already fits.
    const edge = Math.min(1280, Math.max(info.width, info.height) - 1);
    const result = await images
      .input(input())
      .transform({ width: edge, height: edge, fit: "scale-down" })
      .output({ format: "image/jpeg", quality: 82 });
    const out = Buffer.from(await result.response().arrayBuffer());
    if (result.contentType() !== "image/jpeg" || out.equals(bytes)) throw new Error();
    return withoutMetadata(out);
  } catch (error) {
    const code = Number((error as { code?: number })?.code);
    if (code === 9422) throw new Invalid("Se alcanzó el límite mensual de fotos. Guarda el borrador o quita la foto.");
    if ([9424, 9516, 9517, 9518].includes(code))
      throw new Invalid("No se pudo procesar la foto. Conserva el borrador.", 503);
    throw new Invalid("No se pudo procesar la foto. Elige otra imagen.");
  }
}

// Images can preserve EXIF and Content Credentials. Strip leading APP and comment segments,
// and refuse any later metadata or appended content rather than forwarding it to review.
export function withoutMetadata(bytes: Buffer) {
  if (bytes.length > 1_500_000 || bytes.readUInt16BE() !== 0xffd8) throw new Error();
  let offset = 2;
  while (bytes[offset] === 0xff) {
    const marker = bytes[offset + 1];
    if (marker !== 0xfe && (marker < 0xe0 || marker > 0xef)) break;
    const length = bytes.readUInt16BE(offset + 2);
    if (length < 2) throw new Error();
    offset += 2 + length;
  }
  const image = bytes.subarray(offset);
  if (
    image[0] !== 0xff ||
    image.indexOf(Buffer.from([0xff, 0xda])) < 0 ||
    image.indexOf(Buffer.from([0xff, 0xd9])) !== image.length - 2 ||
    /\xff[\xe0-\xef\xfe]/.test(image.toString("latin1"))
  )
    throw new Error();
  return Buffer.concat([bytes.subarray(0, 2), image]);
}

const audience = `//iam.googleapis.com/projects/${playProject}/locations/global/workloadIdentityPools/miracalle-workers/providers/reports-integrity`;

async function playToken(identity: OidcTokenBinding, signal: AbortSignal) {
  const exchange = await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST",
    redirect: "error",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      audience,
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      scope: "https://www.googleapis.com/auth/cloud-platform",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      subjectToken: await identity.getToken(),
    }),
  });
  if (!exchange.ok) throw new Error();
  const { access_token } = (await exchange.json()) as { access_token?: string };
  if (!access_token) throw new Error();
  const target =
    "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/" + targetPrincipal + ":generateAccessToken";
  const grant = await fetch(target, {
    method: "POST",
    redirect: "error",
    signal,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + access_token },
    body: JSON.stringify({ scope: [playScope], lifetime: "600s" }),
  });
  if (!grant.ok) throw new Error();
  const { accessToken } = (await grant.json()) as { accessToken?: string };
  if (!accessToken) throw new Error();
  return accessToken;
}

export class Reports {
  private store: Store;
  private verifiers: Providers;
  constructor(state: DurableObjectState, env: Env) {
    this.verifiers = createProviders((signal) => playToken(env.PLAY_IDENTITY, signal));
    this.store = new Store(database(state.storage), (photo) => {
      // Leave room under the 1 GB limit for withdrawals and moderation.
      if (photo && state.storage.sql.databaseSize >= 900_000_000)
        throw new Invalid("No hay espacio para otra foto. Guarda el borrador o quita la foto.");
      return sanitize(env.IMAGES, photo);
    });
  }
  fetch(request: Request) {
    return handle(request, this.store, this.verifiers);
  }
}

export default {
  fetch(request: Request, env: Env) {
    return env.REPORTS.getByName(process.env.MIRACALLE_REPORTS === "zones" ? "miracalle-zones" : "miracalle").fetch(
      request,
    );
  },
};
