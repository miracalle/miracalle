import { test, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { handle } from "../src/http.ts";
import { verifyUpload } from "../src/uploads.ts";
import { openStore } from "../src/local.ts";
import { hash } from "../src/inputs.ts";
import type { Receipt, PublicCase } from "@miracalle/contracts/reports.ts";
import { verdict } from "../src/decisions.ts";
import { noticeVersion, uploadNotice, zoneNotice, zoneVersion } from "@miracalle/contracts/integrity.ts";
import { forZone, problems } from "@miracalle/contracts/zones.ts";

const token = "c".repeat(64),
  other = "d".repeat(64),
  admin = "a".repeat(64);
const answers = ["civic", "private", "harm", "manipulation", "searchable"].map((name, i) => ({
  name,
  type: "predicate",
  probability: i === 0 || i === 4 ? 0.999 : 0.001,
}));
const report = {
  id: randomUUID(),
  topic: "bache",
  area: "toluca",
  street: "Calle Ejemplo y Avenida Prueba",
  summary: "Se observa un bache en el carril lateral junto al cruce.",
  observed: "2026-01-01",
  publish: true,
  terms: true,
  ai: true,
};
const synthetic = { ready: () => true, check: async () => undefined };
const req = (path: string, method = "GET", body?: unknown, key = token, grant = "") =>
  handle(
    new Request("https://localhost/v1/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-miracalle-upload": grant,
        ...(key ? { authorization: "Bearer " + key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    store,
    synthetic,
  );
const web = (path: string) => handle(new Request("https://miracalle.mx" + path), store, synthetic);
const send = async (item: object = report, key = token, version = noticeVersion) => {
  const owner = hash(key);
  const request = await req(
    "desafio",
    "POST",
    { platform: "web", noticeVersion: version, digest: hash(JSON.stringify(item)) },
    key,
  );
  if (!request.ok) return request;
  const { nonce } = (await request.json()) as { nonce: string };
  const { grant } = await verifyUpload(store, owner, { nonce }, synthetic);
  return req("reportes", "POST", item, key, grant);
};
const receipt = async (response: Promise<Response>) => (await (await response).json()) as Receipt;
const savedFetch = globalThis.fetch;
const allow = async () => Response.json({ answers });
let store: ReturnType<typeof openStore>;

beforeEach(() => {
  Object.assign(process.env, {
    MIRACALLE_ADMIN_TOKEN: admin,
    MIRACALLE_REPORTS: "enabled",
    MIRACALLE_PUBLISHER: "Prueba",
    MIRACALLE_ADDRESS: "Ficticia",
    MIRACALLE_DB: "/tmp/unused",
    MIRACALLE_DECISIONS_KEY: "synthetic-test-only",
  });
  store = openStore(":memory:");
  globalThis.fetch = allow;
});
afterEach(() => {
  store.close();
  globalThis.fetch = savedFetch;
});

const localDraft = {
  ...report,
  topic: "bache" as const,
  zoneProblem: 0,
  street: "Privado 1",
  summary: "Nota de prueba privada",
  photo: "/9j/PRIVADA",
  zoneKey: "e".repeat(64),
  pin: { x: 3603, y: 7907 },
};
const zone = forZone(localDraft, [true, true, true]);

test("zone publication projects only the confirmed issue, area, day and a rounded cell", async () => {
  assert.deepEqual(zone, {
    id: report.id,
    topic: "bache",
    problem: 0,
    area: "toluca",
    observed: "2026-01-01",
    cell: { x: 3600, y: 7900 },
    publish: true,
    terms: true,
    ai: true,
  });
  for (const partial of [
    { unclassified: true },
    { zoneProblem: 999 },
    { zoneProblem: undefined },
    { area: "inventado" },
  ]) {
    assert.throws(() => forZone({ ...localDraft, ...partial }, [true, true, true]));
  }
  assert.throws(() => forZone(localDraft, [true, false, true]));
  process.env.MIRACALLE_REPORTS = "zones";
  const state = await (await req("estado")).json();
  assert.deepEqual(state, { accepting: true, notice: { mode: "zones", version: zoneVersion } });
  assert.ok(zoneNotice(state));
  assert.ok(!zoneNotice({ accepting: true, notice: { mode: "zones", version: noticeVersion } }));
  assert.equal(uploadNotice(state), undefined);
  assert.equal((await send(report)).status, 412);
  for (const platform of ["ios", "android"])
    assert.equal(
      (await req("desafio", "POST", { platform, noticeVersion: zoneVersion, digest: hash("test") })).status,
      400,
    );
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/decisions");
    const body = JSON.parse(String(options?.body));
    assert.deepEqual(body.input[1].content, [
      { type: "input_json", data: { tema: "Bache", problema: problems.bache[0] } },
    ]);
    return Response.json({ answers: answers.slice(0, 4), usage: { input_tokens: 1200 } });
  };
  const result = await receipt(send(zone, token, zoneVersion));
  const path = result.path!;
  assert.equal(result.status, "published");
  assert.deepEqual(await receipt(send(zone, token, zoneVersion)), result);
  assert.equal(calls, 1);
  const detail = store.one(path)!;
  assert.equal(detail.summary, problems.bache[0]);
  assert.equal(detail.hasPhoto, false);
  assert.equal(detail.robots, "noindex,follow");
  assert.equal(detail.published_at % 86400, 21600);
  assert.equal(store.sitemap().length, 0);
  assert.equal(store.pins()[0].path, path);
  assert.ok((await (await web("/reportes")).text()).includes(path));
  const html = await (await web(path)).text();
  assert.ok(html.includes("/#zona-3600-7900"));
  const flag = "public/casos/" + path.slice(10) + "/avisar";
  assert.equal((await req(flag, "POST", { reason: "privacidad", summary: "privado" }, other)).status, 400);
  assert.equal((await web(path)).status, 200);
  for (const field of [localDraft.street, localDraft.summary, localDraft.photo, localDraft.zoneKey, report.id, token]) {
    assert.ok(!html.includes(field));
  }
  const target = "me/reportes/" + zone.id;
  assert.equal((await req(target, "DELETE", undefined, other)).status, 404);
  assert.equal((await req(target, "DELETE")).status, 200);
  assert.equal((await web(path)).status, 404);
  assert.equal(store.pins().length, 0);
  assert.ok(!(await (await web("/reportes")).text()).includes(path));
});

test("zones reject arbitrary input and fail closed on review or configuration errors", async () => {
  const mismatch = await handle(
    new Request("https://miracalle.mx/v1/estado", { headers: { "x-miracalle-mode": "zones" } }),
    store,
    synthetic,
  );
  assert.equal(mismatch.status, 503);
  delete process.env.MIRACALLE_PUBLISHER;
  delete process.env.MIRACALLE_ADDRESS;
  assert.deepEqual(await (await req("estado")).json(), { accepting: false });
  process.env.MIRACALLE_REPORTS = "zones";
  assert.ok(zoneNotice(await (await req("estado")).json()));
  for (const key of ["MIRACALLE_ADMIN_TOKEN", "MIRACALLE_DECISIONS_KEY"]) {
    const value = process.env[key]!;
    delete process.env[key];
    assert.deepEqual(await (await req("estado")).json(), { accepting: false });
    process.env[key] = value;
  }
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ answers: answers.slice(0, 4).with(1, { ...answers[1], probability: 0.1 }) });
  };
  for (const extra of [
    { photo: "/9j/AAAA" },
    { summary: "private" },
    { street: "private" },
    { key: "secret" },
    { problem: "1" },
    { problem: -1 },
    { problem: 0.2 },
    { topic: "__proto__" },
    { area: "inexistente" },
    { observed: "2026-02-31" },
    { cell: localDraft.pin },
    { cell: { ...zone.cell, extra: "private" } },
    { ai: false },
    { publish: false },
    { terms: false },
  ]) {
    assert.equal((await send({ ...zone, ...extra }, token, zoneVersion)).status, 400);
  }
  assert.equal((await send({ ...zone, photo: "A".repeat(513) }, token, zoneVersion)).status, 413);
  assert.equal(calls, 0);
  assert.equal((await receipt(send(zone, token, zoneVersion))).status, "private");
  globalThis.fetch = async () => Response.json({ answers: [] });
  assert.equal((await send({ ...zone, id: randomUUID() }, token, zoneVersion)).status, 503);
  assert.equal(store.list().length, 0);
});

