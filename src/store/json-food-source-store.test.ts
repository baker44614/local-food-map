import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { foodSourceId, unknownRequirements, type FoodSource } from "../types/food-source";
import { JsonFoodSourceStore } from "./json-food-source-store";
import { foodSourcesFromSnapshotDocument } from "./snapshot-file";

function record(sourceRecordId: string, countyId: string): FoodSource {
  return {
    id: foodSourceId("feeding-america", sourceRecordId),
    name: `Pantry ${sourceRecordId}`,
    kind: "pantry",
    countyId,
    location: { latitude: 40.8, longitude: -81.37 },
    address: null,
    phone: null,
    schedule: [],
    requirements: unknownRequirements(),
    appointmentUrl: null,
    websiteUrl: null,
    sourceId: "feeding-america",
    sourceRecordId,
    lastSyncedAt: "2026-12-17T12:00:00.000Z",
  };
}

describe("JsonFoodSourceStore", () => {
  it("replaces one county-and-source snapshot and keeps the others", async () => {
    const directory = await mkdtemp(join(tmpdir(), "food-snapshots-"));
    const filePath = join(directory, "snapshots.json");
    const store = new JsonFoodSourceStore(filePath);
    await store.replaceSnapshot({
      countyId: STARK_COUNTY_ID,
      sourceId: "feeding-america",
      syncedAt: "2026-12-17T12:00:00.000Z",
      records: [record("b", STARK_COUNTY_ID), record("a", STARK_COUNTY_ID)],
    });
    await store.replaceSnapshot({
      countyId: SUMMIT_COUNTY_ID,
      sourceId: "feeding-america",
      syncedAt: "2026-12-17T13:00:00.000Z",
      records: [record("summit", SUMMIT_COUNTY_ID)],
    });
    await store.replaceSnapshot({
      countyId: STARK_COUNTY_ID,
      sourceId: "feeding-america",
      syncedAt: "2026-12-17T14:00:00.000Z",
      records: [record("c", STARK_COUNTY_ID)],
    });

    const document = await store.readDocument();
    assert.equal(document.snapshots.length, 2);
    const stark = document.snapshots.find((snapshot) => snapshot.countyId === STARK_COUNTY_ID);
    assert.equal(stark?.syncedAt, "2026-12-17T14:00:00.000Z");
    assert.deepEqual(stark?.records.map((row) => row.sourceRecordId), ["c"]);
    const summit = document.snapshots.find((snapshot) => snapshot.countyId === SUMMIT_COUNTY_ID);
    assert.equal(summit?.records.length, 1);

    const text = await readFile(filePath, "utf8");
    assert.equal(text.endsWith("\n"), true);
    assert.equal(foodSourcesFromSnapshotDocument(JSON.parse(text)).length, 2);
  });
});
