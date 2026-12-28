import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptFinding, findingFor, photoPrompt } from "./evidence.ts";
import { draftTopic, forReview, type Draft } from "./drafts.ts";
import { validateReport } from "./reports.ts";

test("photo suggestions use fixed Spanish copy, never arbitrary text from the image or model", () => {
  for (const value of [
    "unclear",
    "",
    "constructor",
    "__proto__",
    "a pothole",
    "pothole\nname@example.org",
    "pothole:12 cm",
    "<script>",
  ])
    assert.equal(findingFor(value), undefined);
  for (const key of photoPrompt.split("labels: ")[1].split(", unclear")[0].split(", ")) {
    const finding = findingFor(key.toUpperCase() + "\n")!;
    assert.ok(finding);
    assert.equal(
      validateReport({ ...finding, area: "toluca", observed: "2025-01-01", street: "Independencia y Morelos" }),
      undefined,
    );
  }
});

test("choosing the suggested category preserves an existing user description", () => {
  const pothole = findingFor("pothole")!;
  assert.equal(pothole.topic, "bache");
  assert.deepEqual(acceptFinding(pothole, "  "), pothole);
  const current = "Junto al paso peatonal, del lado del parque.";
  assert.deepEqual(acceptFinding(pothole, current), { topic: "bache", summary: current });
  assert.equal(findingFor("broken_sidewalk")?.topic, "banqueta");
  assert.equal(findingFor("open_drain")?.topic, "agua");
});

test("a saved Smart draft requires a confirmed category before review", () => {
  const d: Draft = {
    id: "23f07771-1133-409d-a211-f3cecae4c710",
    unclassified: true,
    area: "toluca",
    street: "Hidalgo e Independencia",
    topic: "bache",
    observed: "2025-01-01",
    summary: "Daño visible junto a la banqueta.",
  };
  assert.equal(draftTopic(d), "Por clasificar");
  assert.throws(() => forReview(d, [true, true, true]), /categoría/);
  const confirmed = { ...d, topic: "banqueta" as const, unclassified: undefined };
  assert.equal(draftTopic(confirmed), "Banqueta");
  assert.equal(forReview(confirmed, [true, true, true]).topic, "banqueta");
});
