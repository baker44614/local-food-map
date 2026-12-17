import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCounty, STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { distanceMiles } from "./distance";

describe("distanceMiles", () => {
  it("is zero for the same point", () => {
    const point = { latitude: 40.814131, longitude: -81.365667 };
    assert.equal(distanceMiles(point, point), 0);
  });

  it("measures about 69 miles per degree of latitude", () => {
    const miles = distanceMiles(
      { latitude: 41, longitude: -81.5 },
      { latitude: 42, longitude: -81.5 },
    );
    assert.ok(Math.abs(miles - 69.1) < 0.2, `expected ~69.1 miles, got ${miles}`);
  });

  it("places the Stark and Summit internal points farther apart than the maximum alert radius", () => {
    const stark = getCounty(STARK_COUNTY_ID);
    const summit = getCounty(SUMMIT_COUNTY_ID);
    assert.ok(stark && summit);
    const miles = distanceMiles(stark.center, summit.center);
    assert.ok(miles > 20, `expected the county centers more than 20 miles apart, got ${miles}`);
  });
});
