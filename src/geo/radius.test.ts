import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STARK_COUNTY_ID } from "../config/counties";
import { foodSourceId, unknownRequirements, type FoodSource } from "../types/food-source";
import { sourcesWithinRadius } from "./radius";

function sourceAt(recordId: string, latitude: number): FoodSource {
  return {
    id: foodSourceId("ohio-211", recordId),
    name: `Fixture ${recordId}`,
    kind: "pantry",
    countyId: STARK_COUNTY_ID,
    location: { latitude, longitude: -81.365667 },
    address: null,
    phone: null,
    schedule: [],
    requirements: unknownRequirements(),
    appointmentUrl: null,
    websiteUrl: null,
    sourceId: "ohio-211",
    sourceRecordId: recordId,
    lastSyncedAt: "2026-12-17T00:00:00.000Z",
  };
}

describe("sourcesWithinRadius", () => {
  const origin = { latitude: 40.8, longitude: -81.365667 };

  it("returns sites inside the selected radius, nearest first", () => {
    const near = sourceAt("near", 40.81);
    const mid = sourceAt("mid", 40.85);
    const far = sourceAt("far", 41.2);
    const hits = sourcesWithinRadius(origin, [far, mid, near], 5);
    assert.deepEqual(
      hits.map((hit) => hit.source.sourceRecordId),
      ["near", "mid"],
    );
    assert.ok(hits[0]!.distanceMiles <= hits[1]!.distanceMiles);
  });

  it("keeps a 1 mile radius tighter than a site about 1.4 miles away", () => {
    const inside = sourceAt("inside", origin.latitude + 0.01);
    const outside = sourceAt("outside", origin.latitude + 0.02);
    const hits = sourcesWithinRadius(origin, [outside, inside], 1);
    assert.deepEqual(
      hits.map((hit) => hit.source.sourceRecordId),
      ["inside"],
    );
  });

  it("rejects a radius the control cannot select", () => {
    assert.throws(() => sourcesWithinRadius(origin, [], 0), RangeError);
    assert.throws(() => sourcesWithinRadius(origin, [], 21), RangeError);
  });
});
