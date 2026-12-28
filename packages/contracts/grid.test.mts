import { test } from "node:test";
import assert from "node:assert/strict";
import { grid, gridLink, readGrid, visibleGrid, gridTopics, cellKey } from "./grid.ts";
import history from "./history.json" with { type: "json" };

test("CDMX service grid reconciles each request exactly once per topic", () => {
  assert.equal(grid.cells.length, 814);
  assert.equal(new Set(grid.cells.map(cellKey)).size, 814);
  assert.equal(
    Object.values(grid.summary).reduce((n, v) => n + v.shown, 0),
    327663,
  );
  for (const topic of gridTopics) {
    const { rows, summary, total } = visibleGrid({ district: "todas", topic });
    const source = history.months.filter((m) => m.topic === topic);
    assert.equal(
      summary.total,
      source.reduce((n, m) => n + m.count, 0),
    );
    assert.equal(
      summary.unassigned,
      source.reduce((n, m) => n + m.missing, 0),
    );
    assert.equal(total, summary.shown);
    assert.equal(summary.total, total + summary.unassigned + summary.invalid + summary.mismatch + summary.sparse);
    for (const row of rows) {
      assert.ok(row.value >= 10);
      assert.ok(grid.frames[row.code]);
    }
  }
  for (const row of grid.cells) {
    assert.deepEqual(Object.keys(row).sort(), ["code", "counts", "lat", "lon", "name", "x", "y"]);
    assert.equal(Number(row.lat.toFixed(2)), row.lat);
    assert.equal(Number(row.lon.toFixed(2)), row.lon);
    assert.ok(Object.values(row.counts).every((n) => n !== undefined && n >= 10));
  }
});

test("only real cells can be shared in the selected district and topic", () => {
  for (const district of ["todas", ...Object.keys(grid.frames)]) {
    for (const topic of gridTopics) {
      const { selected } = visibleGrid({ district, topic });
      const state = selected ? { district, topic, cell: selected.id } : { district, topic };
      assert.deepEqual(readGrid(new URL(gridLink(state), "https://miracalle.mx").hash), state);
    }
  }
  assert.equal(visibleGrid(readGrid("#bacheo/09007/19.37/-99.11")!).selected?.value, 55);
  assert.equal(visibleGrid(readGrid("#fuga_agua/09009")!).selected, undefined);
  for (const hash of [
    "#bacheo/09007/19.371/-99.11",
    "#fuga_agua/09009/19.37/-99.11",
    "#alumbrado/__proto__",
    "#constructor/09007",
    "#bacheo/09000",
    "#bacheo/todas/19.37/-99.11",
  ]) {
    assert.equal(readGrid(hash), undefined);
  }
});
