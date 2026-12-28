import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import worker from "./worker.mjs";

const site = "https://miracalle.mx";
const auth = {
  authorization: "Bearer " + "9".repeat(64),
  "content-type": "application/json",
  cookie: "private=local",
  "x-forwarded-for": "192.0.2.1",
};
const send = (env, path, method = "GET") =>
  worker.fetch(
    new Request(site + path, {
      method,
      headers: auth,
      ...(method === "POST" ? { body: '{"sample":true}' } : {}),
    }),
    env,
  );

test("the initial area uses only the edge estimate, omits the address and is never cached", async () => {
  const request = () => new Request(site + "/v1/zona?latitude=20", { headers: auth });
  const check = async (cf, expected) => {
    const res = await worker.fetch(Object.assign(request(), { cf }), {
      COMMUNITY: "enabled",
      REPORTS: {
        fetch() {
          throw Error("unrelated service");
        },
      },
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /private, no-store/);
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
    assert.deepEqual(await res.json(), expected);
  };
  const fix = {
    country: "MX",
    latitude: "19.43178",
    longitude: "-99.13219",
    city: "Mexico City",
    postalCode: "synthetic",
  };
  await check(fix, { latitude: 19.43, longitude: -99.13 });
  for (const cf of [
    undefined,
    {},
    { ...fix, country: "US" },
    { ...fix, latitude: "" },
    { ...fix, longitude: "Infinity" },
    { ...fix, latitude: 33 },
    { ...fix, longitude: undefined },
  ])
    await check(cf, {});
  assert.equal((await send({}, "/v1/zona", "POST")).status, 503);
});

test("public reporting is off unless the explicit switch and reports binding are both present", async () => {
  let calls = 0;
  const REPORTS = {
    fetch() {
      calls++;
      return new Response();
    },
  };
  for (const env of [{}, { COMMUNITY: "enabled" }, { REPORTS }, { REPORTS, COMMUNITY: "disabled" }]) {
    assert.deepEqual(await (await send(env, "/v1/estado")).json(), { accepting: false });
    for (const path of ["/v1/public/mapa", "/v1/public/casos"]) {
      const feed = await send(env, path);
      assert.deepEqual(await feed.json(), { items: [], more: false });
      assert.match(feed.headers.get("cache-control"), /no-store/);
      assert.equal(feed.headers.get("x-robots-tag"), "noindex");
    }
    for (const path of ["/v1/desafio", "/v1/verificar", "/v1/reportes"])
      assert.equal((await send(env, path, "POST")).status, 503);
    assert.equal((await send(env, "/v1/public/casos/uno")).status, 404);
  }
  assert.equal(calls, 0);
});

test("the reports binding only receives supported paths and credentials for the API", async () => {
  const seen = [];
  const env = {
    COMMUNITY: "enabled",
    REPORTS: {
      async fetch(request) {
        seen.push({
          method: request.method,
          url: request.url,
          headers: Object.fromEntries(request.headers),
          body: await request.text(),
        });
        return Response.json({ ok: true });
      },
    },
  };
  for (const path of ["/v1/moderacion", "/v1/public/mapa/otro", "/v1/estado/", "/v1/admin", "/v1/me/reportes/abc"]) {
    assert.equal((await send(env, path)).status, 404);
  }
  assert.equal((await send(env, "/v1/moderacion", "POST")).status, 503);
  assert.equal(seen.length, 0);
  for (const path of [
    "/reportes",
    "/reportes/uno",
    "/reportes/pagina/2",
    "/sitemap-reportes.xml",
    "/sitemap-reportes-2026-10-25.xml",
  ]) {
    assert.equal((await send(env, path)).status, 200);
    assert.deepEqual(seen.at(-1).headers, {});
    assert.equal(seen.at(-1).url, site + path);
  }
  for (const path of ["/v1/desafio", "/v1/verificar", "/v1/reportes"]) {
    const grant = "f".repeat(64);
    await worker.fetch(
      new Request(site + path, { method: "POST", headers: { ...auth, "x-miracalle-upload": grant }, body: "{}" }),
      env,
    );
    assert.equal(seen.at(-1).url, site + path);
    assert.equal(seen.at(-1).headers["x-miracalle-upload"], path === "/v1/reportes" ? grant : undefined);
    assert.equal(seen.at(-1).headers.cookie, undefined);
  }
  const post = await send(env, "/v1/reportes", "POST");
  assert.deepEqual(await post.json(), { ok: true });
  assert.deepEqual(seen.at(-1), {
    method: "POST",
    url: site + "/v1/reportes",
    body: '{"sample":true}',
    headers: { authorization: auth.authorization, "content-type": "application/json" },
  });
  for (const path of ["/v1/public/casos?pagina=2", "/v1/public/casos/uno/foto", "/v1/public/mapa"]) {
    await send(env, path);
    assert.equal(seen.at(-1).url, site + path);
    assert.equal(seen.at(-1).headers.authorization, auth.authorization);
    assert.equal(seen.at(-1).headers.cookie, undefined);
  }
  await send(env, "/v1/me/reportes/11111111-1111-4111-8111-111111111111", "DELETE");
  assert.equal(seen.at(-1).method, "DELETE");
});

test("the zone relay pins the mode and strips query, visitor headers and photo routes", async () => {
  const seen = [];
  const env = {
    COMMUNITY: "zones",
    REPORTS: {
      fetch(request) {
        seen.push(request);
        return Response.json({ accepting: true });
      },
    },
  };
  await worker.fetch(
    new Request(site + "/v1/reportes?extra=private", {
      method: "POST",
      body: "{}",
      headers: {
        ...auth,
        "x-miracalle-mode": "enabled",
        "cf-connecting-ip": "192.0.2.1",
        "user-agent": "example",
        referer: site + "/?extra=private",
      },
    }),
    env,
  );
  assert.equal(seen[0].url, site + "/v1/reportes");
  assert.deepEqual(Object.fromEntries(seen[0].headers), {
    authorization: auth.authorization,
    "content-type": "application/json",
    "x-miracalle-mode": "zones",
  });
  assert.equal((await send(env, "/v1/public/casos/uno/foto")).status, 404);
  assert.equal(seen.length, 1);
  await send(env, "/v1/public/casos?area=chalco&extra=private&pagina=2");
  assert.equal(seen[1].url, site + "/v1/public/casos?area=chalco&pagina=2");
});

test("failed or redirecting service requests cannot send a draft or credential to another destination", async () => {
  for (const fetch of [
    () => {
      throw Error("unreachable");
    },
    () => Response.redirect("https://example.org/", 307),
  ]) {
    const response = await send({ COMMUNITY: "enabled", REPORTS: { fetch } }, "/v1/reportes", "POST");
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("location"), null);
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
});

test("the public site canonicalizes mobile deep links and keeps search parameters", async () => {
  for (const origin of ["http://miracalle.mx", "https://www.miracalle.mx"]) {
    const response = await worker.fetch(new Request(origin + "/mapa?tema=agua"), {});
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), site + "/mapa?tema=agua");
  }
});

