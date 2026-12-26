import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STARK_COUNTY_ID } from "../config/counties";
import { foodSourceId, unknownRequirements, type FoodSource, type HoursWindow } from "../types/food-source";
import {
  filterListingsByDate,
  nextOpeningSortKey,
  pantryScheduledOnDate,
  weekDates,
} from "./list-schedule";

function pantry(recordId: string, schedule: HoursWindow[]): FoodSource {
  return {
    id: foodSourceId("feeding-america", recordId),
    name: recordId,
    kind: "pantry",
    countyId: STARK_COUNTY_ID,
    location: { latitude: 40.8, longitude: -81.37 },
    address: null,
    phone: null,
    schedule,
    requirements: unknownRequirements(),
    appointmentUrl: null,
    websiteUrl: null,
    sourceId: "feeding-america",
    sourceRecordId: recordId,
    lastSyncedAt: "2026-12-17T00:00:00.000Z",
  };
}

describe("list date filters", () => {
  const saturday = new Date("2026-12-19T17:00:00.000Z");
  const dated = pantry("dated", [
    { date: "2026-12-22", daysOfWeek: [], opensAt: "13:00", closesAt: "17:00", label: null },
  ]);
  const weeklySaturday = pantry("weekly", [
    { date: null, daysOfWeek: [6], opensAt: "09:00", closesAt: "12:00", label: null },
  ]);
  const unlabeled = pantry("unknown", [
    { date: null, daysOfWeek: [], opensAt: null, closesAt: null, label: "by appointment" },
  ]);

  it("matches a dated distribution and a weekly Saturday pantry on that date", () => {
    assert.equal(pantryScheduledOnDate(dated, "2026-12-22"), true);
    assert.equal(pantryScheduledOnDate(weeklySaturday, "2026-12-19"), true);
    assert.equal(pantryScheduledOnDate(unlabeled, "2026-12-19"), false);
  });

  it("keeps this week's scheduled pantries and drops undated labels", () => {
    const week = weekDates(saturday);
    assert.equal(week[0], "2026-12-13");
    assert.equal(week[6], "2026-12-19");
    const filtered = filterListingsByDate([dated, weeklySaturday, unlabeled], "week", "", saturday);
    assert.deepEqual(
      filtered.map((source) => source.sourceRecordId),
      ["weekly"],
    );
  });

  it("sorts the soonest dated or weekly opening ahead of unknown hours", () => {
    assert.equal(nextOpeningSortKey(weeklySaturday, saturday), "2026-12-19T09:00");
    assert.equal(nextOpeningSortKey(dated, saturday), "2026-12-22T13:00");
    assert.equal(nextOpeningSortKey(unlabeled, saturday), null);
  });

  it("skips a window that already closed today when ranking the next opening", () => {
    const afterClose = new Date("2026-12-19T18:30:00.000Z");
    assert.equal(nextOpeningSortKey(weeklySaturday, afterClose), "2026-12-26T09:00");
  });
});
