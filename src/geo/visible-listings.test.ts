import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALL_COUNTIES_ID, STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { foodSourceId, unknownRequirements, type FoodSource } from "../types/food-source";
import { sortListingsForScan, visibleMappedSources } from "./visible-listings";

function pantry(
  recordId: string,
  countyId: string,
  latitude: number,
  longitude: number,
): FoodSource {
  return {
    id: foodSourceId("feeding-america", recordId),
    name: `Fixture ${recordId}`,
    kind: "pantry",
    countyId,
    location: { latitude, longitude },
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

describe("visibleMappedSources", () => {
  const origin = { latitude: 40.95, longitude: -81.45 };
  const starkNear = pantry("stark-near", STARK_COUNTY_ID, 40.94, -81.45);
  const summitNear = pantry("summit-near", SUMMIT_COUNTY_ID, 40.96, -81.45);
  const summitFar = pantry("summit-far", SUMMIT_COUNTY_ID, 41.3, -81.5);

  it("shows every mapped pantry when All counties is selected", () => {
    const visible = visibleMappedSources({
      sources: [starkNear, summitNear, summitFar],
      countyId: ALL_COUNTIES_ID,
      origin: null,
      radiusMiles: 5,
    });
    assert.equal(visible.length, 3);
  });

  it("keeps a county browse limited until a radius origin is set", () => {
    const visible = visibleMappedSources({
      sources: [starkNear, summitNear, summitFar],
      countyId: STARK_COUNTY_ID,
      origin: null,
      radiusMiles: 5,
    });
    assert.deepEqual(
      visible.map((source) => source.sourceRecordId),
      ["stark-near"],
    );
  });

  it("includes a nearby pantry across the county line once a radius origin is set", () => {
    const visible = visibleMappedSources({
      sources: [starkNear, summitNear, summitFar],
      countyId: STARK_COUNTY_ID,
      origin,
      radiusMiles: 5,
    });
    assert.deepEqual(
      visible.map((source) => source.sourceRecordId).sort(),
      ["stark-near", "summit-near"],
    );
  });
});

describe("sortListingsForScan", () => {
  it("sorts by distance when a reference point is set", () => {
    const origin = { latitude: 40.8, longitude: -81.37 };
    const far = pantry("far", STARK_COUNTY_ID, 41.1, -81.37);
    const near = pantry("near", STARK_COUNTY_ID, 40.81, -81.37);
    assert.deepEqual(
      sortListingsForScan([far, near], origin).map((source) => source.sourceRecordId),
      ["near", "far"],
    );
  });
});
