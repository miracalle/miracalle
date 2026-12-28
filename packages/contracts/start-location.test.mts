import assert from "node:assert/strict";
import { test } from "node:test";
import atlas from "./cartography/requests.json" with { type: "json" };
import localities from "../data/localidades.json" with { type: "json" };
import { cameraAt, initialCamera, type LocationFix } from "./start-location.ts";
import {
  codeAt,
  labelsFor,
  moveCamera,
  position,
  project,
  reportAreaId,
  reportCenter,
  suggestions,
  zoom,
  type Atlas,
} from "./streets.ts";
import { channel, placeFor, serviceDirectory } from "./places.ts";
import { draftLocation } from "./drafts.ts";

const map = atlas as Atlas;
const site = "https://miracalle.mx";
const near = (coords: LocationFix) => cameraAt(map, coords, "device");
const cdmx = { latitude: 19.43, longitude: -99.13, accuracy: 16 };
const guadalajara = { latitude: 20.67, longitude: -103.35, accuracy: 35 };

test("the startup point remains local and does not make a location request with a usable device fix", async (t) => {
  const call = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected");
  });
  const cam = await initialCamera(map, async () => cdmx, site, new AbortController().signal);
  assert.ok(cam);
  assert.deepEqual(cam.origin, project(cdmx.longitude, cdmx.latitude));
  assert.equal(codeAt(map, cam), "09015");
  assert.equal(cam.regional, undefined);
  assert.equal(call.mock.callCount(), 0);
  for (const [latitude, longitude, code] of [
    [19.27, -98.9, "15025"],
    [19.28, -99.65, "15106"],
  ] as const) {
    const result = await near({ latitude, longitude });
    assert.ok(result);
    assert.equal(codeAt(map, result), code);
  }
});

test("an unavailable device falls back to a private first-party estimate without a GPS marker", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, site + "/v1/zona");
    assert.equal(init.credentials, "omit");
    assert.equal(init.cache, "no-store");
    assert.equal(init.referrerPolicy, "no-referrer");
    assert.equal(init.body, undefined);
    return Response.json({ latitude: 19.27, longitude: -98.9 });
  });
  for (const device of [
    async () => undefined,
    async () => {
      throw Error("denied");
    },
    async () => ({ ...cdmx, accuracy: 30_000 }),
  ]) {
    const cam = await initialCamera(map, device, site, new AbortController().signal);
    assert.ok(cam?.estimated);
    assert.equal(cam.origin, undefined);
    assert.equal(codeAt(map, cam), "15025");
  }
  assert.equal(calls.mock.callCount(), 3);
});

test("an interaction cancels a late fix and missing or invalid estimates leave the default map usable", async (t) => {
  const later = new AbortController();
  const call = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  const pending = initialCamera(map, async () => cdmx, site, later.signal);
  later.abort();
  assert.equal(await pending, undefined);
  assert.equal(call.mock.callCount(), 0);
  assert.equal(await initialCamera(map, async () => undefined, site, new AbortController().signal), undefined);
  for (const coords of [
    { latitude: 0, longitude: 0 },
    { latitude: NaN, longitude: -99.13 },
    { latitude: 40.71, longitude: -74 },
  ]) {
    assert.equal(await near(coords), undefined);
  }
  call.mock.mockImplementation(async () => {
    throw Error("offline");
  });
  assert.equal(await initialCamera(map, async () => undefined, site, new AbortController().signal), undefined);
});

test("INEGI municipal maps centre on the supplied point and preserve their projection when panning or zooming", async () => {
  const cam = await near(guadalajara);
  assert.ok(cam?.regional);
  const town = cam.regional.at(cam);
  assert.equal(town?.code, "14039");
  assert.equal(town?.area, "guadalajara");
  const frame = { width: 375, height: 667 };
  const labels = labelsFor(
    { roads: { tiles: [], names: [], labels: [], towns: [] }, land: { labels: [], parks: [], water: [] } },
    cam,
    frame,
  );
  const label = labels.find((item) => item.title === "Guadalajara");
  assert.ok(label && town?.inside(cam));
  assert.ok(Math.abs(label.y - position(cam, cam, frame).y) >= 24);
  assert.match(town!.link(0), /^\/servicios\/jalisco#/);
  const moved = moveCamera(cam, { width: 375, height: 670 }, { x: 180, y: 330 }, { x: 185, y: 343 });
  assert.equal(moved.regional, cam.regional);
  assert.equal(zoom(moved, 1.6).regional, cam.regional);
  assert.ok(Math.abs(cam.x - moved.x) < 25 && Math.abs(cam.y - moved.y) < 45);
  const coarse = await cameraAt(map, guadalajara, "connection");
  assert.ok(coarse?.estimated && !coarse.origin);
  assert.equal(coarse.regional?.at(coarse)?.code, town!.code);
});

test("every city in the INEGI locality catalogue resolves to its own municipality, including multipart Torreón", async () => {
  for (const [id, { lon, lat, code }] of Object.entries(localities)) {
    const cam = await near({ longitude: lon, latitude: lat });
    assert.ok(cam, id);
    const municipal = cam.regional?.at(cam);
    assert.equal(municipal?.code ?? codeAt(map, cam), code.slice(0, 5), id);
    if (municipal) assert.equal(municipal.area, id);
  }
});

test("a municipal search stays local, distinguishes namesakes and opens a draft without a guessed pin", async () => {
  const cam = await near(guadalajara);
  assert.ok(cam?.regional);
  const matches = (q: string) => suggestions(map, undefined, q, { ...cam, indicator: 2 });
  assert.equal(matches("Zapopan")[0]?.detail, "Jalisco · 14120");
  assert.equal(matches("Cancún")[0]?.detail, "Quintana Roo · 23005");
  const villages = matches("San Juan Mixtepec");
  assert.equal(villages.length, 2);
  assert.notEqual(villages[0].detail, villages[1].detail);
  const destination = matches("14094")[0];
  assert.equal(destination.indicator, 2);
  const town = destination.regional?.at(destination);
  assert.equal(town?.name, "Tequila");
  const place = placeFor(town!.area);
  assert.equal(place?.label, "Tequila, Jalisco");
  assert.equal(channel(place!), undefined);
  const draft = draftLocation({ area: "", street: "" }, place!.id);
  assert.equal(draft.area, "mx-14094");
  assert.equal(draft.pin, undefined);
  assert.equal(placeFor("mx-00000"), undefined);
  assert.equal(placeFor("mx-14039"), undefined);
});

test("choosing a municipality with streets opens the report map inside its boundaries", async () => {
  const cam = await near(guadalajara);
  assert.ok(cam?.regional);
  for (const code of Object.keys(map.limits)) {
    const area = reportAreaId(code)!;
    const match = suggestions(map, undefined, code, cam)[0];
    assert.equal(match.regional?.at(match)?.area, area, code);
    const focus = reportCenter(map, area);
    assert.ok(focus, code);
    assert.equal(codeAt(map, focus), code);
  }
  assert.equal(reportCenter(map, "mx-14094"), undefined);
});

test("all 2,478 municipal labels lie inside their own shapes and resolve to unique report areas", async () => {
  const cam = await near(guadalajara);
  assert.ok(cam?.regional);
  const mapped = cam.regional.visible([-Infinity, -Infinity, Infinity, Infinity]);
  assert.equal(mapped.length, 2478);
  assert.equal(new Set(serviceDirectory.map((t) => t.area)).size, mapped.length);
  const missed = mapped.filter((t) => cam.regional!.at(t)?.code !== t.code || !placeFor(t.area));
  assert.deepEqual(
    missed.map((t) => t.code),
    [],
  );
});
