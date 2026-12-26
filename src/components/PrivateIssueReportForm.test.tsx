import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { STARK_COUNTY_ID } from "../config/counties";
import { PRIVATE_REPORT_REASSURANCE } from "../feedback/copy";
import { foodSourceId, unknownRequirements, type FoodSource } from "../types/food-source";
import { PantryDetailCard } from "./PantryDetailCard";
import { PrivateIssueReportForm } from "./PrivateIssueReportForm";

function source(): FoodSource {
  return {
    id: foodSourceId("feeding-america", "site-1"),
    name: "North Pantry",
    kind: "pantry",
    countyId: STARK_COUNTY_ID,
    location: { latitude: 40.8, longitude: -81.37 },
    address: null,
    phone: null,
    schedule: [],
    requirements: unknownRequirements(),
    appointmentUrl: null,
    websiteUrl: null,
    sourceId: "feeding-america",
    sourceRecordId: "site-1",
    lastSyncedAt: "2026-12-17T00:00:00.000Z",
  };
}

describe("private issue report form", () => {
  it("shows a discreet report control on the pantry card and no review widgets", () => {
    const html = renderToStaticMarkup(
      <PantryDetailCard source={source()} onClose={() => undefined} />,
    );
    assert.match(html, /Report an issue/);
    assert.match(html, /report-issue-trigger/);
    assert.equal(html.includes("Select an issue type"), false);
    assert.equal(html.includes("star"), false);
    assert.equal(/rating|review/i.test(html), false);
  });

  it("shows a website link when the pantry has a verified site and stays honest about missing requirements", () => {
    const html = renderToStaticMarkup(
      <PantryDetailCard
        source={{ ...source(), websiteUrl: "https://www.theremedynation.org/" }}
        onClose={() => undefined}
      />,
    );
    assert.match(html, /href="https:\/\/www\.theremedynation\.org\/"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, />Website</);
    assert.match(html, /No requirements were published by the source/);
    assert.match(html, /Check the pantry website for current requirements and details/);
  });

  it("explains that the report is private and marks contact as optional", () => {
    const html = renderToStaticMarkup(
      <PrivateIssueReportForm source={source()} onCancel={() => undefined} />,
    );
    assert.match(html, new RegExp(PRIVATE_REPORT_REASSURANCE.replace(/[.]/g, "\\.")));
    assert.match(html, /never posted publicly/);
    assert.match(html, /Wrong hours or closed unexpectedly/);
    assert.match(html, /Unlisted requirements/);
    assert.match(html, /Unsafe or poor food quality/);
    assert.match(html, /Accessibility or logistics issue/);
    assert.match(html, />Other</);
    assert.match(html, /Details <span[^>]*>\(optional\)<\/span>/);
    assert.match(html, /Your contact information <span[^>]*>\(optional\)<\/span>/);
    assert.match(html, /not shown on the map/);
    assert.equal(html.includes('name="rating"'), false);
    assert.equal(html.includes('name="stars"'), false);
    assert.equal(html.includes('name="comment"'), false);
    assert.equal(html.includes("star"), false);
  });
});
