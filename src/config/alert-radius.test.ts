import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ALERT_RADIUS_DEFAULT_MILES,
  ALERT_RADIUS_MAX_MILES,
  ALERT_RADIUS_MIN_MILES,
  assertValidAlertRadiusMiles,
  formatAlertRadius,
  isValidAlertRadiusMiles,
} from "./alert-radius";

describe("alert radius", () => {
  it("defaults to 5 miles inside the 1–20 range", () => {
    assert.equal(ALERT_RADIUS_MIN_MILES, 1);
    assert.equal(ALERT_RADIUS_MAX_MILES, 20);
    assert.equal(ALERT_RADIUS_DEFAULT_MILES, 5);
    assert.equal(isValidAlertRadiusMiles(ALERT_RADIUS_DEFAULT_MILES), true);
  });

  it("accepts every integer mile from 1 through 20", () => {
    for (let miles = ALERT_RADIUS_MIN_MILES; miles <= ALERT_RADIUS_MAX_MILES; miles += 1) {
      assert.equal(isValidAlertRadiusMiles(miles), true);
    }
  });

  it("uses the singular only for one mile", () => {
    assert.equal(formatAlertRadius(1), "1 mile");
    assert.equal(formatAlertRadius(5), "5 miles");
    assert.equal(formatAlertRadius(20), "20 miles");
  });

  it("rejects values outside the control", () => {
    for (const miles of [0, 21, -1, 1.5, 5.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.equal(isValidAlertRadiusMiles(miles), false);
      assert.throws(() => assertValidAlertRadiusMiles(miles), RangeError);
    }
  });
});
