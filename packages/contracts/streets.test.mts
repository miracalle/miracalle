import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  approximate,
  attribution,
  bounds,
  center,
  cities,
  clusters,
  codeAt,
  extent,
  filters,
  gesture,
  isChalco,
  labelsFor,
  maxZoom,
  minZoom,
  moveCamera,
  nearbyCrossing,
  nearZone,
  period,
  periodFor,
  position,
  recordCount,
  recordPage,
  reportAreaId,
  requestDate,
  states,
  suggestions,
  topics,
  validCell,
  within,
  world,
  zonesIn,
  zoom,
  type Atlas,
  type Base,
  type Junction,
  type Zone,
} from "./streets.ts";
import {
  communityIn,
  draftLocation,
  DraftError,
  forReview,
  readPins,
  readReceipt,
  reportTopic,
  requestError,
  type Draft,
} from "./drafts.ts";
import refs from "./references.json" with { type: "json" };
import requests from "./cartography/requests.json" with { type: "json" };
import roads from "./cartography/inegi.json" with { type: "json" };
import land from "./cartography/openstreetmap.json" with { type: "json" };
import junctions from "./cartography/junctions.json" with { type: "json" };

const atlas = requests as Atlas,
  base = { roads, land } as Base;
const frame = { width: 390, height: 844 };
const id = "abcabcab-4321-44ab-8abc-001122334455";
const path = "/reportes/bache-cuauhtemoc-123";
const point = approximate(center);

test("the historical archive includes only neighborhood anchors and typed, dated service records", () => {
  const totals = { cdmx: 0, chalco: 0 };
  const names = new Set<string>();
  const services = new Set<string>();
  for (const z of atlas.zones) {
    assert.deepEqual(Object.keys(z).sort(), ["code", "name", "records", "x", "y"]);
    assert.match(z.code, /^(09(00[2-9]|01[0-7])|15025)$/);
    assert.ok(z.name);
    assert.ok(!names.has(z.name + z.code));
    names.add(z.name + z.code);
    assert.deepEqual(approximate(z), { x: z.x, y: z.y });
    assert.ok(within(z.x, z.y, extent));
    const chalco = isChalco(z);
    assert.equal(period(z), chalco ? "Chalco · 2025–26" : "Locatel · 2022");
    assert.equal(attribution(z).url, chalco ? refs.chalcoLights.url : refs.archive.url);
    if (chalco) assert.deepEqual(Object.keys(z.records), ["alumbrado"]);
    for (const [kind, rows] of Object.entries(z.records)) {
      services.add(kind);
      assert.ok(rows.length >= 10);
      let last = 365;
      for (const row of rows) {
        const [start, end, status] = row;
        assert.ok(row.length === 3 && row.every(Number.isSafeInteger));
        assert.ok(chalco ? start === 0 && end === 0 : start > 0 && start <= last && (end === 0 || end >= start));
        assert.ok(states[status]);
        last = start;
      }
    }
    totals[chalco ? "chalco" : "cdmx"] += recordCount(z, "all");
  }
  assert.equal(names.size, 926);
  assert.deepEqual(services, new Set(topics));
  assert.deepEqual(totals, { cdmx: 63635, chalco: 999 });
  assert.equal(periodFor(atlas.zones, center), "CDMX y Chalco");
  assert.equal(requestDate(1), "1 ene 2022");
  assert.equal(requestDate(365), "31 dic 2022");
  assert.equal(requestDate(0), "2025–2026");
});

test("each transparent heat layer spans the anchors for the same service as its list", () => {
  assert.deepEqual(Object.keys(atlas.frames).sort(), Object.keys(filters).sort());
  for (const kind of ["all", ...topics] as const) {
    const [x, y, w, h] = atlas.frames[kind];
    const png = readFileSync(new URL("./cartography/" + kind + ".png", import.meta.url));
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.ok(png.includes("tRNS"));
    assert.equal(png.readUInt32BE(16) * 4, w);
    assert.equal(png.readUInt32BE(20) * 4, h);
    for (const z of atlas.zones) if (recordCount(z, kind)) assert.ok(within(z.x, z.y, [x, y, x + w, y + h]));
  }
});

