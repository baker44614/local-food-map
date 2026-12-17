import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { getCounty, STARK_COUNTY_ID } from "../config/counties";
import { listingsFromStarkFreshHtml, starkFreshAdapter } from "./starkfresh";

const fixtureDir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const groceryHtml = readFileSync(join(fixtureDir, "starkfresh-grocery-2024.html"), "utf8");
const syncedAt = "2026-12-17T12:00:00.000Z";

describe("StarkFresh pages", () => {
  it("reads the 2024 grocery addresses and does not relabel them as pantries", () => {
    const listings = listingsFromStarkFreshHtml(groceryHtml);
    assert.deepEqual(
      listings.map((listing) => ({
        name: listing.name,
        street: listing.street,
        city: listing.city,
        postalCode: listing.postalCode,
        kind: listing.kind,
      })),
      [
        {
          name: "Canton Grocery Store",
          street: "321 Cherry Ave NE",
          city: "Canton",
          postalCode: "44702",
          kind: null,
        },
        {
          name: "Alliance Grocery Store",
          street: "405 S Linden Ave",
          city: "Alliance",
          postalCode: "44601",
          kind: null,
        },
      ],
    );
  });

  it("stores nothing when the live host redirects away from StarkFresh", async () => {
    const county = getCounty(STARK_COUNTY_ID);
    assert.ok(county);
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response("", {
        status: 301,
        headers: { location: "https://www.emililab.org/about" },
      })) as typeof fetch;
    starkFreshAdapter.fetchNotes.length = 0;
    try {
      const records = await starkFreshAdapter.fetch({ county, syncedAt, env: {} });
      assert.deepEqual(records, []);
      const note = starkFreshAdapter.fetchNotes.at(-1) ?? "";
      assert.match(note, /HTTP 301/);
      assert.match(note, /emililab\.org/);
      assert.match(note, /no current StarkFresh pantry rows/);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("does not store grocery listings from an on-host page that publishes no pantry coordinates", async () => {
    const county = getCounty(STARK_COUNTY_ID);
    assert.ok(county);
    const original = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/grocery-store")) {
        return new Response(groceryHtml, { status: 200 });
      }
      return new Response("", {
        status: 301,
        headers: { location: "https://www.emililab.org/about" },
      });
    }) as typeof fetch;
    starkFreshAdapter.fetchNotes.length = 0;
    try {
      const records = await starkFreshAdapter.fetch({ county, syncedAt, env: {} });
      assert.deepEqual(records, []);
      assert.match(starkFreshAdapter.fetchNotes.at(-1) ?? "", /Canton Grocery Store/);
    } finally {
      globalThis.fetch = original;
    }
  });
});
