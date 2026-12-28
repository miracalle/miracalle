import { test } from "node:test";
import assert from "node:assert/strict";
import {
  amenities,
  extents,
  covered,
  measure,
  urbanCountry,
  urbanPercent,
  urbanTones,
  cutoffs,
  localBreaks,
  urbanTone,
  parseUrban,
  regions,
  units,
  regionPath,
  searchTowns,
  urbanLink,
  type UrbanArea,
  type UrbanMap,
} from "./urban.ts";
import { censusPlaces, comparisonStart, municipalMatches } from "./municipal.ts";
import census from "./environment.json" with { type: "json" };
import municipalities from "./towns.json" with { type: "json" };
import index from "./town-index.json" with { type: "json" };
import shapes from "./urban-atlas.json" with { type: "json" };
import reference from "./mexico.json" with { type: "json" };

const towns: Record<string, UrbanArea[]> = municipalities;
const maps: Record<string, UrbanMap> = shapes;
const list = Object.values(towns).flat();

test("map and comparison pickers retain scope, locality names, leading zeroes and distinct places", () => {
  assert.equal(censusPlaces("").length, regions.length);
  assert.equal(censusPlaces("CDMX")[0].id, "09");
  assert.equal(censusPlaces("eDomeX")[0].id, "15");
  assert.equal(municipalMatches("", "20").length, 570);
  assert.deepEqual(censusPlaces("", "09").slice(0, 16), municipalMatches("", "09"));
  assert.deepEqual(censusPlaces("09007", "20"), [{ id: "09007", title: "Iztapalapa, Ciudad de México · 09007" }]);
  assert.deepEqual(municipalMatches("cancun"), [
    { id: "23005", title: "Cancún · Benito Juárez, Quintana Roo · 23005" },
  ]);
  assert.deepEqual(municipalMatches("san juan mixtepec"), [
    { id: "20208", title: "San Juan Mixtepec, Oaxaca · 20208" },
    { id: "20209", title: "San Juan Mixtepec, Oaxaca · 20209" },
  ]);
  assert.deepEqual(comparisonStart("09007"), ["09007", "14039"]);
  assert.deepEqual(comparisonStart("14039"), ["14039", "15106"]);
  for (const invalid of [undefined, "", "99999", "09", "constructor"])
    assert.deepEqual(comparisonStart(invalid), ["15106", "14039"]);
});

function check(parent: UrbanArea, rows: UrbanArea[]) {
  assert.equal(
    rows.reduce((n, row) => n + row.blocks, 0),
    parent.blocks,
  );
  assert.equal(
    rows.reduce((n, row) => n + row.places, 0),
    parent.places,
  );
  amenities.forEach((_, topic) => {
    const totals = census.codes.map((_, i) => rows.reduce((n, row) => n + row.counts[topic][i], 0));
    assert.deepEqual(totals, parent.counts[topic]);
    assert.equal(
      totals.reduce((n, x) => n + x, 0),
      parent.blocks,
    );
    for (const row of rows) {
      const { all, some, none, n, excluded, unknown } = measure(row, topic, 0);
      assert.equal(all + some + none + excluded + unknown, row.blocks);
      assert.ok(row.counts[topic].every((c) => Number.isSafeInteger(c) && c >= 0));
      assert.equal(measure(row, topic, 1).count, all + some);
      assert.equal(measure(row, topic, 2).count, some);
      assert.equal(measure(row, topic, 3).count, n - all - some);
      assert.equal(measure(row, topic, 1).value, n ? ((all + some) * 100) / n : null);
    }
  });
  const map = maps[parent.code];
  assert.deepEqual(map.parts.map((r) => r.code).sort(), rows.map((r) => r.code).sort());
  assert.ok(map.view[2] > 0 && map.view[3] > 0);
  for (const part of map.parts) {
    assert.match(part.path, /^M[MlZ0-9 -]+Z$/);
    assert.ok(part.box[2] > 0 && part.box[3] > 0);
  }
}

