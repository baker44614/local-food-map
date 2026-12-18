import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { getCounty } from "../config/counties";
import { countyContains } from "../geo/county-contains";
import { getAdapter } from "../sources/registry";
import { validateFoodSourceBatch } from "../sync/validate";
import type { DataSourceId } from "../types/food-source";
import { foodSourcesFromSnapshotDocument, type SnapshotDocument } from "./snapshot-file";

const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), "../../public/data/snapshots.json");

describe("stored snapshot", () => {
  it("validates every synced record and keeps coordinates inside the county outline", () => {
    const document = JSON.parse(readFileSync(snapshotPath, "utf8")) as SnapshotDocument;
    const sources = foodSourcesFromSnapshotDocument(document);
    assert.ok(sources.length > 0, "npm run sync should have stored pantry records");

    const feeding = document.snapshots.filter((snapshot) => snapshot.sourceId === "feeding-america");
    assert.deepEqual(
      feeding.map((snapshot) => snapshot.countyId).sort(),
      ["39151", "39153"],
    );
    for (const snapshot of feeding) {
      assert.ok(snapshot.records.length > 0);
    }

    const starkFresh = document.snapshots.find(
      (snapshot) => snapshot.sourceId === "starkfresh" && snapshot.countyId === "39151",
    );
    assert.ok(starkFresh);
    assert.equal(starkFresh.records.length, 0);
    assert.equal(
      document.snapshots.some((snapshot) => snapshot.sourceId === "street-food-finder"),
      false,
    );

    for (const snapshot of document.snapshots) {
      const county = getCounty(snapshot.countyId);
      const adapter = getAdapter(snapshot.sourceId as DataSourceId);
      assert.ok(county);
      assert.ok(adapter);
      const batch = validateFoodSourceBatch(county, adapter, snapshot.records, snapshot.syncedAt);
      assert.deepEqual(batch.errors, []);
      assert.equal(batch.accepted.length, snapshot.records.length);
      for (const record of snapshot.records) {
        assert.equal(countyContains(snapshot.countyId, record.location), true);
        assert.equal(record.requirements.requiresChurchService === false, false);
        if (record.appointmentUrl) {
          assert.match(record.appointmentUrl, /^https:\/\/freshtrak\.com\/register\/event\/\d+\/$/);
        }
      }
    }
  });
});
