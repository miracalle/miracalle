import assert from "node:assert/strict";
import { randomBytes, generateKeyPairSync, sign, createHash } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";
import { encode } from "cbor2";
import { appPackage, authorizeUpload, uploadAction, uploadHeader } from "@miracalle/contracts/integrity.ts";
import { hash, Invalid, jsonBody } from "../src/inputs.ts";
import { refused, validPlay, validWeb, verifyApple, type Binding, type Providers } from "../src/providers.ts";
import { challenge, consumeGrant, verifyUpload } from "../src/uploads.ts";
import { openStore, providers } from "../src/local.ts";

let store: ReturnType<typeof openStore>;
const owner = hash("owner"),
  other = hash("other");
const raw = JSON.stringify({ summary: "Descripción de prueba", photo: "synthetic" });
const digest = hash(raw);
const keyId = randomBytes(32).toString("base64");
const synthetic: Providers = { ready: () => true, check: async () => undefined };
const request = (grant: string) =>
  new Request("https://example.invalid/v1/reportes", {
    method: "POST",
    headers: { [uploadHeader]: grant, "content-type": "application/json" },
    body: raw,
  });
const begin = () => challenge(store, owner, { digest, platform: "web" });

beforeEach(() => {
  store = openStore(":memory:");
});
afterEach(() => {
  store.close();
});

test("only challenge material reaches the verification service, never the draft", async (t) => {
  const challenge = begin();
  const calls: string[] = [];
  const token = "synthetic";
  t.mock.method(globalThis, "fetch", async (url: string, config: RequestInit) => {
    calls.push(url);
    assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const data = config.body as URLSearchParams;
    assert.deepEqual([...data.keys()], ["secret", "response"]);
    assert.equal(data.get("response"), token);
    return Response.json({
      hostname: "miracalle.mx",
      success: true,
      action: uploadAction,
      cdata: challenge.nonce,
      challenge_ts: new Date().toISOString(),
    });
  });
  const { grant } = await verifyUpload(store, owner, { nonce: challenge.nonce, token }, providers);
  assert.equal(calls.length, 1);
  assert.throws(() => consumeGrant(store.db, other, request(grant)), Invalid);
  const expected = consumeGrant(store.db, owner, request(grant));
  assert.equal(expected, digest);
  assert.deepEqual(await jsonBody(request(grant), 1_600_000, expected), JSON.parse(raw));
  assert.throws(() => consumeGrant(store.db, owner, request(grant)), Invalid);
  assert.equal(store.db.prepare("SELECT 1 FROM review_spend").get(), undefined);
});

test("a pending or rejected verification cannot be replayed, even concurrently", async () => {
  const { nonce } = begin();
  await assert.rejects(verifyUpload(store, other, { nonce }, synthetic), Invalid);
  let count = 0;
  const pass = {
    ...synthetic,
    check: async () => {
      count++;
      return undefined;
    },
  };
  const both = await Promise.allSettled([
    verifyUpload(store, owner, { nonce }, pass),
    verifyUpload(store, owner, { nonce }, pass),
  ]);
  assert.equal(count, 1);
  assert.equal(both.filter((r) => r.status === "fulfilled").length, 1);
  const next = begin();
  await assert.rejects(
    verifyUpload(store, owner, next, {
      ...synthetic,
      check: async () => {
        throw refused();
      },
    }),
    Invalid,
  );
  await assert.rejects(verifyUpload(store, owner, next, pass), Invalid);
  assert.equal(count, 1);
});

test("proof expires, is bound to exact image bytes and is limited per sender", async () => {
  const stale = begin();
  store.db.exec("UPDATE challenges SET created=0");
  await assert.rejects(verifyUpload(store, owner, stale, synthetic), Invalid);
  const { grant } = await verifyUpload(store, owner, begin(), synthetic);
  store.db.exec("UPDATE upload_grants SET expires=0");
  assert.throws(() => consumeGrant(store.db, owner, request(grant)), Invalid);
  const changed = challenge(store, owner, { digest: hash(raw.replace("synthetic", "changed")), platform: "web" });
  const fresh = await verifyUpload(store, owner, changed, synthetic);
  const expected = consumeGrant(store.db, owner, request(fresh.grant));
  await assert.rejects(jsonBody(request(fresh.grant), 1_600_000, expected), Invalid);
  assert.throws(() => consumeGrant(store.db, owner, request(fresh.grant)), Invalid);
  for (let i = 3; i < 20; i++) begin();
  assert.throws(begin, (error: unknown) => error instanceof Invalid && error.status === 429);
  assert.throws(() => challenge(store, owner, { digest, platform: "other" }), Invalid);
  assert.throws(() => challenge(store, owner, { digest, platform: "ios" }), Invalid);
});

