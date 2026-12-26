import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { upcomingHoursSummary } from "./upcoming-hours";

describe("upcomingHoursSummary", () => {
  it("picks the next dated stop that has not already closed", () => {
    const summary = upcomingHoursSummary(
      [
        {
          date: "2026-12-17",
          daysOfWeek: [],
          opensAt: "13:00",
          closesAt: "17:00",
          label: null,
        },
        {
          date: "2026-12-22",
          daysOfWeek: [],
          opensAt: "13:00",
          closesAt: "17:00",
          label: null,
        },
      ],
      new Date("2026-12-19T18:00:00.000Z"),
    );
    assert.equal(summary, "2026-12-22, 13:00–17:00");
  });

  it("uses today's weekly hours when the pantry is still open", () => {
    const summary = upcomingHoursSummary(
      [
        {
          date: null,
          daysOfWeek: [6],
          opensAt: "09:00",
          closesAt: "12:00",
          label: null,
        },
      ],
      new Date("2026-12-19T15:00:00.000Z"),
    );
    assert.equal(summary, "Saturday, 09:00–12:00");
  });

  it("falls back to the published label when no clock span exists", () => {
    assert.equal(
      upcomingHoursSummary([
        {
          date: null,
          daysOfWeek: [],
          opensAt: null,
          closesAt: null,
          label: "until food runs out",
        },
      ]),
      "until food runs out",
    );
  });
});
