import type { HoursWindow } from "../types/food-source";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

function dayName(day: number): string {
  return DAY_NAMES[day] ?? `Day ${day}`;
}

/** One line for the detail card: date or weekdays, then the clock span or source label. */
export function formatHoursWindow(window: HoursWindow): string {
  const when = window.date
    ? window.date
    : window.daysOfWeek.length > 0
      ? window.daysOfWeek.map((day) => dayName(day)).join(", ")
      : null;
  const clock =
    window.opensAt && window.closesAt ? `${window.opensAt}–${window.closesAt}` : null;
  const detail = clock ?? window.label;

  if (when && detail) return `${when}, ${detail}`;
  if (when) return when;
  if (detail) return detail;
  return "Hours not published";
}