test("only complete, unique, high-confidence predicates can publish", () => {
  assert.deepEqual(verdict({ answers: answers.toReversed() }), { publish: true, index: true });
  for (const index of [0, 1, 2, 3, 4]) {
    const uncertain = answers.with(index, { ...answers[index], probability: 0.5 });
    assert.deepEqual(verdict({ answers: uncertain }), { publish: index === 4, index: false });
  }
  for (const invalid of [
    null,
    {},
    [],
    { answers: answers.slice(1) },
    { answers: answers.with(1, answers[2]) },
    ...[1.1, -1, "0", NaN, null].map((probability) => ({
      answers: [{ ...answers[0], probability }, ...answers.slice(1)],
    })),
    { answers: answers.with(2, { ...answers[2], type: "refusal" }) },
  ])
    assert.throws(() => verdict(invalid));
});

test("a relevant observation can publish without indexing and never overrides a safety concern", () => {
  const score = (...probabilities: number[]) =>
    verdict({ answers: answers.map((entry, i) => ({ ...entry, probability: probabilities[i] })) });
  assert.deepEqual(score(0.97, 0, 0, 0, 0.95), { publish: true, index: true });
  assert.deepEqual(score(0.98, 0, 0, 0, 0.94), { publish: true, index: false });
  for (const scores of [
    [0.96, 0, 0, 0, 1],
    [1, 0.02, 0, 0, 1],
    [1, 0, 0.02, 0, 1],
    [1, 0, 0, 0.02, 1],
  ]) {
    assert.deepEqual(score(...scores), { publish: false, index: false });
  }
});

