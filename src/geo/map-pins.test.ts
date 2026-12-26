import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { foodSourcesFromSnapshotDocument } from "../store/snapshot-file";
import { foodSourceId, unknownRequirements, type FoodSource } from "../types/food-source";
import { mappedSourcesForCounty, nearbySourceIds, radiusMeters } from "./map-pins";

const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), "../../public/data/snapshots.json");

function sourceAt(recordId: string, latitude: number, countyId = STARK_COUNTY_ID): FoodSource {
  return {
    id: foodSourceId("feeding-america", recordId),
    name: `Fixture ${recordId}`,
    kind: "pantry",
    countyId,
    location: { latitude, longitude: -81.365667 },
    address: null,
    phone: null,
    schedule: [],
    requirements: unknownRequirements(),
    appointmentUrl: null,
    websiteUrl: null,
    sourceId: "feeding-america",
    sourceRecordId: recordId,
    lastSyncedAt: "2026-12-17T00:00:00.000Z",
  };
}

describe("mappedSourcesForCounty", () => {
  it("plots every stored Stark and Summit pantry from the snapshot", () => {
    const sources = foodSourcesFromSnapshotDocument(
      JSON.parse(readFileSync(snapshotPath, "utf8")),
    );
    assert.equal(mappedSourcesForCounty(STARK_COUNTY_ID, sources).length, 62);
    assert.equal(mappedSourcesForCounty(SUMMIT_COUNTY_ID, sources).length, 83);
    assert.equal(sources.length, 145);
  });

  it("keeps producer points off the launch map", () => {
    const pantry = sourceAt("pantry", 40.8);
    const producer: FoodSource = { ...pantry, id: "ohio-local-food-producers:1", kind: "local_producer" };
    assert.deepEqual(
      mappedSourcesForCounty(STARK_COUNTY_ID, [pantry, producer]).map((source) => source.id),
      [pantry.id],
    );
  });
});

describe("nearbySourceIds", () => {
  const origin = { latitude: 40.8, longitude: -81.365667 };

  it("returns an empty set until a location or reference point is set", () => {
    assert.equal(nearbySourceIds(null, [sourceAt("near", 40.81)], 5).size, 0);
  });

  it("highlights listings inside the radius and leaves farther listings available", () => {
    const near = sourceAt("near", 40.81);
    const far = sourceAt("far", 41.2);
    const ids = nearbySourceIds(origin, [near, far], 5);
    assert.equal(ids.has(near.id), true);
    assert.equal(ids.has(far.id), false);
  });
});

describe("radiusMeters", () => {
  it("converts the default 5 mile alert radius to meters", () => {
    assert.equal(radiusMeters(5), 5 * 1609.344);
  });
});
