import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createApiServer } from "../src/server.ts";
import { noticeVersion } from "@miracalle/contracts/integrity.ts";
import type { CaseDetail, Receipt } from "@miracalle/contracts/reports.ts";
import { hash } from "../src/inputs.ts";
import { openStore } from "../src/local.ts";

test("the loopback server enforces consent, size, owner and withdrawal with a synthetic decision", async (t) => {
  const store = openStore(":memory:");
  const server = createApiServer(store, {
    ready: () => true,
    check: async ({ binding, proof }) => {
      assert.equal(proof.token, "test-" + binding.nonce);
      return undefined;
    },
  });
  t.after(async () => {
    server.close();
    await once(server, "close");
    store.close();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const root = "http://127.0.0.1:" + address.port + "/v1/";
  const local = globalThis.fetch;
  let calls = 0;
  const mocked = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.openai.com/v1/decisions");
    const payload = JSON.parse(String(init.body));
    calls++;
    const answers = payload.questions.map(({ name }: { name: string }) => ({
      name,
      type: "predicate",
      probability: ["civic", "searchable"].includes(name) ? 1 : 0,
    }));
    return Response.json({ answers });
  });
  const headers = { "Content-Type": "application/json", Authorization: "Bearer " + "f".repeat(64) };
  const post = async (body: string) => {
    const start = await local(root + "desafio", {
      method: "POST",
      headers,
      body: JSON.stringify({ digest: hash(body), platform: "web", noticeVersion }),
    });
    if (!start.ok) return start;
    const { nonce } = (await start.json()) as { nonce: string };
    const proof = await local(root + "verificar", {
      method: "POST",
      headers,
      body: JSON.stringify({ nonce, token: "test-" + nonce }),
    });
    if (!proof.ok) return proof;
    const { grant } = (await proof.json()) as { grant: string };
    return local(root + "reportes", { method: "POST", headers: { ...headers, "x-miracalle-upload": grant }, body });
  };
  Object.assign(process.env, {
    MIRACALLE_REPORTS: "disabled",
    MIRACALLE_ADMIN_TOKEN: "9".repeat(64),
    MIRACALLE_DECISIONS_KEY: "mock",
    MIRACALLE_DB: "/mock",
    MIRACALLE_PUBLISHER: "Prueba",
    MIRACALLE_ADDRESS: "Prueba",
  });
  assert.deepEqual(await (await local(root + "estado")).json(), { accepting: false });
  assert.equal((await post("{}")).status, 503);
  process.env.MIRACALLE_REPORTS = "enabled";
  assert.deepEqual(await (await local(root + "estado")).json(), {
    accepting: true,
    notice: { publisher: "Prueba", address: "Prueba", version: noticeVersion },
  });
  assert.equal((await local(root + "reportes", { method: "POST", body: "{}" })).status, 401);
  assert.equal((await post("{}")).status, 400);
  assert.equal((await post("x".repeat(1_600_001))).status, 413);
  assert.equal(calls, 0);
  const report = {
    area: "toluca",
    id: randomUUID(),
    topic: "bache",
    street: "Calle de Prueba y Parque QA",
    summary: "Se observa un bache en el carril lateral junto al cruce.",
    observed: "2026-01-01",
    terms: true,
    ai: true,
    publish: true,
  };
  assert.equal((await local(root + "reportes", { method: "POST", headers, body: JSON.stringify(report) })).status, 412);
  assert.equal(calls, 0);
  const published = await post(JSON.stringify(report));
  assert.equal(published.status, 200);
  const receipt = (await published.json()) as Receipt;
  assert.ok(receipt.path);
  assert.equal(receipt.status, "published");
  const url = root + "public/casos/" + receipt.path.split("/").at(-1);
  const detail = await local(url);
  assert.equal(detail.headers.get("X-Robots-Tag"), "noindex");
  assert.match(detail.headers.get("Cache-Control")!, /no-store/);
  assert.equal(((await detail.json()) as CaseDetail).summary, report.summary);
  const publicUrl = new URL(receipt.path, root);
  const page = await local(publicUrl + "?origen=mapa");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("X-Robots-Tag")!, /^index,follow/);
  assert.match(page.headers.get("Cache-Control")!, /no-store/);
  assert.match(page.headers.get("Content-Security-Policy")!, /default-src 'none'/);
  const body = await page.text();
  assert.ok(body.includes(report.summary));
  assert.ok(body.includes('rel="canonical" href="https://miracalle.mx' + receipt.path + '"'));
  assert.ok(!body.includes(report.id) && !body.includes("origen=mapa"));
  const directory = () => local(new URL("/reportes", root)).then((r) => r.text());
  assert.ok((await directory()).includes('href="' + receipt.path + '"'));
  assert.equal((await local(publicUrl, { method: "HEAD" })).status, 200);
  const index = () => local(new URL("/sitemap-reportes.xml", root)).then((r) => r.text());
  const day = new Date().toISOString().slice(0, 10);
  const sitemap = new URL("/sitemap-reportes-" + day + ".xml", root);
  assert.ok((await index()).includes("https://miracalle.mx" + sitemap.pathname));
  const urls = await local(sitemap);
  assert.match(urls.headers.get("content-type")!, /^application\/xml/);
  assert.ok((await urls.text()).includes("<loc>https://miracalle.mx" + receipt.path + "</loc>"));
  assert.equal((await local(root + "me/reportes/" + report.id, { method: "DELETE", headers })).status, 200);
  assert.equal((await local(url)).status, 404);
  const removed = await local(publicUrl);
  assert.equal(removed.status, 404);
  assert.match(removed.headers.get("X-Robots-Tag")!, /^noindex/);
  assert.ok(!(await removed.text()).includes(report.summary));
  assert.ok(!(await directory()).includes(receipt.path));
  assert.ok(!(await index()).includes(sitemap.pathname));
  assert.equal((await local(sitemap)).status, 404);
  assert.equal(mocked.mock.callCount(), 1);
});