test("web tokens need the right site, action, nonce and fresh challenge time", () => {
  const binding: Binding = { platform: "web", created: Date.now(), nonce: "link", keyId: null };
  const valid = {
    success: true,
    hostname: "miracalle.mx",
    action: uploadAction,
    cdata: "link",
    challenge_ts: new Date().toISOString(),
  };
  assert.ok(validWeb(valid, binding));
  for (const patch of [
    { success: false },
    { hostname: "www.miracalle.mx" },
    { action: "login" },
    { cdata: "another" },
    { challenge_ts: "bad" },
    { challenge_ts: new Date(0).toISOString() },
    { challenge_ts: new Date(Date.now() + 90_000).toISOString() },
  ]) {
    assert.ok(!validWeb({ ...valid, ...patch }, binding));
  }
});

test("Play checks classical and hybrid delivery certificates, package, licence, device and request", (t) => {
  const binding: Binding = { platform: "android", created: Date.now(), nonce: "intent", keyId: null };
  const legacy = randomBytes(32),
    classical = randomBytes(32),
    postQuantum = randomBytes(32),
    upload = randomBytes(32);
  const fingerprint = (key: Buffer) => key.toString("hex").toUpperCase().match(/../g)!.join(":");
  const digest = (key: Buffer) => key.toString("base64url");
  const configured = [legacy, classical, postQuantum].map(fingerprint).join(", ");
  const valid = {
    requestDetails: { requestPackageName: appPackage, requestHash: "intent", timestampMillis: String(Date.now()) },
    appIntegrity: {
      appRecognitionVerdict: "PLAY_RECOGNIZED",
      packageName: appPackage,
      versionCode: "4",
      certificateSha256Digest: [digest(legacy)],
    },
    deviceIntegrity: { deviceRecognitionVerdict: ["MEETS_DEVICE_INTEGRITY"] },
    accountDetails: { appLicensingVerdict: "LICENSED" },
  };
  t.mock.property(process, "env", {
    ...process.env,
    MIRACALLE_PLAY_SHA256: legacy.toString("hex"),
    MIRACALLE_APPLE_TEAM: "TESTTEAM00",
    MIRACALLE_TURNSTILE_SECRET: "0x" + "a".repeat(24),
  });
  const check = (...digests: string[]) =>
    validPlay({ ...valid, appIntegrity: { ...valid.appIntegrity, certificateSha256Digest: digests } }, binding);
  assert.ok(validPlay(valid, binding));
  process.env.MIRACALLE_PLAY_SHA256 = configured;
  assert.ok(providers.ready());
  assert.ok(check(digest(legacy)));
  assert.ok(check(digest(classical), digest(postQuantum)));
  assert.ok(check(digest(postQuantum) + "="));
  assert.ok(!check(digest(upload)));
  assert.ok(!check(digest(classical), digest(upload)));
  assert.ok(!check());
  for (const patch of [
    { testingDetails: { isTestingResponse: true } },
    { accountDetails: { appLicensingVerdict: "UNLICENSED" } },
    { deviceIntegrity: { deviceRecognitionVerdict: ["MEETS_BASIC_INTEGRITY"] } },
    ...[
      { requestPackageName: "malformed" },
      { requestHash: "unrelated" },
      { timestampMillis: "NaN" },
      { timestampMillis: "0" },
    ].map((r) => ({ requestDetails: { ...valid.requestDetails, ...r } })),
    ...[
      { versionCode: "3" },
      { packageName: "another" },
      { appRecognitionVerdict: "UNRECOGNIZED_VERSION" },
      { certificateSha256Digest: [] },
    ].map((a) => ({ appIntegrity: { ...valid.appIntegrity, ...a } })),
  ]) {
    assert.ok(!validPlay({ ...valid, ...patch }, binding));
  }
  for (const bad of ["", configured + ",", configured + ",invalid", ":" + fingerprint(legacy)]) {
    process.env.MIRACALLE_PLAY_SHA256 = bad;
    assert.ok(!providers.ready());
    assert.ok(!validPlay(valid, binding));
  }
});

