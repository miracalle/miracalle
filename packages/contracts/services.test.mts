import assert from "node:assert/strict";
import { test } from "node:test";
import { regions } from "./urban.ts";
import {
  gapReason,
  inventoryKnown,
  municipalSummary,
  serviceCuts,
  serviceLink,
  serviceTone,
  serviceTopics,
  serviceValue,
  serviceView,
} from "./services.ts";
import { serviceGroups, serviceTowns, serviceCountry, serviceStates, serviceRows } from "./service-data.ts";
import { serviceDirectory, serviceMatches, servicePlaces } from "./service-directory.ts";
import { serviceMap } from "./service-maps.ts";

const byCode = new Map(serviceTowns.map((row) => [row.code, row]));
test("2024 inventories and requests use the 2024 geography and names", () => {
  assert.equal(byCode.size, 2478);
  assert.equal(serviceDirectory.length, byCode.size);
  for (const { code, name } of serviceDirectory) assert.equal(byCode.get(code)?.name, name, code);
  assert.equal(servicePlaces("").length, 32);
  assert.equal(servicePlaces("", "20").filter((r) => r.id.length === 5).length, 570);
  assert.equal(servicePlaces("cdmx")[0].id, "09");
  assert.equal(servicePlaces("Edomex")[0].id, "15");
  assert.equal(servicePlaces("23008", "09")[0].id, "23008");
  assert.equal(serviceMatches("Villa de Pozos")[0].id, "24059");
  assert.equal(serviceMatches("Playa del Carmen")[0].id, "23008");
  assert.match(serviceMatches("02007")[0].title, /San Felipe/);
  assert.deepEqual(
    serviceMatches("san juan mixtepec").map((r) => r.id),
    ["20208", "20209"],
  );
  for (const region of [undefined, ...regions]) {
    const sheet = serviceMap(region),
      rows = serviceRows(region);
    assert.deepEqual(sheet.parts.map((p) => p.code).sort(), rows.map((r) => r.code).sort());
    for (const part of sheet.parts) {
      assert.match(part.path, /^M[MlZ0-9 -]+Z$/);
      assert.ok(part.box[2] > 0 && part.box[3] > 0);
    }
    serviceTopics.forEach((_, topic) => {
      const chosen = { code: rows.at(-1)!.code, topic };
      const path = serviceLink(region, chosen);
      assert.deepEqual(serviceView(new URL(path, "https://miracalle.mx").hash, rows), chosen);
      const cuts = serviceCuts(topic, !!region);
      assert.equal(cuts.length, 5);
      assert.notEqual(serviceTone(null, cuts), serviceTone(0, cuts));
    });
  }
  for (const invalid of ["#fugas/09007/extra", "#fugas/99999", "#fugas/", "#__proto__", "#pipas/09007"]) {
    assert.equal(serviceView(invalid, serviceRows()), undefined);
  }
});

test("weighted lamp shares include only matched inventories, three receipt totals reproduce figure 15", () => {
  assert.deepEqual(serviceCountry.coverage, [2209, 1789, 1499, 931]);
  assert.deepEqual(serviceCountry.values.slice(1), [1559337, 865865, 1761425]);
  assert.equal(serviceCountry.inventory, 9576339);
  assert.equal(serviceCountry.out, 685250);
  assert.equal(serviceValue(serviceCountry.values[0], 0), "7.16 %");
  for (const state of serviceStates) {
    const rows = serviceGroups[state.code];
    assert.equal(state.units, rows.length);
    for (const item of rows) {
      for (const group of [item.lights, ...item.requests]) {
        const [total, ...statuses] = group.counts;
        assert.ok(statuses.every((n) => n === null || (Number.isSafeInteger(n) && n >= 0)));
        if (total !== null)
          assert.equal(
            statuses.reduce<number>((n, v) => n + (v ?? 0), 0),
            total,
          );
      }
      const local = municipalSummary(item);
      if (inventoryKnown(item.lights)) {
        assert.equal(local.values[0], (item.lights.counts[2]! * 100) / item.lights.counts[0]!);
      } else assert.equal(local.values[0], null);
    }
  }
  assert.equal(
    serviceStates.reduce((n, s) => n + s.inventory, 0),
    serviceCountry.inventory,
  );
  for (let i = 0; i < 4; i++) {
    assert.equal(
      serviceStates.reduce((n, s) => n + s.coverage[i], 0),
      serviceCountry.coverage[i],
    );
    if (i)
      assert.equal(
        serviceStates.reduce((n, s) => n + (s.values[i] ?? 0), 0),
        serviceCountry.values[i],
      );
  }
});

test("a missing figure, an incomplete inventory, no service and a reported zero stay distinct", () => {
  const tlax = byCode.get("29026")!;
  assert.equal(tlax.lights.counts[0], 150800);
  assert.equal(municipalSummary(tlax).values[0], null);
  assert.match(gapReason(tlax, 0), /inventario/);
  assert.equal(municipalSummary(byCode.get("07125")!).values[0], 0);
  assert.equal(municipalSummary(byCode.get("14107")!).values[0], null);
  assert.match(gapReason(byCode.get("14039")!, 2), /no ofreció/);
  const izta = municipalSummary(byCode.get("09007")!);
  assert.deepEqual(izta.values, [(1500 * 100) / 188379, null, null, null]);
  assert.equal(serviceValue(izta.values[0], 0), "0.8 %");
  const toluca = municipalSummary(byCode.get("15106")!);
  assert.deepEqual(toluca.values.slice(1), [5504, 6368, 25297]);
  assert.equal(serviceValue(serviceStates.find((s) => s.code === "02")!.values[3], 3), "Sin datos");
  for (let i = 0; i < 3; i++) {
    const knownZero = serviceTowns.find((row) => row.requests[i].counts[0] === 0)!;
    assert.equal(municipalSummary(knownZero).values[i + 1], 0);
    assert.equal(serviceValue(0, i + 1), "0");
  }
});
