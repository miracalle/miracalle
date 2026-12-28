import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { Miniflare, Response } from "miniflare";
import sharp from "sharp";
import { noticeVersion, uploadHeader, zoneVersion } from "@miracalle/contracts/integrity.ts";
import { hash } from "../src/inputs.ts";
import { withoutMetadata } from "../src/worker.ts";
import config from "../wrangler.json" with { type: "json" };

const photo = async () =>
  sharp({ create: { width: 320, height: 200, channels: 3, background: "navy" } })
    .withExif({ IFD0: { Artist: "private-metadata" } })
    .jpeg()
    .toBuffer();

test("strip JPEG application markers even if the image transformer kept them", async () => {
  const input = await photo();
  assert.ok(input.includes("private-metadata"));
  const output = withoutMetadata(input);
  assert.equal(output.includes("private-metadata"), false);
  assert.equal((await sharp(output).metadata()).exif, undefined);
  assert.deepEqual(await sharp(output).raw().toBuffer(), await sharp(input).raw().toBuffer());
  for (const bytes of [
    input.subarray(0, 30),
    Buffer.concat([input, input]),
    Buffer.concat([output, Buffer.from("extra")]),
    Buffer.from("ffd8ffe10000ffd9", "hex"),
    Buffer.concat([output.subarray(0, -2), Buffer.from("fffe0002ffd9", "hex")]),
  ]) {
    assert.throws(() => withoutMetadata(bytes));
  }
});

