import { isAbsolute } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { GoogleAuth, Impersonated } from "google-auth-library";
import { createProviders, playScope, targetPrincipal } from "./providers.ts";
import sharp from "sharp";
import { Invalid } from "./inputs.ts";
import { Store } from "./store.ts";

async function sanitize(photo?: string) {
  if (!photo) return null;
  try {
    const image = sharp(Buffer.from(photo, "base64"), { limitInputPixels: 4_000_000, failOn: "warning" });
    const { format, width, height } = await image.metadata();
    if (format !== "jpeg" || Math.min(width, height) < 100) throw new Error();
    return await image
      .autoOrient()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    throw new Invalid("No se pudo procesar la foto. Elige otra imagen.");
  }
}

export function openStore(file: string) {
  const db = new DatabaseSync(file, { timeout: 5000 });
  db.exec("PRAGMA journal_mode=WAL; PRAGMA secure_delete=ON;");
  const store = new Store(
    {
      exec: (query) => db.exec(query),
      prepare: (query) => db.prepare(query),
      transaction(apply) {
        db.exec("BEGIN IMMEDIATE");
        try {
          apply();
          db.exec("COMMIT");
        } catch (error) {
          if (db.isTransaction) db.exec("ROLLBACK");
          throw error;
        }
      },
    },
    sanitize,
  );
  return Object.assign(store, { close: () => db.close() });
}

let db: ReturnType<typeof openStore> | undefined;
export function storage() {
  const file = process.env.MIRACALLE_DB;
  if (!file) return;
  if (!isAbsolute(file)) throw new Error("MIRACALLE_DB debe ser una ruta absoluta en almacenamiento persistente.");
  return (db ??= openStore(file));
}

let google: Impersonated | undefined;
async function googleToken() {
  if (!google) {
    const credentials = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
    const sourceClient = await credentials.getClient();
    sourceClient.quotaProjectId = "miracalle-mx";
    google = new Impersonated({ sourceClient, targetPrincipal, targetScopes: [playScope], lifetime: 900 });
  }
  const { token } = await google.getAccessToken();
  if (!token) throw new Error();
  return token;
}

export const providers = createProviders(googleToken);
