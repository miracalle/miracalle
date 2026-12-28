import { randomBytes } from "node:crypto";
import { uploadHeader, type Challenge } from "@miracalle/contracts/integrity.ts";
import { hash, Invalid } from "./inputs.ts";
import { refused, siteKey, type AppleKey, type Binding, type Providers } from "./providers.ts";
import type { Database, Store } from "./store.ts";

const lifetime = 240_000;
const hex = /^[a-f0-9]{64}$/;
const random = () => randomBytes(32).toString("hex");

export function initializeUploads(db: Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS challenges(
      nonce TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL,
      platform TEXT NOT NULL CHECK(platform IN ('ios','android','web')), keyId TEXT, created INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS upload_grants(
      token TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL, expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS app_attest(
      keyId TEXT PRIMARY KEY, owner TEXT NOT NULL, publicKey TEXT NOT NULL, counter INTEGER NOT NULL CHECK(counter>0)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS challenge_created ON challenges(created);
    CREATE INDEX IF NOT EXISTS grant_expiry ON upload_grants(expires);
  `);
}

function appleKey(db: Database, owner: string, keyId: string) {
  return db.prepare("SELECT publicKey,counter FROM app_attest WHERE keyId=? AND owner=?").get(keyId, owner) as
    AppleKey | undefined;
}

export function challenge(store: Store, owner: string, input: Record<string, unknown>): Challenge {
  const { platform, digest, keyId } = input;
  if (
    typeof digest !== "string" ||
    !hex.test(digest) ||
    (platform !== "ios" && platform !== "android" && platform !== "web") ||
    (platform === "ios" ? typeof keyId !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(keyId) : keyId !== undefined)
  ) {
    throw new Invalid("Solicitud de verificación inválida.");
  }
  const { db } = store;
  if (db.prepare("SELECT 1 FROM banned WHERE author=?").get(owner)) throw new Invalid("No se permiten envíos.", 403);
  store.limit("challenges", 60, 120);
  store.limit("challenge:" + owner, 600, 20);
  const now = Date.now();
  db.prepare("DELETE FROM challenges WHERE created<=?").run(now - lifetime);
  db.prepare("DELETE FROM upload_grants WHERE expires<=?").run(now);
  const nonce = random();
  const apple = typeof keyId === "string" ? keyId : null;
  db.prepare("INSERT INTO challenges(nonce,owner,digest,platform,keyId,created) VALUES(?,?,?,?,?,?)").run(
    nonce,
    owner,
    digest,
    platform,
    apple,
    now,
  );
  return {
    nonce,
    ...(platform === "web" ? { siteKey } : {}),
    ...(apple ? { register: !appleKey(db, owner, apple) } : {}),
  };
}

export async function verifyUpload(store: Store, owner: string, proof: Record<string, unknown>, verifiers: Providers) {
  const { nonce } = proof;
  if (typeof nonce !== "string" || !hex.test(nonce)) throw refused();
  const { db } = store;
  // Consume before awaiting the provider. Two workers must never redeem the same challenge.
  const binding = db
    .prepare(
      `DELETE FROM challenges WHERE nonce=? AND owner=? AND created>?
    RETURNING nonce,platform,keyId,digest,created`,
    )
    .get(nonce, owner, Date.now() - lifetime) as (Binding & { digest: string }) | undefined;
  if (!binding) throw refused();
  const key = binding.keyId ? appleKey(db, owner, binding.keyId) : undefined;
  const next = await verifiers.check({ binding, proof, key });
  if (Date.now() - binding.created >= lifetime) throw refused();
  if (binding.platform === "ios") {
    if (!next || !binding.keyId) throw refused();
    const written = key
      ? db
          .prepare("UPDATE app_attest SET counter=? WHERE keyId=? AND owner=? AND counter<?")
          .run(next.counter, binding.keyId, owner, next.counter)
      : db
          .prepare("INSERT OR IGNORE INTO app_attest(keyId,owner,publicKey,counter) VALUES(?,?,?,?)")
          .run(binding.keyId, owner, next.publicKey, next.counter);
    if (!written.changes) throw refused();
  }
  const grant = random();
  db.prepare("INSERT INTO upload_grants VALUES(?,?,?,?)").run(hash(grant), owner, binding.digest, Date.now() + 90_000);
  return { grant };
}

export function consumeGrant(db: Database, owner: string, request: Request) {
  const grant = request.headers.get(uploadHeader);
  if (!grant || !hex.test(grant)) throw refused();
  const row = db
    .prepare("DELETE FROM upload_grants WHERE token=? AND owner=? AND expires>? RETURNING digest")
    .get(hash(grant), owner, Date.now());
  if (!row) throw refused();
  return String(row.digest);
}