test("an offline map update takes over open tabs and serves street data without caching submissions", async () => {
  const events = {};
  const actions = [];
  const self = {
    addEventListener(name, handle) {
      events[name] = handle;
    },
    async skipWaiting() {
      actions.push("install");
    },
    clients: {
      async claim() {
        actions.push("activate");
      },
    },
  };
  const cacheName = "miracalle-mapas-" + "a".repeat(20);
  const caches = {
    async keys() {
      return [cacheName];
    },
    async match(path, options) {
      assert.equal(options.cacheName, cacheName);
      return Response.json({ path });
    },
  };
  runInNewContext(readFileSync(new URL("./public/mapas-sw.js", import.meta.url), "utf8"), {
    self,
    caches,
    URL,
    location: new URL(site),
    fetch: async () => {
      throw Error("offline");
    },
  });
  for (const name of ["install", "activate"]) {
    let completed;
    events[name]({
      waitUntil(promise) {
        completed = promise;
      },
    });
    await completed;
  }
  assert.deepEqual(actions, ["install", "activate"]);
  async function offline(path, init) {
    let response;
    events.fetch({
      request: new Request(site + path, init),
      respondWith(promise) {
        response = promise;
      },
    });
    return response;
  }
  for (const path of ["/previews/map/requests.json", "/previews/map/junctions.json"]) {
    assert.deepEqual(await (await offline(path)).json(), { path });
  }
  assert.equal(await offline("/previews/map/requests.json", { headers: auth }), undefined);
  assert.equal(await offline("/v1/reportes", { method: "POST" }), undefined);
  assert.equal(await offline("/reportes/uno"), undefined);
});
