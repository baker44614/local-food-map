import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { getCounty, STARK_COUNTY_ID, SUMMIT_COUNTY_ID } from "../config/counties";
import { feedingAmericaAdapter } from "./feeding-america";
import { parseFreshTrakClock, parseFreshTrakPayloads, requirementsFromPublishedNotes } from "./freshtrak";

const fixturePath = join(dirname(fileURLToPath(import.meta.url)), "fixtures/freshtrak-agencies.json");
const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as unknown;
const syncedAt = "2026-12-17T12:00:00.000Z";

function recordsFor(countyId: string) {
  const county = getCounty(countyId);
  assert.ok(county);
  return parseFreshTrakPayloads([fixture], county, syncedAt).records;
}

describe("FreshTrak pantry parser", () => {
  it("parses published clock text", () => {
    assert.equal(parseFreshTrakClock("9 AM"), "09:00");
    assert.equal(parseFreshTrakClock("1 PM"), "13:00");
    assert.equal(parseFreshTrakClock("12 PM"), "12:00");
    assert.equal(parseFreshTrakClock("12:30 PM"), "12:30");
    assert.equal(parseFreshTrakClock("2:30 PM"), "14:30");
    assert.equal(parseFreshTrakClock("until food runs out"), null);
  });

  it("keeps Stark County pantries and drops meals and Portage County sites", () => {
    const records = recordsFor(STARK_COUNTY_ID);
    const names = records.map((record) => record.name);
    assert.ok(names.includes("Keith D Monda Family Food Pantry"));
    assert.ok(names.includes("Lake Township FISH"));
    assert.ok(names.includes("First Christian Church - Canton (6852 Market Ave N Behind Church)"));
    assert.ok(names.includes("First Christian Church - Canton (2521 12th St. NW)"));
    assert.equal(names.some((name) => name.includes("Boys & Girls")), false);
    assert.equal(names.some((name) => name.includes("Christian Cupboard")), false);
    assert.ok(records.every((record) => record.countyId === STARK_COUNTY_ID));
    assert.ok(records.every((record) => record.kind === "pantry"));
    assert.ok(records.every((record) => record.sourceId === "feeding-america"));

    const monda = records.find((record) => record.name === "Keith D Monda Family Food Pantry");
    assert.ok(monda);
    assert.equal(monda.phone, "330-535-6900");
    assert.equal(monda.appointmentUrl, null);
    assert.equal(monda.address?.street, "1365 Cherry Ave NE");
    assert.equal(monda.address?.postalCode, "44714");
    assert.equal(monda.location.latitude, 40.81154898);
    assert.equal(monda.location.longitude, -81.3685029);
    assert.equal(monda.requirements.requiresChurchService, null);
    assert.equal(monda.requirements.zipCodes.length, 0);
    const dated = monda.schedule.find((window) => window.date === "2026-12-18");
    assert.deepEqual(dated, {
      date: "2026-12-18",
      daysOfWeek: [],
      opensAt: "09:00",
      closesAt: "13:00",
      label: null,
    });
    assert.match(monda.schedule[0]?.label ?? "", /Mondays, Wednesdays, and Fridays/);

    const fish = records.find((record) => record.name === "Lake Township FISH");
    assert.equal(
      fish?.requirements.idNotes,
      "First time visitors must bring photo ID and a utility bill",
    );
    assert.deepEqual(fish?.requirements.zipCodes, []);
    assert.equal(fish?.requirements.requiresChurchService, null);
  });

  it("keeps Summit County pantries, booking links, and published ZIP limits", () => {
    const records = recordsFor(SUMMIT_COUNTY_ID);
    const openM = records.find((record) => record.name === "Open M Direct Distribution");
    assert.ok(openM);
    assert.equal(openM.requirements.idNotes, "Need photo ID and proof of address");
    assert.deepEqual(openM.requirements.zipCodes, [
      "44203",
      "44224",
      "44301",
      "44307",
      "44308",
      "44311",
      "44320",
      "44321",
    ]);
    assert.equal(openM.appointmentUrl, null);

    const neighbors = records.find((record) => record.name === "Good Neighbors");
    assert.equal(neighbors?.appointmentUrl, "https://freshtrak.com/register/event/475619/");
    const neighborHours = neighbors?.schedule.find((window) => window.date === "2026-12-21");
    assert.equal(neighborHours?.opensAt, "12:00");
    assert.equal(neighborHours?.closesAt, "14:30");

    const salvation = records.find((record) => record.name === "The Salvation Army (Akron)");
    assert.match(salvation?.requirements.residency ?? "", /Summit County residents/);
    assert.equal(salvation?.appointmentUrl, "https://freshtrak.com/register/event/475380/");
    assert.equal(records.some((record) => record.name.includes("Keith D Monda")), false);
  });

  it("does not duplicate an event that appears in two payloads", () => {
    const county = getCounty(STARK_COUNTY_ID);
    assert.ok(county);
    const once = parseFreshTrakPayloads([fixture], county, syncedAt).records.length;
    const twice = parseFreshTrakPayloads([fixture, fixture], county, syncedAt).records.length;
    assert.equal(twice, once);
    assert.ok(once >= 4);
  });

  it("does not treat a church building note as a service requirement", () => {
    const requirements = requirementsFromPublishedNotes(
      "Regular Hours - 3rd Friday from 10:00am-12:00pm | Call agency for emergency food needs. | Pantry located behind church.",
      null,
    );
    assert.equal(requirements.requiresChurchService, null);
    const explicit = requirementsFromPublishedNotes(
      "Attendance at the church service is required.",
      null,
    );
    assert.equal(explicit.requiresChurchService, true);
  });
});

describe("feedingAmericaAdapter", () => {
  it("loads a recorded finder payload without calling the network", async () => {
    const county = getCounty(SUMMIT_COUNTY_ID);
    assert.ok(county);
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(fixture), {
        status: 200,
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
    feedingAmericaAdapter.fetchNotes.length = 0;
    try {
      const records = await feedingAmericaAdapter.fetch({
        county,
        syncedAt,
        env: { FEEDING_AMERICA_PARTNER_FEED_URL: "https://pantry-finder.example/agencies" },
      });
      assert.ok(records.some((record) => record.name === "Good Neighbors"));
      assert.match(feedingAmericaAdapter.fetchNotes.at(-1) ?? "", /Summit County/);
    } finally {
      globalThis.fetch = original;
    }
  });
});
