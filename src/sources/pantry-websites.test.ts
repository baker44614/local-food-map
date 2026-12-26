import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { foodSourcesFromSnapshotDocument } from "../store/snapshot-file";
import { VERIFIED_PANTRY_WEBSITES, websiteFromPublishedNotes, withPantryWebsite } from "./pantry-websites";

const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), "../../public/data/snapshots.json");

describe("pantry websites", () => {
  it("reads a website the finder printed in its notes", () => {
    assert.equal(
      websiteFromPublishedNotes(["Regular Hours | Website: www.louisvillecommunitycupboard.org"]),
      "https://www.louisvillecommunitycupboard.org/",
    );
    assert.equal(websiteFromPublishedNotes(["Call or visit dlmakron.org to register"]), "https://dlmakron.org/");
  });

  it("uses the verified Akron Remedy Church site and not a same-name church elsewhere", () => {
    assert.equal(VERIFIED_PANTRY_WEBSITES["feeding-america:8105"], "https://www.theremedynation.org/");
    assert.equal(
      Object.values(VERIFIED_PANTRY_WEBSITES).some((url) => url.includes("remedychurch.org")),
      false,
    );
  });

  it("fills websiteUrl on stored snapshot rows from the verified map", () => {
    const sources = foodSourcesFromSnapshotDocument(JSON.parse(readFileSync(snapshotPath, "utf8")));
    const remedy = sources.find((source) => source.id === "feeding-america:8105");
    assert.ok(remedy);
    assert.equal(remedy.websiteUrl, "https://www.theremedynation.org/");
    const withSites = sources.filter((source) => source.websiteUrl);
    assert.ok(withSites.length >= 40);
    assert.ok(withSites.every((source) => source.websiteUrl?.startsWith("https://")));
  });

  it("leaves websiteUrl null when no official site was verified", () => {
    const sources = foodSourcesFromSnapshotDocument(JSON.parse(readFileSync(snapshotPath, "utf8")));
    const unknown = sources.find((source) => source.websiteUrl === null);
    assert.ok(unknown);
    assert.equal(withPantryWebsite(unknown).websiteUrl, null);
  });
});
