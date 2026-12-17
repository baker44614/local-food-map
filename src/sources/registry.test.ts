import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getActiveCounties } from "../config/counties";
import { AdapterNotImplementedError } from "./adapter";
import { getAdapter, SOURCE_ADAPTERS } from "./registry";

describe("source adapters", () => {
  it("registers each approved source once", () => {
    const ids = SOURCE_ADAPTERS.map((adapter) => adapter.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(getAdapter("feeding-america")?.name.includes("Feeding America"), true);
    assert.equal(getAdapter("ohio-local-food-producers")?.kinds.includes("local_producer"), true);
  });

  it("returns no records until a real feed is wired", async () => {
    const county = getActiveCounties()[0];
    assert.ok(county);
    for (const adapter of SOURCE_ADAPTERS) {
      await assert.rejects(
        () => adapter.fetch({ county, syncedAt: "2026-12-17T00:00:00.000Z", env: {} }),
        (error: unknown) => error instanceof AdapterNotImplementedError && error.sourceId === adapter.id,
      );
    }
  });
});
