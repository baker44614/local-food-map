import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getActiveCounties } from "../config/counties";
import { AdapterNotImplementedError } from "./adapter";
import { getAdapter, SOURCE_ADAPTERS } from "./registry";

const LIVE_SOURCE_IDS = new Set(["feeding-america", "starkfresh", "street-food-finder"]);

describe("source adapters", () => {
  it("registers each approved source once", () => {
    const ids = SOURCE_ADAPTERS.map((adapter) => adapter.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(getAdapter("feeding-america")?.name.includes("Feeding America"), true);
    assert.equal(getAdapter("ohio-local-food-producers")?.kinds.includes("local_producer"), true);
  });

  it("returns no records from adapters that are still stubs", async () => {
    const county = getActiveCounties()[0];
    assert.ok(county);
    const stubs = SOURCE_ADAPTERS.filter((adapter) => !LIVE_SOURCE_IDS.has(adapter.id));
    assert.equal(stubs.length, SOURCE_ADAPTERS.length - LIVE_SOURCE_IDS.size);
    for (const adapter of stubs) {
      await assert.rejects(
        () => adapter.fetch({ county, syncedAt: "2026-12-17T00:00:00.000Z", env: {} }),
        (error: unknown) => error instanceof AdapterNotImplementedError && error.sourceId === adapter.id,
      );
    }
  });

  it("registers the three live adapters", () => {
    assert.equal(getAdapter("feeding-america")?.homepageUrl, "https://www.akroncantonfoodbank.org/find-help");
    assert.deepEqual(getAdapter("starkfresh")?.countyIds, ["39151"]);
    assert.equal(getAdapter("street-food-finder")?.kinds.includes("mobile_vendor"), true);
  });
});