test("a photo needs a separate positive evidence decision even when the text qualifies", async () => {
  const photo = (
    await sharp({ create: { width: 320, height: 240, channels: 3, background: "navy" } })
      .jpeg()
      .toBuffer()
  ).toString("base64");
  const item = { ...report, photo };
  assert.equal((await send(item)).status, 503);
  globalThis.fetch = async () =>
    Response.json({ answers: [...answers, { name: "evidence", type: "predicate", probability: 0.1 }] });
  assert.equal((await receipt(send(item))).status, "private");
  assert.equal(store.list().length, 0);
  assert.equal(store.db.prepare("SELECT photo FROM reports WHERE id=?").get(item.id)?.photo, null);
});

test("rejects malformed, unconsented or unauthenticated submissions before AI", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return allow();
  };
  for (const patch of [
    { publish: false },
    { ai: false },
    { terms: false },
    { topic: "__proto__" },
    { area: "desconocida" },
    { observed: "2026-02-30" },
    { photo: "/9j/AAAA" },
    { street: "5551234567" },
    { summary: "test@example.com" },
    { secret: "privado" },
  ]) {
    assert.equal((await send({ ...report, id: randomUUID(), ...patch })).status, 400);
  }
  assert.equal((await send(report, "")).status, 401);
  assert.equal((await send({ ...report, photo: "x".repeat(1_600_000) })).status, 413);
  process.env.MIRACALLE_REPORTS = "disabled";
  assert.equal((await send()).status, 503);
  assert.equal(calls, 0);
  assert.equal(store.list().length, 0);
});

test("a private draft stays editable after the service rejects an invalid photo", async () => {
  assert.equal((await send({ ...report, photo: "/9j/AAAA" })).status, 400);
  assert.equal((await req("me/reportes/" + report.id)).status, 404);
  assert.equal((await receipt(send())).status, "published");
});

test("a general API credential and blank legal fields cannot enable public posting", async () => {
  const fields = ["MIRACALLE_DECISIONS_KEY", "MIRACALLE_PUBLISHER", "MIRACALLE_ADDRESS"];
  for (const key of fields) {
    const before = process.env[key];
    process.env[key] = "  ";
    assert.deepEqual(await (await req("estado")).json(), { accepting: false });
    assert.equal((await send()).status, 503);
    process.env[key] = before;
  }
});

test("clients must display the current notice before obtaining an upload challenge", async () => {
  const state = (await (await req("estado")).json()) as { accepting: boolean; notice: { version: string } };
  assert.equal(uploadNotice(state)?.publisher, "Prueba");
  assert.equal(uploadNotice({ ...state, accepting: false }), undefined);
  assert.equal(uploadNotice({ ...state, notice: { ...state.notice, address: " " } }), undefined);
  assert.equal(uploadNotice({ ...state, notice: { ...state.notice, version: "previous" } }), undefined);
  for (const version of [undefined, "previous"]) {
    const response = await req("desafio", "POST", { platform: "web", digest: hash("test"), noticeVersion: version });
    assert.equal(response.status, 412);
  }
  assert.equal(store.db.prepare("SELECT 1 FROM challenges").get(), undefined);
});

