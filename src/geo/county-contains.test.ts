import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { countyContains } from "./county-contains";

describe("countyContains", () => {
  it("keeps known Stark and Summit places inside the matching county outline", () => {
    assert.equal(countyContains(STARK_COUNTY_ID, { latitude: 40.798, longitude: -81.378 }), true);
    assert.equal(countyContains(STARK_COUNTY_ID, { latitude: 40.975, longitude: -81.408 }), true);
    assert.equal(countyContains(SUMMIT_COUNTY_ID, { latitude: 41.081, longitude: -81.519 }), true);
    assert.equal(countyContains(SUMMIT_COUNTY_ID, { latitude: 40.943, longitude: -81.484 }), true);
    assert.equal(countyContains(STARK_COUNTY_ID, { latitude: 40.943, longitude: -81.484 }), false);
    assert.equal(countyContains(SUMMIT_COUNTY_ID, { latitude: 40.975, longitude: -81.408 }), false);
  });

  it("rejects a point east of Stark County", () => {
    assert.equal(countyContains(STARK_COUNTY_ID, { latitude: 40.8, longitude: -81.0 }), false);
    assert.equal(countyContains(SUMMIT_COUNTY_ID, { latitude: 40.8, longitude: -81.0 }), false);
  });
});
