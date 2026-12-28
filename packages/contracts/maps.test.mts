import assert from "node:assert/strict";
import test from "node:test";
import { areas, labels } from "./places.ts";
import { archiveTopics, boroughs, districtMap, mapAbbr, palette } from "./map.ts";
import { country, colorAt, points, scales, viewport } from "./national.ts";
import { districtLink, nationalLink, chalcoLink, readDistrict, readNational, readCell } from "./map-links.ts";
import history from "./history.json" with { type: "json" };
import chalco from "./chalco.json" with { type: "json" };
import refs from "./references.json" with { type: "json" };
import { reportText, type Report } from "./reports.ts";

function hash(path: string) {
  return new URL(path, "https://miracalle.mx").hash;
}

test("each borough matches a single boundary and counts reconcile to the archive", () => {
  assert.equal(boroughs.length, 16);
  assert.equal(new Set(boroughs.map((row) => mapAbbr(row.area))).size, 16);
  for (const archive of [false, true]) {
    const options = archive ? archiveTopics : labels;
    for (const [topic, key] of options.entries()) {
      const { entries, stops } = districtMap(topic, archive);
      assert.equal(stops.length, palette.length);
      assert.ok(stops.every((n, i) => !i || n > stops[i - 1]));
      for (const row of entries) {
        assert.equal(row.code, row.area.district);
        assert.ok(row.path.length > 30 && !!palette[row.level]);
        if (!archive) assert.equal(row.value, row.area.metrics[topic].value);
        const state = { code: row.code, archive, topic };
        assert.deepEqual(readDistrict(hash(districtLink(state))), state);
      }
      if (archive) {
        const months = history.months.filter((m) => m.topic === key);
        assert.equal(
          entries.reduce((sum, row) => sum + row.value, 0),
          months.reduce((n, m) => n + m.count - m.missing, 0),
        );
      }
    }
  }
});

test("the national map covers all sampled urban areas and every point separates at max zoom", () => {
  assert.equal(country.vectors.length, 32);
  const overview = viewport(0, points[0].point).groups.flatMap((g) => g.places);
  assert.equal(overview.length, areas.length);
  assert.deepEqual(new Set(overview.map((p) => p.id)), new Set(areas.map((a) => a.id)));
  for (const point of points) {
    assert.ok(
      viewport(scales.length - 1, point.point).groups.some((g) => g.places.length === 1 && g.places[0] === point),
    );
    for (const [topic, metric] of point.area.metrics.entries()) {
      assert.equal(palette.includes(colorAt(point, topic)), metric.precision !== "baja");
      for (const zoom of scales.keys()) {
        const state = { id: point.id, topic, zoom };
        assert.deepEqual(readNational(hash(nationalLink(state))), state);
      }
    }
  }
});

test("public cell links identify an aggregate, never a lamp or individual", () => {
  const { cells, lights } = chalco;
  assert.equal(cells.length, 40);
  assert.equal(
    cells.reduce((sum, c) => sum + c.count, 0),
    1001,
  );
  assert.equal(lights.total - lights.missing - lights.outside - 1001, 144);
  for (const [i, cell] of cells.entries()) {
    assert.ok(cell.count >= 10);
    assert.equal(readCell(hash(chalcoLink(cell)), cells), i);
    assert.deepEqual(Object.keys(cell).sort(), ["count", "lat", "lon", "near", "x", "y"]);
  }
  assert.equal(readCell("#celda/19.261/-98.84", cells), undefined);
});

test("invalid, foreign or partial map selections cannot select nonexistent data", () => {
  for (const value of [
    "#ensu/09007/undefined",
    "#locatel/09001/bacheo",
    "#ensu/09007/baches/more",
    "#ensu//baches",
    "#ensu/09007/fuga_agua",
    "#principal",
  ]) {
    assert.equal(readDistrict(value), undefined);
  }
  for (const value of [
    "#ensu/toluca/baches/4",
    "#ensu/nonexistent/baches/0",
    "#ensu/toluca/baches/0/extra",
    "#locatel/toluca/baches/0",
    "#ensu/toluca/agua-potable/NaN",
  ]) {
    assert.equal(readNational(value), undefined);
  }
});

test("original publishers and dates stay distinct from catalog dates and access times", () => {
  for (const ref of Object.values(refs)) {
    assert.ok(ref.publisher && ref.title);
    assert.equal(new URL(ref.url).protocol, "https:");
    for (const [key, value] of Object.entries(ref)) {
      if (["created", "published", "updated"].includes(key))
        assert.equal(new Date(String(value)).toISOString().slice(0, 10), value);
    }
  }
  assert.equal(refs.archive.created, "2022-10-05");
  assert.ok(!("published" in refs.archive));
  assert.equal(refs.chalcoLights.updated, "2026-06-02");
  assert.equal(refs.survey.published, "2026-10-23");
});

test("sharing a private draft only includes the approved fields of a valid report", () => {
  const local: Report & { id: string } = {
    area: "toluca",
    topic: "bache",
    observed: "2025-07-09",
    street: " Calle de prueba ",
    summary: "Ejemplo local de pavimento irregular.",
    id: "private-key",
    photo: "sensitive-data",
  };
  assert.equal(
    reportText(local),
    "Bache en Toluca, Estado de México\nCalle de prueba\nObservación del 2025-07-09\nEjemplo local de pavimento irregular.",
  );
  assert.equal(reportText({ ...local, street: "" }), undefined);
  assert.equal(reportText({ ...local, summary: "Información en https://example.org" }), undefined);
});