test("retries and concurrent requests have one public URL, a scrubbed JPEG and a private receipt", async () => {
  const photo = (
    await sharp({ create: { width: 320, height: 240, channels: 3, background: "navy" } })
      .jpeg()
      .withExif({ IFD0: { Artist: "PRIVATE" } })
      .toBuffer()
  ).toString("base64");
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/decisions");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, "gpt-6-luna");
    assert.equal(body.questions.length, 6);
    assert.equal(body.questions.at(-1).name, "evidence");
    assert.equal(body.input[1].content[0].data.tramo, report.street);
    assert.ok(body.input[1].content[1].image_url.startsWith("data:image/jpeg;base64,"));
    assert.ok(!JSON.stringify(body).includes(report.id));
    return Response.json({ answers: [...answers, { name: "evidence", type: "predicate", probability: 0.99 }] });
  };
  const results = await Promise.all([send({ ...report, photo }), send({ ...report, photo })]);
  assert.equal(results[0].status, 200);
  const { path, status } = await receipt(send({ ...report, photo }));
  assert.ok(path);
  assert.equal(calls, 1);
  assert.equal(status, "published");
  assert.deepEqual(
    store.sitemap().map((c) => c.path),
    [path],
  );
  const endpoint = "public/casos/" + path.split("/").at(-1);
  const list = (await (await req("public/casos", "GET", undefined, "")).json()) as { items: PublicCase[] };
  assert.equal(list.items.length, 1);
  assert.deepEqual(
    Object.keys(list.items[0]).sort(),
    ["path", "title", "summary", "public_place", "topic", "published_at", "updated_at", "robots"].sort(),
  );
  const content = await (await req(endpoint)).text();
  for (const secret of [report.id, token, hash(token), photo, "PRIVATE"]) assert.ok(!content.includes(secret));
  const html = await (await web(path)).text();
  assert.ok(html.includes('src="/v1/' + endpoint + '/foto"'));
  for (const secret of [report.id, token, hash(token), photo, "PRIVATE"]) assert.ok(!html.includes(secret));
  const image = await req(endpoint + "/foto");
  assert.match(image.headers.get("cache-control")!, /no-store/);
  assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).exif, undefined);
  assert.equal((await send({ ...report, summary: "Observación distinta para el mismo identificador." })).status, 409);
  const owner = "me/reportes/" + report.id;
  assert.equal((await req(owner, "GET", undefined, other)).status, 404);
  assert.equal((await req(owner, "DELETE", undefined, other)).status, 404);
  assert.equal((await req(owner, "DELETE")).status, 200);
  assert.equal((await receipt(send({ ...report, photo }))).status, "withdrawn");
  assert.equal((await req(endpoint)).status, 404);
  assert.equal((await req(endpoint + "/foto")).status, 404);
  assert.equal(store.sitemap().length, 0);
  assert.equal(store.list().length, 0);
});

test("fail closed and retry on provider errors, do not retain rejected material", async () => {
  for (const failure of [
    async () => Response.json({}, { status: 429 }),
    async () => Response.json({ answers: [] }),
    async () => {
      throw new Error("timeout");
    },
  ]) {
    globalThis.fetch = failure;
    assert.equal((await send()).status, 503);
    assert.equal(store.list().length, 0);
  }
  globalThis.fetch = async () => Response.json({ answers: answers.with(1, { ...answers[1], probability: 0.25 }) });
  assert.equal((await receipt(send())).status, "private");
  assert.equal(store.list().length, 0);
  assert.ok(!JSON.stringify(store.db.prepare("SELECT * FROM reports").all()).includes(report.street));
});

test("withdrawing during review prevents stale approval", async () => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started!: () => void;
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  globalThis.fetch = async () => {
    started();
    await pending;
    return allow();
  };
  const result = send({ ...report, cell: { x: 3600, y: 7900 } });
  await ready;
  assert.equal((await req("me/reportes/" + report.id, "DELETE")).status, 200);
  release();
  assert.equal((await receipt(result)).status, "withdrawn");
  assert.deepEqual(store.pins(), []);
  assert.equal(store.db.prepare("SELECT * FROM locations").get(), undefined);
  assert.deepEqual(store.sitemap(), []);
});

