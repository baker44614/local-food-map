import type { HoursWindow } from "../types/food-source";
import { formatHoursWindow } from "./schedule";

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

interface ZonedNow {
  date: string;
  weekday: number;
  minutes: number;
}

function zonedNow(now: Date, timeZone: string): ZonedNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const weekday = WEEKDAY_INDEX[read("weekday")] ?? 0;
  return {
    date: `${read("year")}-${read("month")}-${read("day")}`,
    weekday,
    minutes: Number(read("hour")) * 60 + Number(read("minute")),
  };
}

function clockMinutes(value: string | null): number | null {
  if (!value) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function stillOpen(window: HoursWindow, minutes: number): boolean {
  const closes = clockMinutes(window.closesAt);
  return closes === null || closes >= minutes;
}

function daysUntil(fromWeekday: number, target: number): number {
  return (target - fromWeekday + 7) % 7;
}

/** Short line for a list row: the next dated stop, today's weekly hours, or the published label. */
export function upcomingHoursSummary(
  schedule: readonly HoursWindow[],
  now: Date = new Date(),
  timeZone = "America/New_York",
): string {
  if (schedule.length === 0) return "Hours not published";

  const local = zonedNow(now, timeZone);
  const dated = schedule
    .filter((window) => window.date)
    .sort((left, right) => (left.date ?? "").localeCompare(right.date ?? ""));
  const upcomingDate = dated.find((window) => {
    if (!window.date) return false;
    if (window.date > local.date) return true;
    return window.date === local.date && stillOpen(window, local.minutes);
  });
  if (upcomingDate) return formatHoursWindow(upcomingDate);

  const weekly = schedule.filter((window) => !window.date && window.daysOfWeek.length > 0);
  let best: { window: HoursWindow; wait: number } | null = null;
  for (const window of weekly) {
    for (const day of window.daysOfWeek) {
      let wait = daysUntil(local.weekday, day);
      if (wait === 0 && !stillOpen(window, local.minutes)) wait = 7;
      if (!best || wait < best.wait) best = { window, wait };
    }
  }
  if (best) return formatHoursWindow(best.window);

  const labeled = schedule.find((window) => window.label);
  if (labeled) return formatHoursWindow(labeled);
  return formatHoursWindow(schedule[0]!);
}
