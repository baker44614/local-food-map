import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import {
  MAIL_TRANSPORT_NOT_CONFIGURED,
  MAILBOX_NOT_CONFIGURED,
  PRIVATE_REPORT_REASSURANCE,
  REPORT_NOT_DELIVERED,
} from "./copy";
import { handlePrivateFeedbackRequest } from "./handle-feedback";
import { submitPrivateIssueReport } from "./submit";
import { FeedbackTransportError, type FeedbackDeliveryTransport } from "./transport";
import type { PrivateFeedbackPayload } from "./types";

function recordingTransport(): FeedbackDeliveryTransport & { payloads: PrivateFeedbackPayload[] } {
  const payloads: PrivateFeedbackPayload[] = [];
  return {
    payloads,
    async deliver(payload) {
      payloads.push(payload);
    },
  };
}

const env = {
  FEEDBACK_EMAIL_ACRFB: "acrfb@example.com",
  FEEDBACK_EMAIL_STARKFRESH: "starkfresh@example.com",
  FEEDBACK_EMAIL_STARK_HEALTH: "stark-health@example.com",
  FEEDBACK_EMAIL_SUMMIT_HEALTH: "summit-health@example.com",
  FEEDBACK_EMAIL_211: "answers@example.com",
  FEEDBACK_EMAIL_STARK_HUNGER_TASK_FORCE: "taskforce@example.com",
  FEEDBACK_EMAIL_DEFAULT: "county-food-bank@example.com",
};