test("municipal, state and national 2020 block counts reconcile against the mapped codes", () => {
  assert.deepEqual(
    census.fields,
    amenities.map((a) => a.field),
  );
  assert.deepEqual(census.codes, ["1", "2", "3", "8", "9"]);
  assert.equal(regions.length, 32);
  assert.equal(new Set(regions.map(regionPath)).size, 32);
  assert.equal(urbanCountry.blocks, 1512867);
  assert.equal(urbanCountry.places, 4908);
  assert.deepEqual(index.map((m) => m.code).sort(), list.map((m) => m.code).sort());
  assert.equal(list.length, units);
  assert.equal(units, 2469);
  assert.equal(covered, 2468);
  assert.equal(list.filter((row) => row.blocks).length, covered);
  assert.equal(list.filter((row) => measure(row, 0, 0).value !== null).length, 2467);
  check(urbanCountry, regions);
  for (const region of regions) {
    amenities.forEach((_, i) =>
      extents.forEach((_, j) => {
        const bins = localBreaks(towns[region.code], i, j);
        assert.equal(bins.length, 5);
        assert.ok(bins.every((b, index) => b > (bins[index - 1] ?? 0) && b < 100));
      }),
    );
    assert.equal(towns[region.code].length, region.units);
    assert.equal(towns[region.code].filter((r) => r.blocks).length, region.covered);
    check(region, towns[region.code]);
  }
  assert.deepEqual(regions.find((r) => r.code === "09")!.counts[0], [30292, 15521, 4880, 187, 192]);
  assert.ok(reference.points.every((p) => list.some((m) => m.code === p.code.slice(0, 5))));
});

test("no record, missing classification and zero coverage are distinct", () => {
  const ocampo = measure(
    list.find((a) => a.code === "08051")!,
    0,
    0,
  );
  const honduras = measure(
    list.find((a) => a.code === "07125")!,
    0,
    0,
  );
  assert.equal(ocampo.value, null);
  assert.equal(ocampo.unknown, 0);
  assert.equal(honduras.value, null);
  assert.equal(honduras.unknown, 38);
  assert.equal(urbanPercent(honduras.value), "Sin datos");
  assert.equal(urbanPercent(0), "0 %");
  assert.equal(urbanPercent(0.003), "<0.01 %");
  assert.equal(urbanPercent(99.998), ">99.99 %");
  assert.equal(urbanPercent(measure(urbanCountry, 0, 0).value), "37.22 %");
  amenities.forEach((_, topic) =>
    extents.forEach((_, extent) => {
      const bins = cutoffs(topic, extent);
      assert.equal(bins.length + 1, urbanTones.length);
      assert.ok(bins.every((b, i) => b > (bins[i - 1] ?? 0) && b < 100));
      assert.notEqual(urbanTone(0, bins), urbanTone(null, bins));
      assert.deepEqual(
        [0, ...bins].map((b) => urbanTone(b, bins)),
        urbanTones,
      );
    }),
  );
});

test("municipal search preserves duplicate names, localities, codes and deep links", () => {
  assert.equal(searchTowns(index, "cancun")[0].code, "23005");
  assert.equal(searchTowns(index, "09007")[0].name, "Iztapalapa");
  assert.equal(searchTowns(index, "san juan mixtepec").filter((r) => r.name === "San Juan Mixtepec").length, 2);
  assert.deepEqual(searchTowns(index, "  "), []);
  for (const region of regions) {
    const rows = towns[region.code];
    const state = { code: rows[0].code, extent: 1, topic: 2 };
    const path = urbanLink(region, state);
    assert.equal(path.split("#")[0], regionPath(region));
    assert.deepEqual(parseUrban(new URL(path, "https://miracalle.mx").hash, rows), state);
    assert.equal(parseUrban("#banquetas/todas/99999", rows), undefined);
  }
  for (const hash of [
    "#banquetas/todas/",
    "#__proto__/todas",
    "#alumbrado/x",
    "#banquetas/todas/09/extra",
    "#banquetas/todas/09007",
  ]) {
    assert.equal(parseUrban(hash, regions), undefined);
  }
});
