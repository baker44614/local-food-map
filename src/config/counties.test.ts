import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DATA_SOURCE_IDS } from "../types/food-source";
import { SOURCE_ADAPTERS } from "../sources/registry";
import {
  COUNTIES,
  STARK_COUNTY_ID,
  SUMMIT_COUNTY_ID,
  countyLabel,
  getActiveCounties,
  getCounty,
  pointInsideBounds,
} from "./counties";

describe("counties", () => {
  it("launches with Stark and Summit County only", () => {
    const active = getActiveCounties();
    assert.deepEqual(
      active.map((county) => county.id),
      [STARK_COUNTY_ID, SUMMIT_COUNTY_ID],
    );
    assert.equal(countyLabel(active[0]!), "Stark County, Ohio");
    assert.equal(countyLabel(active[1]!), "Summit County, Ohio");
    assert.equal(getCounty(STARK_COUNTY_ID)?.fips, "39151");
    assert.equal(getCounty(SUMMIT_COUNTY_ID)?.fips, "39153");
  });

  it("keeps each internal point inside that county's bounding box", () => {
    for (const county of COUNTIES) {
      assert.equal(county.id, county.fips);
      assert.equal(pointInsideBounds(county.center, county.bounds), true);
    }
  });

  it("gives every active county source an adapter that lists that county", () => {
    const adapterIds = SOURCE_ADAPTERS.map((adapter) => adapter.id);
    assert.deepEqual(adapterIds, [...DATA_SOURCE_IDS]);

    for (const county of getActiveCounties()) {
      for (const sourceId of county.sourceIds) {
        const adapter = SOURCE_ADAPTERS.find((candidate) => candidate.id === sourceId);
        assert.ok(adapter, `missing adapter ${sourceId}`);
        assert.equal(adapter.countyIds.includes(county.id), true);
      }
    }

    for (const adapter of SOURCE_ADAPTERS) {
      for (const countyId of adapter.countyIds) {
        const county = getCounty(countyId);
        assert.ok(county, `${adapter.id} names an unknown county ${countyId}`);
        assert.equal(county.sourceIds.includes(adapter.id), true);
      }
    }
  });

  it("keeps Stark-only organizations off Summit County", () => {
    const summit = getCounty(SUMMIT_COUNTY_ID);
    assert.ok(summit);
    assert.equal(summit.sourceIds.includes("starkfresh"), false);
    assert.equal(summit.sourceIds.includes("stark-hunger-task-force"), false);
    assert.equal(summit.sourceIds.includes("stark-county-health-mfso"), false);
    assert.equal(summit.sourceIds.includes("summit-county-public-health-mfso"), true);

    const stark = getCounty(STARK_COUNTY_ID);
    assert.ok(stark);
    assert.equal(stark.sourceIds.includes("summit-county-public-health-mfso"), false);
    assert.equal(stark.sourceIds.includes("starkfresh"), true);
  });
});
