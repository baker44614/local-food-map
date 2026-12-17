import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { COUNTIES, STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { DATA_SOURCE_IDS, type DataSourceId } from "../types/food-source";
import { resolveFeedbackAuthority, resolveRecipientAddress } from "./authorities";

function authorityFor(sourceId: DataSourceId, countyId: string) {
  const authority = resolveFeedbackAuthority({ sourceId, countyId });
  assert.ok(authority, `${sourceId} in ${countyId}`);
  return authority;
}

describe("feedback authority routing", () => {
  it("routes every source on Stark and Summit counties", () => {
    const seen = new Set<DataSourceId>();
    for (const county of COUNTIES) {
      for (const sourceId of county.sourceIds) {
        const authority = authorityFor(sourceId, county.id);
        assert.equal(authority.emailEnvVar.startsWith("FEEDBACK_EMAIL_"), true);
        seen.add(sourceId);
      }
    }
    assert.deepEqual([...seen].sort(), [...DATA_SOURCE_IDS].sort());
  });

  it("sends Feeding America partners in both counties to the Akron-Canton Regional Foodbank", () => {
    for (const countyId of [STARK_COUNTY_ID, SUMMIT_COUNTY_ID]) {
      const authority = authorityFor("feeding-america", countyId);
      assert.equal(authority.name, "Akron-Canton Regional Foodbank");
      assert.equal(authority.emailEnvVar, "FEEDBACK_EMAIL_ACRFB");
    }
  });

  it("sends StarkFresh listings to StarkFresh and does not invent a Summit route", () => {
    const stark = authorityFor("starkfresh", STARK_COUNTY_ID);
    assert.equal(stark.name, "StarkFresh");
    assert.equal(stark.emailEnvVar, "FEEDBACK_EMAIL_STARKFRESH");
    assert.equal(
      resolveFeedbackAuthority({ sourceId: "starkfresh", countyId: SUMMIT_COUNTY_ID }),
      null,
    );
  });

  it("sends MFSO vendors to the county health department that licenses them", () => {
    const stark = authorityFor("stark-county-health-mfso", STARK_COUNTY_ID);
    assert.equal(stark.name, "Stark County Health Department");
    assert.equal(stark.emailEnvVar, "FEEDBACK_EMAIL_STARK_HEALTH");

    const summit = authorityFor("summit-county-public-health-mfso", SUMMIT_COUNTY_ID);
    assert.equal(summit.name, "Summit County Public Health");
    assert.equal(summit.emailEnvVar, "FEEDBACK_EMAIL_SUMMIT_HEALTH");

    assert.equal(
      resolveFeedbackAuthority({
        sourceId: "stark-county-health-mfso",
        countyId: SUMMIT_COUNTY_ID,
      }),
      null,
    );
    assert.equal(
      resolveFeedbackAuthority({
        sourceId: "summit-county-public-health-mfso",
        countyId: STARK_COUNTY_ID,
      }),
      null,
    );
  });

  it("sends 211 listings to 211 and other unspecialized sources to the county food bank fallback", () => {
    for (const countyId of [STARK_COUNTY_ID, SUMMIT_COUNTY_ID]) {
      for (const sourceId of ["ohio-211", "united-way-211"] as const) {
        const authority = authorityFor(sourceId, countyId);
        assert.equal(authority.name, "211");
        assert.equal(authority.emailEnvVar, "FEEDBACK_EMAIL_211");
      }
      for (const sourceId of ["usda-fns", "street-food-finder", "ohio-local-food-producers"] as const) {
        const authority = authorityFor(sourceId, countyId);
        assert.equal(authority.name, "County food bank");
        assert.equal(authority.emailEnvVar, "FEEDBACK_EMAIL_DEFAULT");
      }
    }

    const taskForce = authorityFor("stark-hunger-task-force", STARK_COUNTY_ID);
    assert.equal(taskForce.name, "Stark County Hunger Task Force");
    assert.equal(taskForce.emailEnvVar, "FEEDBACK_EMAIL_STARK_HUNGER_TASK_FORCE");
  });

  it("reads a mailbox only from that authority's environment variable", () => {
    const foodbank = authorityFor("feeding-america", STARK_COUNTY_ID);
    assert.equal(resolveRecipientAddress(foodbank, {}), null);
    assert.equal(
      resolveRecipientAddress(foodbank, { FEEDBACK_EMAIL_DEFAULT: "fallback@example.com" }),
      null,
    );
    assert.equal(
      resolveRecipientAddress(foodbank, { FEEDBACK_EMAIL_ACRFB: "not a mailbox" }),
      null,
    );
    assert.equal(
      resolveRecipientAddress(foodbank, { FEEDBACK_EMAIL_ACRFB: "desk@example.com" }),
      "desk@example.com",
    );

    const fallback = authorityFor("usda-fns", SUMMIT_COUNTY_ID);
    assert.equal(
      resolveRecipientAddress(fallback, { FEEDBACK_EMAIL_ACRFB: "desk@example.com" }),
      null,
    );
    assert.equal(
      resolveRecipientAddress(fallback, { FEEDBACK_EMAIL_DEFAULT: "county@example.com" }),
      "county@example.com",
    );
  });

  it("does not hardcode a recipient address in the routing table", () => {
    const source = readFileSync(new URL("./authorities.ts", import.meta.url), "utf8");
    assert.equal(source.includes("@"), false);
  });
});