test("map gestures keep the point under the fingers, restrict zoom, and round-trip screen coordinates", () => {
  const from = { x: 245, y: 380 },
    to = { x: 153, y: 293 },
    location = world(from, center, frame);
  const cam = moveCamera(center, frame, from, to, 2);
  assert.ok(Math.hypot(position(location, cam, frame).x - to.x, position(location, cam, frame).y - to.y) < 1e-8);
  assert.equal(zoom(cam, 999).scale, maxZoom);
  assert.equal(zoom(cam, 0.001).scale, minZoom);
  assert.deepEqual(
    gesture([
      { x: 0, y: 0 },
      { x: 6, y: 8 },
    ]),
    { x: 3, y: 4, span: 10 },
  );
  assert.ok(within(location.x, location.y, bounds(cam, frame)));
  for (const rings of Object.values(atlas.limits)) for (const [x, y] of rings.flat()) assert.ok(within(x, y, extent));
});

test("the street index finds accents, neighborhoods, intersections and municipal boundaries offline", () => {
  assert.equal(codeAt(atlas, center), "09015");
  assert.equal(reportAreaId(codeAt(atlas, center)), "cuauhtemoc");
  assert.equal(codeAt(atlas, { x: 0, y: 0 }), "");
  assert.equal(nearbyCrossing(base.roads, junctions as Junction[], center), "Mérida y Tabasco");
  assert.ok(suggestions(atlas, base, "merida", center).some((m) => m.street === "Mérida"));
  assert.equal(suggestions(atlas, base, "  chalco ", center)[0].name, "Chalco");
  assert.equal(suggestions(atlas, base, "roma norte iii", center)[0].detail, "Cuauhtémoc");
  assert.ok(labelsFor(base, center, frame).length);
  assert.equal(base.roads.towns.length, 66);
  for (const [name, x, y, code] of base.roads.towns) {
    assert.ok(name);
    assert.ok(within(x, y, extent));
    assert.ok(["15025", "15106"].includes(code));
  }
  assert.equal(suggestions(atlas, base, "Cacalomacan", cities[2])[0].detail, "Toluca");
  assert.equal(suggestions(atlas, base, "La Candelaria Tlapala", cities[1])[0].detail, "Chalco");
  assert.ok(labelsFor(base, cities[2], frame).some((row) => row.title === "Toluca de Lerdo"));
  assert.deepEqual(suggestions(atlas, undefined, "", center), cities);
  assert.deepEqual(suggestions(atlas, base, "zzz_example_unavailable", center), []);
});

test("pins and the filtered list count the same requests, and a tap picks its nearest zone", () => {
  for (const filter of ["all", "bacheo", "alumbrado"] as const) {
    const list = zonesIn(atlas, center, frame, filter);
    assert.ok(list.length > 0);
    const first = list[0];
    assert.equal(nearZone(list, center, frame, position(first, center, frame)), first);
    const groups = clusters(list, filter, center, frame);
    const { rows, total, more } = recordPage(list, filter, 8);
    assert.equal(
      groups.reduce((n, g) => n + g.count, 0),
      total,
    );
    assert.ok(more);
    assert.equal(rows.length, 8);
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
    for (const [i, row] of rows.entries()) {
      if (filter !== "all") assert.equal(row.kind, filter);
      if (i > 0) assert.ok(rows[i - 1].data[0] >= row.data[0]);
    }
  }
  const chalco = atlas.zones.filter(isChalco);
  const combined = recordPage(chalco, "all", 1000);
  assert.equal(combined.rows.length, 63);
  assert.equal(
    combined.rows.reduce((n, r) => n + r.count, 0),
    999,
  );
  assert.equal(combined.more, false);
  assert.deepEqual(recordPage(chalco, "bacheo"), { rows: [], total: 0, more: false });
  const z: Zone = {
    ...chalco[0],
    records: {
      bacheo: [
        [35, 37, 0],
        [35, 37, 0],
        [35, 36, 0],
        [35, 0, 1],
      ],
    },
  };
  assert.deepEqual(
    recordPage([z], "all").rows.map((r) => r.count),
    [2, 1, 1],
  );
});

