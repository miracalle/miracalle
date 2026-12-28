import { test } from "node:test";
import assert from "node:assert/strict";
import { areas, byId, findAreas, orderedMetrics, topics } from "./places.ts";
import { neighborhoods, findNeighborhoods, compareHistory } from "./neighborhood.ts";
import history from "./history.json" with { type: "json" };

test("labels and survey intervals match the released snapshot", () => {
  assert.equal(areas.length, 91);
  assert.equal(new Set(areas.map((a) => a.path)).size, 91);
  assert.equal(findAreas("CDMX").length, 16);
  assert.equal(findAreas("merida")[0].name, "Mérida");
  assert.equal(findAreas("Toluca de Lerdo")[0].id, "toluca");
  assert.equal(topics[1], "Baches en calles y avenidas");
  assert.deepEqual(byId.get("toluca")!.metrics[1], { value: 96.34, low: 93.66, high: 99.01, precision: "alta" });
  for (const a of areas) {
    assert.equal(a.metrics.length, 10);
    assert.notEqual(orderedMetrics(a)[0].precision, "baja");
    for (const m of a.metrics) assert.ok(m.low <= m.value && m.high >= m.value);
  }
});
test("archive coverage excludes suppressed comparisons without double counting", () => {
  assert.equal(
    history.months.reduce((sum, m) => sum + m.count, 0),
    675613,
  );
  assert.equal(
    history.months.filter((m) => m.topic === "bacheo").reduce((sum, m) => sum + m.count, 0),
    67385,
  );
  assert.equal(neighborhoods.length, 1202);
  assert.equal(findNeighborhoods("Roma Norte").length, 3);
  const rows = compareHistory(neighborhoods[0], neighborhoods[1], "2019");
  assert.equal(rows[0].a, undefined);
  assert.equal(rows.length, 8);
});