test("iOS persists the verified public key per sender and enforces a rising counter", async () => {
  const first = challenge(store, owner, { platform: "ios", keyId, digest });
  assert.equal(first.register, true);
  const apple: Providers = {
    ready: () => true,
    check: async ({ key }) => {
      assert.equal(key, undefined);
      return { publicKey: "synthetic", counter: 1 };
    },
  };
  await verifyUpload(store, owner, first, apple);
  const next = challenge(store, owner, { platform: "ios", keyId, digest });
  assert.equal(next.register, false);
  const different = challenge(store, other, { platform: "ios", keyId, digest });
  assert.equal(different.register, true);
  await assert.rejects(verifyUpload(store, other, different, apple), Invalid);
  await assert.rejects(verifyUpload(store, owner, next, { ...apple, check: async ({ key }) => key }), Invalid);
  const third = challenge(store, owner, { platform: "ios", keyId, digest });
  await verifyUpload(store, owner, third, {
    ...apple,
    check: async ({ key }) => {
      assert.equal(key?.counter, 1);
      return { publicKey: "synthetic", counter: 2 };
    },
  });
});

test("a real P-256 assertion must match the stored key, app, challenge and counter", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const team = "TESTTEAM00";
  const previous = process.env.MIRACALLE_APPLE_TEAM;
  process.env.MIRACALLE_APPLE_TEAM = team;
  try {
    const binding: Binding = { platform: "ios", created: Date.now(), nonce: randomBytes(32).toString("hex"), keyId };
    const auth = Buffer.alloc(37);
    Buffer.from(hash(team + "." + appPackage), "hex").copy(auth);
    auth.writeUInt32BE(7, 33);
    const clientHash = Buffer.from(hash(binding.nonce), "hex");
    const nonce = createHash("sha256").update(auth).update(clientHash).digest();
    const signature = sign("sha256", nonce, privateKey);
    const assertion = Buffer.from(
      encode({ authenticatorData: new Uint8Array(auth), signature: new Uint8Array(signature) }),
    ).toString("base64");
    const key = { publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(), counter: 4 };
    const proof = { assertion };
    const next = verifyApple({ binding, proof, key });
    assert.equal(next.counter, 7);
    assert.throws(() => verifyApple({ binding, proof, key: next }), Invalid);
    assert.throws(() => verifyApple({ binding: { ...binding, nonce: "different" }, proof, key }), Invalid);
    assert.throws(() => verifyApple({ binding, proof: { assertion, attestation: assertion } }), Invalid);
    process.env.MIRACALLE_APPLE_TEAM = "OTHERTEAM0";
    assert.throws(() => verifyApple({ binding, proof, key }), Invalid);
  } finally {
    if (previous === undefined) delete process.env.MIRACALLE_APPLE_TEAM;
    else process.env.MIRACALLE_APPLE_TEAM = previous;
  }
});

test("the client sends a digest and token before uploading and rejects a malformed grant", async () => {
  const seen: string[] = [];
  const request = async (path: string, method: string, body: unknown) => {
    assert.equal(method, "POST");
    assert.ok(!JSON.stringify(body).includes("Descripción"));
    seen.push(path);
    if (path === "desafio") return challenge(store, owner, body as Record<string, unknown>);
    return verifyUpload(store, owner, body as Record<string, unknown>, synthetic);
  };
  const grant = await authorizeUpload(request, "web", digest, async () => ({ token: "synthetic" }));
  assert.match(grant, /^[a-f0-9]{64}$/);
  assert.deepEqual(seen, ["desafio", "verificar"]);
  await assert.rejects(
    authorizeUpload(
      async () => ({ nonce: "bad" }),
      "web",
      digest,
      async () => ({ token: "" }),
    ),
  );
  await assert.rejects(
    authorizeUpload(
      async (path) => (path === "desafio" ? begin() : {}),
      "web",
      digest,
      async () => ({ token: "test" }),
    ),
  );
});
