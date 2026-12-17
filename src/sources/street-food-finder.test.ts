import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { getCounty, SUMMIT_COUNTY_ID } from "../config/counties";
import { readStreetFoodFinderPage, streetFoodFinderAdapter } from "./street-food-finder";

const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const challenge = readFileSync(join(fixtureDir, "street-food-finder-challenge.html"), "utf8");
const canton = readFileSync(join(fixtureDir, "street-food-finder-canton.txt"), "utf8");
const akron = readFileSync(join(fixtureDir, "street-food-finder-akron.txt"), "utf8");

describe("StreetFoodFinder pages", () => {
  it("treats the recorded Cloudflare challenge as a block and invents no rows", () => {
    const reading = readStreetFoodFinderPage(challenge, 403, "https://streetfoodfinder.com/v3/c/oh/akron?tab=vendors");
    assert.equal(reading.kind, "blocked");
    assert.match(reading.message, /HTTP 403/);
    assert.match(reading.message, /no rows were invented/i);
  });

  it("treats the Canton capture as an empty vendor list", () => {
    const reading = readStreetFoodFinderPage(canton, 200, "https://streetfoodfinder.com/v3/c/oh/canton?tab=vendors");
    assert.equal(reading.kind, "empty");
  });

  it("does not turn Akron stops that lack coordinates into records", () => {
    const reading = readStreetFoodFinderPage(akron, 200, "https://streetfoodfinder.com/v3/c/oh/akron?tab=vendors");
    assert.equal(reading.kind, "unreadable");
    assert.match(reading.message, /without published coordinates/);
    assert.match(akron, /Cuyahoga Falls/);
    assert.match(akron, /Hartville/);
  });

  it("fails the adapter when the city pages are challenged", async () => {
    const county = getCounty(SUMMIT_COUNTY_ID);
    assert.ok(county);
    const original = globalThis.fetch;
    globalThis.fetch = (async () => new Response(challenge, { status: 403 })) as typeof fetch;
    try {
      await assert.rejects(
        () => streetFoodFinderAdapter.fetch({ county, syncedAt: "2026-12-17T12:00:00.000Z", env: {} }),
        (error: unknown) => error instanceof Error && /Cloudflare challenge/.test(error.message) && /HTTP 403/.test(error.message),
      );
    } finally {
      globalThis.fetch = original;
    }
  });
});