test("noindex, user blocking and administrator enforcement use the same publication state", async () => {
  globalThis.fetch = async () => Response.json({ answers: answers.with(4, { ...answers[4], probability: 0.4 }) });
  const { path } = await receipt(send());
  assert.ok(path);
  assert.deepEqual(store.sitemap(), []);
  assert.equal(store.one(path)?.robots, "noindex,follow");
  const unlisted = await web(path);
  assert.equal(unlisted.status, 200);
  assert.match(unlisted.headers.get("X-Robots-Tag")!, /^noindex,follow/);
  assert.ok(!(await (await web("/reportes")).text()).includes(path));
  assert.deepEqual(store.sitemapDays(), []);
  const url = "public/casos/" + path.split("/").at(-1);
  assert.equal((await req(url + "/avisar", "POST", { reason: "abuso" }, other)).status, 200);
  assert.equal((await req(url, "GET", undefined, other)).status, 404);
  assert.equal(store.list(hash(other)).length, 0);
  assert.equal(store.list().length, 1);
  assert.equal((await req("moderacion")).status, 401);
  assert.equal(((await (await req("moderacion", "GET", undefined, admin)).json()) as { path: string }[])[0].path, path);
  assert.equal((await req("moderacion", "POST", { path, action: "ban" }, admin)).status, 200);
  assert.equal((await send({ ...report, id: randomUUID() })).status, 403);
  assert.equal((await req(url)).status, 404);
});

test("a privacy complaint takes the public copy down immediately", async () => {
  const { path } = await receipt(send({ ...report, cell: { x: 3600, y: 7900 } }));
  assert.ok(path);
  assert.equal(store.pins()[0].path, path);
  store.flag(path, hash(other), "privacidad");
  assert.equal(store.one(path), undefined);
  assert.deepEqual(store.pins(), []);
  assert.equal(store.db.prepare("SELECT * FROM locations").get(), undefined);
  assert.equal(store.sitemap().length, 0);
});

test("public pages escape UGC and stop serving reports and media when the service is disabled", async () => {
  const summary = 'Falta reparar el paso junto al local "Plaza & Mercado" <oriente>.';
  const { path } = await receipt(send({ ...report, summary }));
  assert.ok(path);
  const html = await (await web(path)).text();
  assert.ok(html.includes("&lt;oriente&gt;") && !html.includes("<oriente>"));
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)![1]).description, summary);
  const directory = await (await web("/reportes")).text();
  assert.ok(directory.includes("Plaza &amp; Mercado") && !directory.includes("<oriente>"));
  const item = "public/casos/" + path.split("/").at(-1);
  process.env.MIRACALLE_REPORTS = "disabled";
  for (const route of [path, "/reportes", "/sitemap-reportes.xml"]) assert.equal((await web(route)).status, 404);
  for (const route of ["public/casos", item, item + "/foto"]) assert.equal((await req(route)).status, 404);
  assert.equal((await req("me/reportes/" + report.id, "DELETE")).status, 200);
  process.env.MIRACALLE_REPORTS = "enabled";
  assert.equal((await web(path)).status, 404);
});

