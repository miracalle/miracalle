import assert from "node:assert/strict";
import test from "node:test";
import { areas, byId, topics } from "./places.ts";
import { districtMap, palette } from "./map.ts";
import { colorAt, points } from "./national.ts";
import { estimate, periods, latest, asymmetric, issue, periodName, released } from "./surveys.ts";
import { trendLink, readTrend, districtLink, nationalLink, readDistrict, readNational } from "./map-links.ts";

const hash = (path: string) => new URL(path, "https://miracalle.mx").hash;
test("all five quarterly releases use reviewed estimates, intervals and original publisher dates", () => {
  let n = 0,
    lowPrecision = 0,
    outliers = 0;
  for (const period of periods) {
    assert.ok(issue(period).title.includes(periodName(period)));
    assert.equal(issue(period).publisher, "INEGI");
    assert.ok(issue(period).published > period + "-31");
    assert.ok(!released(period).includes("undefined"));
    for (const i of topics.keys()) {
      const summary = estimate(undefined, i, period);
      assert.ok(
        0 <= summary.low && summary.low <= summary.value && summary.value <= summary.high && summary.high <= 100,
      );
      for (const a of areas) {
        const m = estimate(a, i, period);
        n++;
        assert.ok(0 <= m.low && m.low <= m.value && m.value <= m.high && m.high <= 100);
        assert.ok(["alta", "moderada", "baja"].includes(m.precision));
        if (m.precision === "baja") lowPrecision++;
        if (asymmetric(a, i, period)) {
          assert.deepEqual([m.value, m.low, m.high], [99.84, 99.57, 100]);
          outliers++;
        }
        if (period === latest) assert.deepEqual(a.metrics[i], m);
      }
    }
  }
  assert.deepEqual([n, lowPrecision, outliers], [4550, 6, 1]);
  assert.deepEqual(
    periods.map((p) => estimate(undefined, 1, p).value),
    [84.86, 86.38, 82.73, 83.35, 83.1],
  );
  assert.deepEqual(
    periods.map((p) => estimate(byId.get("toluca"), 1, p).value),
    [95.15, 90.43, 90.32, 87.3, 96.34],
  );
});

test("quarter changes preserve scale, linked selections and precision flags", () => {
  for (const topic of topics.keys()) {
    const scale = districtMap(topic, false).stops;
    for (const period of periods) {
      const { entries, stops } = districtMap(topic, false, period);
      assert.deepEqual(stops, scale);
      for (const row of entries) {
        assert.equal(row.value, estimate(row.area, topic, period).value);
        assert.equal(estimate(row.area, topic, period).precision === "baja", false);
        const state = { code: row.code, archive: false, topic };
        const parsed = readDistrict(hash(districtLink({ ...state, period })));
        assert.deepEqual({ ...parsed, period: parsed?.period ?? latest }, { ...state, period });
      }
      for (const p of points) {
        assert.equal(palette.includes(colorAt(p, topic, period)), estimate(p.area, topic, period).precision !== "baja");
        const state = { id: p.id, zoom: 1, topic };
        const parsed = readNational(hash(nationalLink({ ...state, period })));
        assert.deepEqual({ ...parsed, period: parsed?.period ?? latest }, { ...state, period });
        assert.deepEqual(readTrend(hash(trendLink({ id: p.id, topic }))), { id: p.id, topic });
      }
    }
  }
  assert.equal(readDistrict("#locatel/09007/bacheo/2025-09"), undefined);
  assert.equal(readNational("#ensu/toluca/baches/2/2025-08"), undefined);
  assert.equal(readTrend("#total/test"), undefined);
  assert.equal(readTrend("#total/baches/"), undefined);
  assert.equal(readTrend("#monte/baches"), undefined);
  assert.deepEqual(readTrend("#total/baches"), { id: "total", topic: 1 });
});