function body(overrides: Record<string, unknown> = {}): Record<string, unknown> {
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

describe("POST /api/feedback", () => {
  it("delivers a private Stark County partner report and returns no public copy", async () => {
    const transport = recordingTransport();
    const result = await handlePrivateFeedbackRequest(
      { method: "POST", body: body() },
      { env, transport, now: () => new Date("2026-12-17T15:00:00.000Z") },
    );

    assert.equal(result.status, 202);
    assert.deepEqual(result.body, {
      ok: true,
      authorityName: "Akron-Canton Regional Foodbank",
    });
    assert.equal(result.headers["cache-control"], "no-store");
    assert.equal(transport.payloads.length, 1);
    const payload = transport.payloads[0];
    assert.ok(payload);
    assert.equal(payload.to, "acrfb@example.com");
    assert.equal(payload.subject, "Private issue report: North Pantry");
    assert.equal(payload.subject.includes("\n"), false);
    assert.match(payload.text, new RegExp(PRIVATE_REPORT_REASSURANCE.replace(/[.]/g, "\\.")));
    assert.match(payload.text, /Do not publish it/);
    assert.match(payload.text, /Stark County, Ohio/);
    assert.match(payload.text, /Wrong hours or closed unexpectedly/);
    assert.match(payload.text, /Door was locked at the posted hour/);
    assert.match(payload.text, /neighbor@example.com/);
    assert.equal(payload.report.submittedAt, "2026-12-17T15:00:00.000Z");

    const responseText = JSON.stringify(result.body);
    assert.equal(responseText.includes("Door was locked"), false);
    assert.equal(responseText.includes("neighbor@example.com"), false);
    assert.equal(responseText.includes("acrfb@example.com"), false);
    assert.equal("report" in result.body, false);
    assert.equal("reports" in result.body, false);
  });

  it("routes Summit partners, health departments, 211, and the county food bank fallback", async () => {
    const cases: Array<{
      sourceId: string;
      countyId: string;
      recordId: string;
      to: string;
      authorityName: string;
    }> = [
      {
        sourceId: "feeding-america",
        countyId: SUMMIT_COUNTY_ID,
        recordId: "summit-site",
        to: "acrfb@example.com",
        authorityName: "Akron-Canton Regional Foodbank",
      },
      {
        sourceId: "stark-county-health-mfso",
        countyId: STARK_COUNTY_ID,
        recordId: "license-1",
        to: "stark-health@example.com",
        authorityName: "Stark County Health Department",
      },
      {
        sourceId: "summit-county-public-health-mfso",
        countyId: SUMMIT_COUNTY_ID,
        recordId: "license-9",
        to: "summit-health@example.com",
        authorityName: "Summit County Public Health",
      },
      {
        sourceId: "united-way-211",
        countyId: SUMMIT_COUNTY_ID,
        recordId: "hsds-4",
        to: "answers@example.com",
        authorityName: "211",
      },
      {
        sourceId: "street-food-finder",
        countyId: STARK_COUNTY_ID,
        recordId: "stop-3",
        to: "county-food-bank@example.com",
        authorityName: "County food bank",
      },
    ];

    for (const item of cases) {
      const transport = recordingTransport();
      const result = await handlePrivateFeedbackRequest(
        {
          method: "post",
          body: body({
            sourceId: item.sourceId,
            countyId: item.countyId,
            foodSourceId: `${item.sourceId}:${item.recordId}`,
            details: null,
            reporterContact: "   ",
          }),
        },
        { env, transport, now: () => new Date("2026-12-17T15:00:00.000Z") },
      );
      assert.equal(result.status, 202, item.sourceId);
      assert.equal(result.body.ok, true);
      if (result.body.ok) assert.equal(result.body.authorityName, item.authorityName);
      assert.equal(transport.payloads.length, 1);
      assert.equal(transport.payloads[0]?.to, item.to);
      assert.match(transport.payloads[0]?.text ?? "", /\(none provided\)/);
      assert.match(transport.payloads[0]?.text ?? "", /\(not provided\)/);
    }
  });

  it("does not deliver an invalid report, a public rating, or an unrouted listing", async () => {
    const transport = recordingTransport();
    const invalid = await handlePrivateFeedbackRequest(
      { method: "POST", body: body({ category: "" }) },
      { env, transport },
    );
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.ok, false);

    const rating = await handlePrivateFeedbackRequest(
      { method: "POST", body: body({ rating: 5, comment: "shame this pantry" }) },
      { env, transport },
    );
    assert.equal(rating.status, 400);
    assert.equal(rating.body.ok, false);
    if (!rating.body.ok) assert.match(rating.body.error, /Nothing was posted publicly/);
    assert.equal(JSON.stringify(rating.body).includes("shame"), false);

    const unrouted = await handlePrivateFeedbackRequest(
      {
        method: "POST",
        body: body({
          sourceId: "starkfresh",
          countyId: SUMMIT_COUNTY_ID,
          foodSourceId: "starkfresh:site-1",
        }),
      },
      { env, transport },
    );
    assert.equal(unrouted.status, 422);
    assert.equal(transport.payloads.length, 0);
  });

  it("drops the report when the authority mailbox is missing instead of using another mailbox", async () => {
    const transport = recordingTransport();
    const { FEEDBACK_EMAIL_ACRFB: _removed, ...withoutFoodbank } = env;
    const result = await handlePrivateFeedbackRequest(
      { method: "POST", body: body() },
      { env: withoutFoodbank, transport },
    );
    assert.equal(result.status, 503);
    assert.deepEqual(result.body, { ok: false, error: MAILBOX_NOT_CONFIGURED });
    assert.equal(transport.payloads.length, 0);
  });

  it("does not keep a report when the transport cannot send it", async () => {
    const notConfigured: FeedbackDeliveryTransport = {
      async deliver() {
        throw new FeedbackTransportError("not_configured", "smtp secret host");
      },
    };
    const missingTransport = await handlePrivateFeedbackRequest(
      { method: "POST", body: body() },
      { env, transport: notConfigured },
    );
    assert.equal(missingTransport.status, 503);
    assert.deepEqual(missingTransport.body, { ok: false, error: MAIL_TRANSPORT_NOT_CONFIGURED });
    assert.equal(JSON.stringify(missingTransport.body).includes("secret"), false);

    const rejected: FeedbackDeliveryTransport = {
      async deliver() {
        throw new Error("Door was locked at the posted hour.");
      },
    };
    const failed = await handlePrivateFeedbackRequest(
      { method: "POST", body: body() },
      { env, transport: rejected },
    );
    assert.equal(failed.status, 502);
    assert.deepEqual(failed.body, { ok: false, error: REPORT_NOT_DELIVERED });
    assert.equal(JSON.stringify(failed.body).includes("Door was locked"), false);
  });

  it("answers reads with method-not-allowed and no report list", async () => {
    const transport = recordingTransport();
    for (const method of ["GET", "PUT", "DELETE"]) {
      const result = await handlePrivateFeedbackRequest(
        { method, body: body() },
        { env, transport },
      );
      assert.equal(result.status, 405, method);
      assert.equal(result.headers.allow, "POST");
      assert.equal("reports" in result.body, false);
      assert.equal(JSON.stringify(result.body).includes("Door was locked"), false);
    }
    assert.equal(transport.payloads.length, 0);
  });

  it("returns the authority name to the browser helper without the private text", async () => {
    const transport = recordingTransport();
    const result = await handlePrivateFeedbackRequest(
      { method: "POST", body: body() },
      { env, transport, now: () => new Date("2026-12-17T15:00:00.000Z") },
    );
    const accepted = await submitPrivateIssueReport(
      {
        foodSourceId: "feeding-america:site-1",
        foodSourceName: "North Pantry",
        countyId: STARK_COUNTY_ID,
        sourceId: "feeding-america",
        category: "wrong_hours_or_unexpected_closure",
        details: "Door was locked at the posted hour.",
        reporterContact: "neighbor@example.com",
      },
      async () =>
        new Response(JSON.stringify(result.body), {
          status: result.status,
          headers: { "content-type": "application/json" },
        }),
    );
    assert.deepEqual(accepted, {
      ok: true,
      authorityName: "Akron-Canton Regional Foodbank",
    });
    assert.equal(JSON.stringify(accepted).includes("Door was locked"), false);
  });
});