test("moving a report replaces stale street matches and preserves local edits on zoom", () => {
  const start = { area: "cuauhtemoc", street: "Mérida y Tabasco" };
  const match = draftLocation(start, "alvaro-obregon", center, "Paseo de la Reforma");
  assert.equal(match.street, "Paseo de la Reforma");
  assert.deepEqual(draftLocation(match, match.area, zoom(center, 2)), match);
  assert.equal(draftLocation(match, "chalco", cities[1]).street, "");
  assert.equal(draftLocation(match, "toluca").street, "");
  const moved = draftLocation(match, match.area, { x: center.x + 8, y: center.y + 4 });
  assert.equal(moved.streetSource, "pin");
  assert.equal(moved.street, "");
  assert.equal(draftLocation(start, start.area, center).street, start.street);
  assert.equal(draftLocation({ ...start, area: "" }, start.area).street, start.street);
  assert.equal(draftLocation(start, "chalco").street, "");
  assert.equal(draftLocation(match, "", center).pin, undefined);
});

test("only an explicitly consented report and rounded point can leave this device", () => {
  const item: Draft = {
    id,
    topic: "bache",
    observed: "2025-06-01",
    summary: "Hay un bache junto al paso peatonal.",
    area: "cuauhtemoc",
    street: "Mérida y Tabasco",
    streetSource: "pin",
    revision: 8,
    pending: true,
    pin: { x: center.x + 3, y: center.y - 1 },
  };
  const body = forReview(item, [true, true, true]);
  assert.deepEqual(body.cell, point);
  assert.deepEqual(Object.keys(body).sort(), [
    "ai",
    "area",
    "cell",
    "id",
    "observed",
    "photo",
    "publish",
    "street",
    "summary",
    "terms",
    "topic",
  ]);
  assert.ok(validCell(atlas.limits, item.area, point));
  for (const cell of [false, null, item.pin, { ...point, extra: 5 }, { ...point, x: NaN }, { x: 0, y: 0 }]) {
    assert.equal(validCell(atlas.limits, item.area, cell), false);
  }
  assert.equal(validCell(atlas.limits, "chalco", point), false);
  for (const permission of [[], [true, true], [false, true, true], [true, false, true], [true, true, false]])
    assert.throws(() => forReview(item, permission));
  assert.throws(() => forReview({ ...item, receipt: { id, status: "withdrawn" } }, [true, true, true]));
  assert.equal(reportTopic("alumbrado"), "alumbrado");
  assert.ok(requestError("reportes", 400) instanceof DraftError);
  for (const code of [409, 429, 500, 503]) assert.ok(!(requestError("reportes", code) instanceof DraftError));
});

test("community data cannot redirect off-site or reveal a precise pin", () => {
  const published = { id, status: "published", path };
  assert.deepEqual(readReceipt({ ...published, extra: "discard" }, id), published);
  for (const patch of [
    { id: "other" },
    { path: [path] },
    { path: "//another.example" },
    { status: "private" },
    { path: "/reportes/../uno" },
  ]) {
    assert.throws(() => readReceipt({ ...published, ...patch }, id));
  }
  const pin = { path, ...point, title: "Cruce peatonal", topic: "bache", observed: "2025-01-01" };
  const pins = readPins({
    more: false,
    items: [
      { ...pin, other: "discard" },
      { ...pin, path: path + "-2" },
    ],
  });
  assert.deepEqual(pins.items[0], pin);
  assert.equal(communityIn(pins.items, "all", center, frame).groups.length, 1);
  assert.equal(communityIn(pins.items, "alumbrado", center, frame).visible.length, 0);
  for (const patch of [
    { x: point.x + 1 },
    { y: 0 },
    { path: "/v1/estado" },
    { observed: "2025-02-29" },
    { topic: "constructor" },
  ]) {
    assert.throws(() => readPins({ more: false, items: [{ ...pin, ...patch }] }));
  }
  assert.throws(() => readPins({ more: false, items: [pin, pin] }));
  assert.throws(() => readPins({ more: false, items: Array(501).fill(pin) }));
});
