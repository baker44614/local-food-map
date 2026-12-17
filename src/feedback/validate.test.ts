import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STARK_COUNTY_ID } from "../config/counties";
import { ISSUE_DETAILS_MAX_LENGTH, REPORTER_CONTACT_MAX_LENGTH } from "./types";
import { validatePrivateIssueReport } from "./validate";

function validBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    foodSourceId: "feeding-america:site-1",
    foodSourceName: "North Pantry",
    countyId: STARK_COUNTY_ID,
    sourceId: "feeding-america",
    category: "wrong_hours_or_unexpected_closure",
    details: "Door was locked at the posted hour.",
    reporterContact: "neighbor@example.com",
    ...overrides,
  };
}

describe("validatePrivateIssueReport", () => {
  it("accepts a report and keeps optional text", () => {
    const result = validatePrivateIssueReport(validBody());
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.category, "wrong_hours_or_unexpected_closure");
    assert.equal(result.value.details, "Door was locked at the posted hour.");
    assert.equal(result.value.reporterContact, "neighbor@example.com");
    assert.equal("submittedAt" in result.value, false);
  });

  it("accepts every issue type and treats blank optional fields as omitted", () => {
    for (const category of [
      "wrong_hours_or_unexpected_closure",
      "unlisted_requirements",
      "unsafe_or_poor_food_quality",
      "accessibility_or_logistics",
      "other",
    ]) {
      const result = validatePrivateIssueReport(
        validBody({ category, details: "  ", reporterContact: "" }),
      );
      assert.equal(result.ok, true, category);
      if (!result.ok) continue;
      assert.equal(result.value.details, null);
      assert.equal(result.value.reporterContact, null);
    }
  });

  it("accepts a report that omits the optional fields", () => {
    const body = validBody();
    delete body.details;
    delete body.reporterContact;
    const result = validatePrivateIssueReport(body);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.details, null);
    assert.equal(result.value.reporterContact, null);
  });

  it("requires an issue type", () => {
    const missing = validatePrivateIssueReport(validBody({ category: "" }));
    assert.equal(missing.ok, false);
    if (missing.ok) return;
    assert.equal(missing.fields.category, "Choose an issue type.");

    const unknown = validatePrivateIssueReport(validBody({ category: "rude_staff" }));
    assert.equal(unknown.ok, false);
    if (unknown.ok) return;
    assert.equal(unknown.fields.category, "Choose an issue type.");
  });

  it("rejects public rating, star, and comment fields without echoing them", () => {
    const result = validatePrivateIssueReport(
      validBody({ rating: 1, stars: 2, comment: "This place was awful" }),
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /not accepted/);
    assert.match(result.error, /Nothing was posted publicly/);
    const encoded = JSON.stringify(result);
    assert.equal(encoded.includes("awful"), false);
    assert.equal(encoded.includes("rating"), true);
  });

  it("rejects a review score and any field the form does not send", () => {
    const score = validatePrivateIssueReport(validBody({ score: 4 }));
    assert.equal(score.ok, false);
    const extra = validatePrivateIssueReport(validBody({ published: true }));
    assert.equal(extra.ok, false);
    const unknown = validatePrivateIssueReport(validBody({ hello: "there" }));
    assert.equal(unknown.ok, false);
    if (unknown.ok) return;
    assert.match(unknown.error, /does not send/);
  });

  it("limits details and contact length", () => {
    const longDetails = validatePrivateIssueReport(
      validBody({ details: "a".repeat(ISSUE_DETAILS_MAX_LENGTH + 1) }),
    );
    assert.equal(longDetails.ok, false);
    if (!longDetails.ok) {
      assert.match(longDetails.fields.details ?? "", /2000/);
    }

    const maxDetails = validatePrivateIssueReport(
      validBody({ details: "a".repeat(ISSUE_DETAILS_MAX_LENGTH) }),
    );
    assert.equal(maxDetails.ok, true);

    const longContact = validatePrivateIssueReport(
      validBody({ reporterContact: "b".repeat(REPORTER_CONTACT_MAX_LENGTH + 1) }),
    );
    assert.equal(longContact.ok, false);
  });

  it("rejects a listing id that does not belong to the data source", () => {
    const mismatch = validatePrivateIssueReport(
      validBody({ foodSourceId: "starkfresh:site-1" }),
    );
    assert.equal(mismatch.ok, false);
    if (!mismatch.ok) {
      assert.match(mismatch.fields.foodSourceId ?? "", /does not match/);
    }

    const spaced = validatePrivateIssueReport(
      validBody({ foodSourceId: "feeding-america:site 1" }),
    );
    assert.equal(spaced.ok, false);
  });

  it("rejects a county that is not on the map and a non-object body", () => {
    const county = validatePrivateIssueReport(validBody({ countyId: "39999" }));
    assert.equal(county.ok, false);
    if (!county.ok) assert.match(county.fields.countyId ?? "", /not part of this map/);

    const arrayBody = validatePrivateIssueReport([validBody()]);
    assert.equal(arrayBody.ok, false);
    const empty = validatePrivateIssueReport(null);
    assert.equal(empty.ok, false);
  });

  it("collapses line breaks in the listing name so the subject stays one line", () => {
    const result = validatePrivateIssueReport(validBody({ foodSourceName: "North\r\nPantry" }));
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.foodSourceName, "North Pantry");
    assert.equal(result.value.foodSourceName.includes("\n"), false);
  });
});
