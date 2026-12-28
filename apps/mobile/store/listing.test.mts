import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { areas, email } from "@miracalle/contracts/places.ts";
import { regions, urbanCountry } from "@miracalle/contracts/urban.ts";
import { serviceCountry } from "@miracalle/contracts/service-data.ts";
import { isChalco, recordCount, osmSource, streetSource, type Atlas } from "@miracalle/contracts/streets.ts";
import archive from "@miracalle/contracts/cartography/requests.json" with { type: "json" };
import refs from "@miracalle/contracts/references.json" with { type: "json" };
import listing from "./es-MX/listing.json" with { type: "json" };

const { appStore: apple, googlePlay: play } = listing;
test("Mexican Spanish storefront copy fits both providers", () => {
  assert.equal(listing.locale, "es-MX");
  assert.equal(apple.locale, "es-MX");
  assert.equal(play.locale, "es-419");
  assert.equal(play.graphicsAltText.phoneScreenshots.length, 8);
  for (const [s, limit] of [
    [apple.name, 30],
    [apple.subtitle, 30],
    [apple.promotionalText, 170],
    [apple.description, 4000],
    [play.title, 30],
    [play.shortDescription, 80],
    [play.fullDescription, 4000],
  ] as const) {
    assert.ok(s.trim().length && s.length <= limit && s.trim() === s);
  }
  assert.ok(Buffer.byteLength(apple.keywords) <= 100);
  const keys = apple.keywords.split(",");
  assert.equal(keys.length, new Set(keys).size);
  assert.ok(keys.every((k) => k.length > 2 && k.trim() === k));
});
test("Both storefronts disclose sources and the private nature of a draft", () => {
  for (const copy of [apple.description, play.fullDescription]) {
    const lines = new Set(copy.split("\n"));
    for (const ref of [
      refs.tables,
      refs.geo,
      refs.environment,
      refs.censusBounds,
      refs.government,
      refs.governmentResults,
      refs.municipalFrame,
      refs.archive,
      refs.chalcoLights,
    ]) {
      assert.ok(lines.has(ref.url), ref.url);
    }
    assert.ok(lines.has(osmSource) && lines.has(streetSource));
    assert.match(copy, /No representa a ninguna entidad de gobierno/);
    assert.match(copy, /borradores se guardan en el dispositivo/);
    assert.ok(copy.includes(areas.length + " áreas urbanas"));
    assert.ok(copy.includes(regions.length + " entidades"));
    assert.ok(copy.includes(urbanCountry.blocks.toLocaleString("es-MX") + " manzanas"));
    assert.ok(copy.includes(serviceCountry.units.toLocaleString("es-MX") + " municipios y alcaldías"));
    const requests = serviceCountry.values.slice(1).reduce<number>((sum, v) => sum + v!, 0);
    assert.ok(copy.includes(requests.toLocaleString("es-MX") + " solicitudes"));
    assert.match(copy, /Compara dos municipios o alcaldías/);
  }
  const zones = (archive as Atlas).zones;
  const total = (chalco: boolean) =>
    zones
      .filter((z) => isChalco(z) === chalco)
      .reduce((n, z) => n + recordCount(z, "all"), 0)
      .toLocaleString("es-MX");
  for (const copy of [apple.description, play.fullDescription, apple.promotionalText]) {
    assert.ok(copy.includes(total(false) + " solicitudes"));
    assert.ok(copy.includes(total(true) + " de"));
  }
  for (const copy of [apple.description, play.fullDescription]) {
    assert.match(copy, /no se publican en internet/i);
    assert.match(copy, /mapa de calor/i);
    assert.match(copy, /si ya diste permiso de ubicación/);
  }
  assert.equal(play.fullDescription.split("\n").at(-1), "https://miracalle.mx/terminos");
  assert.ok(apple.whatsNew.length <= 4000 && play.releaseNotes.length <= 500);
  assert.equal(new Set(play.graphicsAltText.phoneScreenshots).size, 8);
  assert.equal(listing.supportEmail, email);
  for (const url of [listing.marketingUrl, listing.privacyPolicyUrl, listing.supportUrl])
    assert.equal(new URL(url).origin, "https://miracalle.mx");
});
test("Play icon is an opaque 512 pixel RGB PNG", () => {
  const data = readFileSync(new URL("./es-MX/icon.png", import.meta.url));
  assert.equal(data.toString("ascii", 1, 4), "PNG");
  assert.equal(data.readUInt32BE(16), 512);
  assert.equal(data.readUInt32BE(20), 512);
  assert.equal(data[24], 8);
  assert.equal(data[25], 2);
  assert.ok(data.length < 1024 * 1024);
});