test("private Worker isolates zone reports from photos, persists across restarts and consumes grants once", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "miracalle-worker-"));
  const cli = fileURLToPath(new URL("bin/wrangler.js", import.meta.resolve("wrangler/package.json")));
  execFileSync(process.execPath, [cli, "deploy", "--dry-run", "--outdir", dir], {
    cwd: join(import.meta.dirname, ".."),
    env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" },
  });
  const contents = readFileSync(join(dir, "worker.js"), "utf8");
  const key = randomBytes(32).toString("hex");
  const settings = {
    MIRACALLE_APPLE_TEAM: "TESTTEAM00",
    MIRACALLE_PLAY_SHA256: "aa".repeat(32),
    MIRACALLE_TURNSTILE_SECRET: "0x" + "T".repeat(24),
    MIRACALLE_DECISIONS_KEY: "synthetic",
    MIRACALLE_ADMIN_TOKEN: randomBytes(32).toString("hex"),
    MIRACALLE_PUBLISHER: "Prueba",
    MIRACALLE_ADDRESS: "Prueba",
    MIRACALLE_REPORTS: "enabled",
  };
  const [binding] = config.durable_objects.bindings;
  const reviewed: Buffer[] = [];
  const start = () =>
    new Miniflare({
      cf: false,
      enableDevRegistry: false,
      logRequests: false,
      telemetry: { enabled: false },
      resourcePersistencePath: dir,
      workers: [
        {
          config: {
            name: config.name,
            compatibilityDate: config.compatibility_date,
            compatibilityFlags: config.compatibility_flags,
            manifest: {
              mainModule: "worker.js",
              modulesRoot: dir,
              modules: { "worker.js": { type: "esm", contents } },
            },
            env: {
              ...Object.fromEntries(Object.entries(settings).map(([k, value]) => [k, { type: "text", value }])),
              [binding.name]: { type: "durable-object", worker: config.name, exportName: binding.class_name },
              [config.images.binding]: { type: "images", dev: { remote: false } },
            },
            exports: { [binding.class_name]: { type: "durable-object", storage: "sqlite" } },
          },
          dev: {
            outboundService: {
              type: "fetcher",
              handler: async (request) => {
                if (request.url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
                  const data = new URLSearchParams(await request.text());
                  assert.deepEqual([...data.keys()], ["secret", "response"]);
                  return Response.json({
                    success: true,
                    hostname: "miracalle.mx",
                    action: "report_upload",
                    cdata: data.get("response"),
                    challenge_ts: new Date().toISOString(),
                  });
                }
                assert.equal(request.url, "https://api.openai.com/v1/decisions");
                const data = (await request.json()) as {
                  input: { content: { image_url: string }[] }[];
                  questions: { name: string }[];
                };
                if (settings.MIRACALLE_REPORTS === "zones") {
                  assert.deepEqual(data.input[1].content, [
                    { type: "input_json", data: { tema: "Bache", problema: "Bache en la calle" } },
                  ]);
                } else reviewed.push(Buffer.from(data.input[1].content[1].image_url.split(",")[1], "base64"));
                return Response.json({
                  usage: { input_tokens: 800 },
                  answers: data.questions.map(({ name }) => ({
                    name,
                    type: "predicate",
                    probability: ["civic", "searchable", "evidence"].includes(name) ? 1 : 0,
                  })),
                });
              },
            },
          },
        },
      ],
    });
  let worker = start();
  t.after(async () => {
    await worker.dispose();
    rmSync(dir, { recursive: true, force: true });
  });
  const send = (path: string, body?: object, grant?: string) =>
    worker.dispatchFetch("https://miracalle.mx" + path, {
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key,
        ...(grant ? { [uploadHeader]: grant } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const report = {
    id: randomUUID(),
    area: "chalco",
    topic: "bache",
    street: "Cruce de prueba",
    observed: "2026-01-01",
    summary: "Bache en el carril lateral del cruce.",
    cell: { x: 11600, y: 8200 },
    photo: (await photo()).toString("base64"),
    ai: true,
    terms: true,
    publish: true,
  };
  async function authorize(body: object, version: string) {
    const { nonce } = (await (
      await send("/v1/desafio", { digest: hash(JSON.stringify(body)), platform: "web", noticeVersion: version })
    ).json()) as { nonce: string };
    assert.match(nonce, /^[a-f0-9]{64}$/);
    const { grant } = (await (await send("/v1/verificar", { nonce, token: nonce })).json()) as { grant: string };
    assert.match(grant, /^[a-f0-9]{64}$/);
    return grant;
  }
  const grant = await authorize(report, noticeVersion);
  const { path } = (await (await send("/v1/reportes", report, grant)).json()) as { path: string };
  assert.match(path, /^\/reportes\/bache-chalco-/);
  assert.equal((await send("/v1/reportes", report, grant)).status, 412);
  assert.equal(reviewed.length, 1);
  assert.equal(reviewed[0].includes("private-metadata"), false);
  assert.equal((await sharp(reviewed[0]).metadata()).width, 319);
  const image = "/v1/public/casos/" + path.slice(10) + "/foto";
  const full = { ...settings };
  await worker.dispose();
  Object.assign(settings, { MIRACALLE_REPORTS: "zones", MIRACALLE_PUBLISHER: "", MIRACALLE_ADDRESS: "" });
  worker = start();
  assert.deepEqual(await (await send("/v1/estado")).json(), {
    accepting: true,
    notice: { mode: "zones", version: zoneVersion },
  });
  assert.equal((await send(image)).status, 404);
  assert.equal((await send(path)).status, 404);
  assert.deepEqual(await (await send("/v1/public/mapa")).json(), { items: [], more: false });
  const zone = {
    id: report.id,
    area: report.area,
    topic: report.topic,
    observed: report.observed,
    problem: 0,
    ai: true,
    terms: true,
    publish: true,
  };
  const posted = await send("/v1/reportes", zone, await authorize(zone, zoneVersion));
  const { path: zonePath } = (await posted.json()) as { path: string };
  assert.match(zonePath, /^\/reportes\/bache-chalco-/);
  await worker.dispose();
  worker = start();
  assert.match(await (await send(zonePath)).text(), /Sin punto en el mapa/);
  assert.equal((await send("/v1/public/casos/" + zonePath.slice(10) + "/foto")).status, 404);
  await worker.dispose();
  Object.assign(settings, full);
  worker = start();
  assert.equal((await send(zonePath)).status, 404);
  assert.deepEqual(Buffer.from(await (await send(image)).arrayBuffer()), reviewed[0]);
  assert.ok((await (await send("/v1/public/mapa")).text()).includes(path));
  assert.equal((await send(path)).status, 200);
  const deleted = await worker.dispatchFetch("https://miracalle.mx/v1/me/reportes/" + report.id, {
    method: "DELETE",
    headers: { authorization: "Bearer " + key },
  });
  assert.equal(deleted.status, 200);
  assert.equal((await send(image)).status, 404);
  assert.equal((await send(path)).status, 404);
  assert.deepEqual(await (await send("/v1/public/mapa")).json(), { items: [], more: false });
});
