import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { STARK_COUNTY_ID } from "../config/counties";
import * as feedbackApi from "./index";
import { handlePrivateFeedbackRequest } from "./handle-feedback";
import type { FeedbackDeliveryTransport } from "./transport";

const feedbackDir = dirname(fileURLToPath(import.meta.url));
const srcDir = dirname(feedbackDir);

async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await filesUnder(path)));
    else files.push(path);
  }
  return files;
}

describe("private feedback exposure", () => {
  it("exports no public report list or review store", () => {
    const names = Object.keys(feedbackApi);
    for (const forbidden of [
      "listReports",
      "getReports",
      "listReviews",
      "publicReviews",
      "FeedbackStore",
      "saveReport",
      "replaceSnapshot",
    ]) {
      assert.equal(names.includes(forbidden), false, forbidden);
    }
    assert.equal(typeof feedbackApi.handlePrivateFeedbackRequest, "function");
    assert.equal(typeof feedbackApi.validatePrivateIssueReport, "function");
    assert.equal(typeof feedbackApi.resolveFeedbackAuthority, "function");
  });

  it("has no feedback store module and no public review module", async () => {
    const files = await filesUnder(srcDir);
    const relativePaths = files.map((file) => relative(srcDir, file));
    const publicReviewModule = relativePaths.find((file) => {
      const name = basename(file).replace(/\.[^.]+$/, "").toLowerCase();
      return (
        name === "review" ||
        name === "reviews" ||
        name === "rating" ||
        name === "ratings" ||
        name === "star-rating" ||
        name === "feedback-store" ||
        name === "public-comment" ||
        name === "public-comments" ||
        name.includes("public-review") ||
        name.includes("public-rating")
      );
    });
    assert.equal(publicReviewModule, undefined);
    assert.ok(relativePaths.includes(join("store", "food-source-store.ts")));
    const storeSource = await readFile(join(srcDir, "store", "food-source-store.ts"), "utf8");
    assert.equal(/feedback|review|rating/i.test(storeSource), false);
  });

  it("does not persist a report from the handler", async () => {
    const handlerSource = await readFile(join(feedbackDir, "handle-feedback.ts"), "utf8");
    for (const token of ["writeFile", "localStorage", "replaceSnapshot", "FoodSourceStore", "createWriteStream"]) {
      assert.equal(handlerSource.includes(token), false, token);
    }

    const productionFiles = (await readdir(feedbackDir)).filter(
      (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"),
    );
    for (const name of productionFiles) {
      const source = await readFile(join(feedbackDir, name), "utf8");
      assert.equal(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(source), false, name);
    }

    const transport: FeedbackDeliveryTransport = {
      async deliver() {
        return undefined;
      },
    };
    const posted = await handlePrivateFeedbackRequest(
      {
        method: "POST",
        body: {
          foodSourceId: "feeding-america:site-1",
          foodSourceName: "North Pantry",
          countyId: STARK_COUNTY_ID,
          sourceId: "feeding-america",
          category: "other",
          details: "A private detail",
          reporterContact: null,
        },
      },
      {
        env: { FEEDBACK_EMAIL_ACRFB: "desk@example.com" },
        transport,
        now: () => new Date("2026-12-17T15:00:00.000Z"),
      },
    );
    assert.equal(posted.status, 202);

    const listed = await handlePrivateFeedbackRequest(
      { method: "GET", body: undefined },
      { env: {}, transport },
    );
    assert.equal(listed.status, 405);
    assert.equal(JSON.stringify(listed.body).includes("A private detail"), false);
    assert.equal("reports" in listed.body, false);
  });
});
