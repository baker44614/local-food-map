import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatHoursWindow } from "./schedule";

describe("formatHoursWindow", () => {
  it("formats a dated stop with a clock span", () => {
    assert.equal(
      formatHoursWindow({
        date: "2026-12-17",
        daysOfWeek: [],
        opensAt: "10:00",
        closesAt: "13:00",
        label: null,
      }),
      "2026-12-17, 10:00–13:00",
    );
  });

  it("formats weekly hours", () => {
    assert.equal(
      formatHoursWindow({
        date: null,
        daysOfWeek: [2, 4],
        opensAt: "09:00",
        closesAt: "12:00",
        label: null,
      }),
      "Tuesday, Thursday, 09:00–12:00",
    );
  });

  it("uses the source label when there is no clock span", () => {
    assert.equal(
      formatHoursWindow({
        date: null,
        daysOfWeek: [3],
        opensAt: null,
        closesAt: null,
        label: "until food runs out",
      }),
      "Wednesday, until food runs out",
    );
  });
});