test("the paged directory and daily sitemaps contain the same searchable reports", async () => {
  for (let i = 0; i < 21; i++)
    await receipt(
      send(
        { ...report, id: randomUUID(), summary: report.summary + " Tramo " + i },
        (i + 1).toString(16).padStart(64, "0"),
      ),
    );
  const paths = store.sitemap().map((row) => row.path);
  assert.equal(paths.length, 21);
  const first = await (await web("/reportes")).text(),
    second = await (await web("/reportes/pagina/2")).text();
  assert.ok(first.includes('rel="next" href="/reportes/pagina/2"'));
  assert.ok(second.includes('rel="prev" href="/reportes"'));
  const found = [...(first + second).matchAll(/<h2><a href="([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(found, paths);
  assert.deepEqual(
    store
      .sitemapDays()
      .flatMap((d) => store.sitemap(d))
      .map((a) => a.path)
      .sort(),
    paths,
  );
  for (const path of [
    "/reportes/pagina/1",
    "/reportes/pagina/3",
    "/sitemap-reportes-2026-02-31.xml",
    "/reportes/falso",
  ])
    assert.equal((await web(path)).status, 404);
});

test("only the consented grid cell reaches the map, never Decisions or a blocked viewer", async () => {
  const cell = { x: 11600, y: 8200 };
  let calls = 0;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/decisions");
    assert.doesNotMatch(String(init?.body), /11600|8200|cell|latitud|longitud/);
    return allow();
  };
  for (const value of [
    null,
    [],
    "",
    {},
    [11600, 8200],
    { ...cell, z: 4 },
    { ...cell, x: 11601 },
    { ...cell, y: 8200.5 },
    { x: "11600", y: 8200 },
    { x: -25, y: 0 },
    { x: 3600, y: 7900 },
    { x: 8850, y: 6450 },
  ]) {
    assert.equal((await send({ ...report, area: "chalco", cell: value })).status, 400);
  }
  assert.equal((await send({ ...report, pin: cell })).status, 400);
  assert.equal(calls, 0);
  const item = { ...report, area: "chalco", cell };
  const { path } = await receipt(send(item));
  assert.ok(path);
  assert.equal((await receipt(send({ ...item, cell: { y: cell.y, x: cell.x } }))).path, path);
  assert.equal(calls, 1);
  const response = await req("public/mapa", "GET", undefined, "");
  assert.match(response.headers.get("cache-control")!, /no-store/);
  assert.deepEqual(await response.json(), {
    items: [
      {
        path,
        ...cell,
        topic: report.topic,
        observed: report.observed,
        title: "Bache en " + report.street + ", Chalco",
      },
    ],
    more: false,
  });
  assert.equal((await req("public/casos?area=chalco")).status, 200);
  store.flag(path, hash(other), "bloquear");
  assert.deepEqual(await (await req("public/mapa", "GET", undefined, other)).json(), { items: [], more: false });
  assert.equal(store.pins().length, 1);
  process.env.MIRACALLE_REPORTS = "disabled";
  assert.equal((await req("public/mapa")).status, 404);
  assert.equal((await req("me/reportes/" + report.id, "DELETE")).status, 200);
  assert.equal(store.pins().length, 0);
  assert.equal(store.db.prepare("SELECT * FROM locations").get(), undefined);
});

test("denied decisions, reports without a pin and revoked publishers have no map entry", async () => {
  const cell = { x: 3600, y: 7900 };
  globalThis.fetch = async () => Response.json({ answers: answers.with(0, { ...answers[0], probability: 0.94 }) });
  assert.equal((await receipt(send({ ...report, cell }))).status, "private");
  globalThis.fetch = allow;
  assert.equal((await receipt(send({ ...report, id: randomUUID() }))).status, "published");
  assert.deepEqual(store.pins(), []);
  assert.equal(store.db.prepare("SELECT * FROM locations").get(), undefined);
  const result = await receipt(send({ ...report, id: randomUUID(), cell }));
  assert.equal(store.pins().length, 1);
  store.moderate(result.path!, true);
  assert.deepEqual(store.pins(), []);
  assert.equal(store.db.prepare("SELECT * FROM locations").get(), undefined);
});

const currentMonth = () => new Date().toISOString().slice(0, 7);
function spent() {
  return store.db.prepare("SELECT micros FROM review_spend WHERE month=?").get(currentMonth())?.micros;
}

test("the monthly limit reserves before calling the provider and settles once per idempotent receipt", async () => {
  store.db.prepare("INSERT INTO review_spend VALUES (?,?)").run(currentMonth(), 8_200_000);
  let release!: () => void, started!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    started();
    await pending;
    return Response.json({ answers, usage: { input_tokens: 1070 } });
  };
  const first = send();
  await ready;
  try {
    assert.equal(spent(), 8_500_000);
    assert.equal((await receipt(send())).status, "reviewing");
    assert.equal((await send({ ...report, id: randomUUID() }, other)).status, 429);
    assert.equal(calls, 1);
  } finally {
    release();
  }
  assert.equal((await receipt(first)).status, "published");
  assert.equal(spent(), 8_200_268);
  assert.equal((await receipt(send())).status, "published");
  assert.equal((await send({ ...report, id: randomUUID() })).status, 429);
  assert.equal(calls, 1);
});

test("failed reviews retain a conservative reservation, invalid photos and stale months do not consume it", async () => {
  store.db.prepare("INSERT INTO review_spend VALUES ('2000-01',8500000)").run();
  assert.equal((await send({ ...report, id: randomUUID(), photo: "/9j/AAAA" })).status, 400);
  assert.equal(spent(), undefined);
  globalThis.fetch = async () => {
    throw Error("timeout");
  };
  assert.equal((await send()).status, 503);
  assert.equal(spent(), 300_000);
  for (const input_tokens of [undefined, "100", 0, 0.5, -1, 1_050_001]) {
    globalThis.fetch = async () => Response.json({ answers, usage: { input_tokens } });
    assert.equal((await receipt(send({ ...report, id: randomUUID() }))).status, "published");
  }
  assert.equal(spent(), 2_100_000);
  assert.equal((await receipt(send())).status, "published");
  assert.equal(spent(), 2_400_000);
});
