import { randomBytes, randomUUID } from "node:crypto";
import { placeFor } from "@miracalle/contracts/places.ts";
import { categories, type CaseDetail, type Receipt, type Submission } from "@miracalle/contracts/reports.ts";
import { hash, Invalid } from "./inputs.ts";
import type { CommunityPin } from "@miracalle/contracts/drafts.ts";
import { initializeUploads } from "./uploads.ts";
import { review, reviewReservation } from "./decisions.ts";

const monthlyLimit = 8_500_000;
const now = () => Math.floor(Date.now() / 1000);
const projection = "path,title,summary,public_place,topic,published_at,updated_at,robots";
const detail = projection + ",area,observed,photo IS NOT NULL AS hasPhoto";
const missing = () => new Invalid("No disponible.", 404);

type Value = string | number | Uint8Array | null;
export type Database = {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    run: (...params: Value[]) => { changes: number | bigint };
    get: (...params: Value[]) => Record<string, unknown> | undefined;
    all: (...params: Value[]) => Record<string, unknown>[];
  };
  transaction: (apply: () => void) => void;
};
type Sanitize = (photo?: string) => Promise<Buffer | null>;

export class Store {
  db: Database;
  private sanitize: Sanitize;
  constructor(database: Database, sanitize: Sanitize) {
    this.db = database;
    this.sanitize = sanitize;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS reports(
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, digest TEXT NOT NULL, state TEXT NOT NULL,
        attempt TEXT, touched INTEGER NOT NULL, created INTEGER NOT NULL,
        path TEXT UNIQUE, title TEXT, summary TEXT, public_place TEXT, topic TEXT,
        published_at INTEGER, updated_at INTEGER, robots TEXT, area TEXT, observed TEXT, photo BLOB,
        CHECK(state IN ('reviewing','private','published','withdrawn'))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS review_spend(month TEXT PRIMARY KEY, micros INTEGER NOT NULL CHECK(micros>=0)) STRICT;
      CREATE TABLE IF NOT EXISTS locations(
        report TEXT PRIMARY KEY REFERENCES reports(id), x INTEGER NOT NULL CHECK(x%25=0), y INTEGER NOT NULL CHECK(y%25=0)
      ) STRICT;
      CREATE TRIGGER IF NOT EXISTS clear_location AFTER UPDATE OF state ON reports
        WHEN NEW.state<>'published' BEGIN DELETE FROM locations WHERE report=NEW.id; END;
      CREATE INDEX IF NOT EXISTS owner_reports ON reports(owner,created);
      CREATE INDEX IF NOT EXISTS latest ON reports(state,published_at);
      CREATE TABLE IF NOT EXISTS blocked(viewer TEXT, author TEXT, PRIMARY KEY(viewer,author)) STRICT;
      CREATE TABLE IF NOT EXISTS flags(path TEXT, viewer TEXT, reason TEXT, created INTEGER, PRIMARY KEY(path,viewer)) STRICT;
      CREATE TABLE IF NOT EXISTS banned(author TEXT PRIMARY KEY) STRICT;
      CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY, expires INTEGER, hits INTEGER) STRICT;
      CREATE INDEX IF NOT EXISTS limit_expiry ON limits(expires);
      CREATE VIEW IF NOT EXISTS approved AS SELECT * FROM reports
        WHERE state='published' AND path IS NOT NULL AND published_at IS NOT NULL
          AND robots IN ('index,follow','noindex,follow') AND NOT EXISTS (SELECT 1 FROM banned WHERE author=owner);
    `);
    initializeUploads(this.db);
  }
  limit(key: string, seconds: number, maximum: number) {
    const time = now();
    this.db.prepare("DELETE FROM limits WHERE expires<=?").run(time);
    const row = this.db
      .prepare("INSERT INTO limits VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits")
      .get(key, time + seconds)!;
    if (Number(row.hits) > maximum) throw new Invalid("Límite temporal alcanzado. Inténtalo más tarde.", 429);
  }
  private reserveReview() {
    const month = new Date().toISOString().slice(0, 7);
    const reserved = this.db
      .prepare(
        `INSERT INTO review_spend VALUES (?,?)
      ON CONFLICT(month) DO UPDATE SET micros=micros+excluded.micros WHERE micros+excluded.micros<=?`,
      )
      .run(month, reviewReservation, monthlyLimit);
    if (!reserved.changes) throw new Invalid("Revisión pausada por el límite mensual. Conserva tu borrador.", 429);
    return month;
  }
  receipt(id: string, owner: string): Receipt {
    const row = this.db
      .prepare("SELECT id,state AS status,path,touched FROM reports WHERE id=? AND owner=?")
      .get(id, owner);
    if (!row) throw missing();
    const status = row.status as Receipt["status"];
    return { id, status, ...(status === "published" ? { path: String(row.path) } : {}) };
  }
  async submit(input: Submission, owner: string, apiKey: string, zones = false): Promise<Receipt> {
    const db = this.db;
    if (db.prepare("SELECT 1 FROM banned WHERE author=?").get(owner)) throw new Invalid("No se permiten envíos.", 403);
    const { id, topic, area, observed, street, summary } = input;
    const digest = hash(JSON.stringify(input));
    const time = now(),
      attempt = randomUUID();
    const previous = db.prepare("SELECT owner,digest,state,touched FROM reports WHERE id=?").get(id);
    if (previous) {
      if (previous.owner !== owner || previous.digest !== digest)
        throw new Invalid("El identificador ya se usó con otros datos.", 409);
      if (previous.state !== "reviewing" || Number(previous.touched) > time - 45) return this.receipt(id, owner);
    }
    this.limit("submit:" + owner, 3600, 10);
    this.limit("all", 86400, 500);
    const claimed = db
      .prepare(
        `INSERT INTO reports(id,owner,digest,state,attempt,touched,created) VALUES (?,?,?,'reviewing',?,?,?)
      ON CONFLICT(id) DO UPDATE SET attempt=excluded.attempt,touched=excluded.touched
      WHERE reports.state='reviewing' AND reports.touched<=excluded.touched-45
        AND reports.owner=excluded.owner AND reports.digest=excluded.digest`,
      )
      .run(id, owner, digest, attempt, time, time);
    if (!claimed.changes) {
      const match = db.prepare("SELECT 1 FROM reports WHERE id=? AND owner=? AND digest=?").get(id, owner, digest);
      if (!match) throw new Invalid("El identificador ya se usó con otros datos.", 409);
      return this.receipt(id, owner);
    }
    try {
      const photo = await this.sanitize(input.photo);
      if (!db.prepare("SELECT 1 FROM reports WHERE id=? AND attempt=? AND state='reviewing'").get(id, attempt))
        return this.receipt(id, owner);
      const month = this.reserveReview();
      const decision = await review(input, photo, apiKey, zones);
      // Failed or interrupted calls retain the full reservation, including after a process restart.
      db.prepare("UPDATE review_spend SET micros=micros-? WHERE month=?").run(
        reviewReservation - decision.micros,
        month,
      );
      const stamp = now();
      if (decision.publish) {
        const place = placeFor(area)!;
        const path = `/reportes/${topic}-${area}-${randomBytes(12).toString("hex")}`;
        const title = zones
          ? `${categories[topic]} en ${place.label}`
          : `${categories[topic]} en ${street}, ${place.name}`;
        // Publish only the day, starting at midnight in Mexico City (UTC−6).
        const published = zones ? stamp - ((stamp - 6 * 3600) % 86400) : stamp;
        db.transaction(() => {
          const update = db
            .prepare(
              `UPDATE reports SET state='published',path=?,title=?,summary=?,public_place=?,topic=?,
            published_at=?,updated_at=?,robots=?,area=?,observed=?,photo=?,attempt=NULL,touched=?
            WHERE id=? AND attempt=? AND state='reviewing' AND NOT EXISTS (SELECT 1 FROM banned WHERE author=owner)`,
            )
            .run(
              path,
              title,
              summary,
              place.name,
              topic,
              published,
              published,
              decision.index ? "index,follow" : "noindex,follow",
              area,
              observed,
              photo,
              stamp,
              id,
              attempt,
            );
          if (update.changes && input.cell)
            db.prepare("INSERT INTO locations VALUES (?,?,?)").run(id, input.cell.x, input.cell.y);
        });
      } else {
        db.prepare(
          "UPDATE reports SET state='private',attempt=NULL,touched=? WHERE id=? AND attempt=? AND state='reviewing'",
        ).run(stamp, id, attempt);
      }
    } catch (error) {
      if (error instanceof Invalid && error.status === 400) {
        db.prepare("DELETE FROM reports WHERE id=? AND attempt=? AND state='reviewing'").run(id, attempt);
        throw error;
      }
      db.prepare("UPDATE reports SET attempt=NULL,touched=0 WHERE id=? AND attempt=? AND state='reviewing'").run(
        id,
        attempt,
      );
      if (error instanceof Invalid) throw error;
      throw new Invalid("No se completó la revisión. Conserva el borrador y vuelve a intentar.", 503);
    }
    return this.receipt(id, owner);
  }
  withdraw(id: string, owner: string) {
    const changed = this.db
      .prepare(
        `UPDATE reports SET state='withdrawn',title=NULL,summary=NULL,public_place=NULL,
      photo=NULL,area=NULL,topic=NULL,observed=NULL,robots=NULL,attempt=NULL,touched=? WHERE id=? AND owner=?`,
      )
      .run(now(), id, owner);
    if (!changed.changes) throw missing();
    return this.receipt(id, owner);
  }
  list(viewer = "", page = 1, area = "") {
    return this.db
      .prepare(
        `SELECT ${projection} FROM approved WHERE (?='' OR area=?)
      AND NOT EXISTS (SELECT 1 FROM blocked WHERE viewer=? AND author=owner)
      ORDER BY published_at DESC,created DESC,path LIMIT 21 OFFSET ?`,
      )
      .all(area, area, viewer, (page - 1) * 20) as unknown as CaseDetailBase[];
  }
  pins(viewer = "") {
    return this.db
      .prepare(
        `SELECT path,title,topic,observed,x,y FROM approved JOIN locations ON report=id
      WHERE NOT EXISTS (SELECT 1 FROM blocked WHERE viewer=? AND author=owner)
      ORDER BY published_at DESC,created DESC,path LIMIT 501`,
      )
      .all(viewer) as unknown as CommunityPin[];
  }
  directory(page: number) {
    return this.db
      .prepare(
        `SELECT ${projection} FROM approved WHERE robots='index,follow'
      ORDER BY published_at DESC,path LIMIT 21 OFFSET ?`,
      )
      .all((page - 1) * 20) as unknown as CaseDetailBase[];
  }
  location(path: string) {
    return this.db.prepare("SELECT x,y FROM approved JOIN locations ON report=id WHERE path=?").get(path);
  }
  sitemapDays() {
    return this.db
      .prepare(
        `SELECT DISTINCT strftime('%Y-%m-%d',published_at,'unixepoch') AS day
      FROM approved WHERE robots='index,follow' ORDER BY day DESC`,
      )
      .all()
      .map((row) => String(row.day));
  }
  sitemap(day?: string) {
    const start = day ? Date.parse(day + "T00:00:00Z") / 1000 : 0;
    const end = day ? start + 86400 : Number.MAX_SAFE_INTEGER;
    return this.db
      .prepare(
        `SELECT path,updated_at FROM approved WHERE robots='index,follow'
      AND published_at>=? AND published_at<? ORDER BY path`,
      )
      .all(start, end) as unknown as { path: string; updated_at: number }[];
  }
  one(path: string, viewer = ""): CaseDetail | undefined {
    const row = this.db
      .prepare(
        `SELECT ${detail} FROM approved WHERE path=?
      AND NOT EXISTS (SELECT 1 FROM blocked WHERE viewer=? AND author=owner)`,
      )
      .get(path, viewer);
    if (row) return { ...row, hasPhoto: !!row.hasPhoto } as unknown as CaseDetail;
  }
  photo(path: string) {
    const bytes = this.db.prepare("SELECT photo FROM approved WHERE path=?").get(path)?.photo;
    return bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes instanceof Uint8Array ? bytes : undefined;
  }
  flag(path: string, viewer: string, reason: string) {
    if (!["privacidad", "abuso", "erroneo", "bloquear"].includes(reason)) throw new Invalid("Motivo desconocido.");
    const row = this.db.prepare("SELECT owner,id FROM approved WHERE path=?").get(path);
    if (!row || row.owner === viewer) throw missing();
    this.limit("flags:" + viewer, 3600, 20);
    this.db.prepare("INSERT OR IGNORE INTO blocked VALUES (?,?)").run(viewer, String(row.owner));
    if (reason === "bloquear") return;
    this.db.prepare("INSERT OR REPLACE INTO flags VALUES (?,?,?,?)").run(path, viewer, reason, now());
    if (reason === "privacidad") this.withdraw(String(row.id), String(row.owner));
  }
  flags() {
    return this.db
      .prepare(
        `SELECT flags.path,reason,count(*) AS total,max(flags.created) AS received,state
      FROM flags JOIN reports USING(path) GROUP BY flags.path,reason ORDER BY received DESC LIMIT 100`,
      )
      .all();
  }
  moderate(path: string, ban: boolean) {
    const row = this.db.prepare("SELECT owner,id FROM reports WHERE path=?").get(path);
    if (!row) throw missing();
    if (ban) {
      this.db.prepare("INSERT OR IGNORE INTO banned VALUES (?)").run(String(row.owner));
      for (const report of this.db.prepare("SELECT id FROM reports WHERE owner=?").all(String(row.owner)))
        this.withdraw(String(report.id), String(row.owner));
    } else this.withdraw(String(row.id), String(row.owner));
    this.db.prepare("DELETE FROM flags WHERE path=?").run(path);
  }
}
type CaseDetailBase = Omit<CaseDetail, "area" | "observed" | "hasPhoto">;
