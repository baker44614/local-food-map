import type { FoodSource, HoursWindow } from "../types/food-source";

const TIME_ZONE = "America/New_York";

export type DateFilterPreset = "any" | "today" | "week" | "date";
export type ListSort = "soonest" | "closest" | "name";

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function localIsoDate(now: Date = new Date(), timeZone = TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year")}-${read("month")}-${read("day")}`;
}

export function weekdayForIsoDate(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)).getUTCDay();
}

export function addDaysIso(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + days));
  return next.toISOString().slice(0, 10);
}

export function weekDates(now: Date = new Date(), timeZone = TIME_ZONE): string[] {
  const today = localIsoDate(now, timeZone);
  const weekdayName = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(now);
  const weekday = WEEKDAY_INDEX[weekdayName] ?? 0;
  const sunday = addDaysIso(today, -weekday);
  return Array.from({ length: 7 }, (_, index) => addDaysIso(sunday, index));
}

function windowMatchesDate(window: HoursWindow, isoDate: string): boolean {
  if (window.date) return window.date === isoDate;
  if (window.daysOfWeek.length > 0) return window.daysOfWeek.includes(weekdayForIsoDate(isoDate));
  return false;
}

/** True when the snapshot publishes hours or a distribution on that calendar date. */
export function pantryScheduledOnDate(source: FoodSource, isoDate: string): boolean {
  return source.schedule.some((window) => windowMatchesDate(window, isoDate));
}

export function pantryScheduledOnAnyDate(source: FoodSource, isoDates: readonly string[]): boolean {
  return isoDates.some((isoDate) => pantryScheduledOnDate(source, isoDate));
}

function openingStamp(isoDate: string, opensAt: string | null): string {
  return `${isoDate}T${opensAt ?? "00:00"}`;
}

/**
 * Earliest upcoming opening from dated stops or weekly hours.
 * Null when the snapshot has no date or weekday to sort by.
 */
function localMinutes(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "0";
  return Number(read("hour")) * 60 + Number(read("minute"));
}

function stillOpen(window: HoursWindow, minutes: number): boolean {
  if (!window.closesAt) return true;
  const match = /^(\d{2}):(\d{2})$/.exec(window.closesAt);
  if (!match) return true;
  return Number(match[1]) * 60 + Number(match[2]) >= minutes;
}

export function nextOpeningSortKey(
  source: FoodSource,
  now: Date = new Date(),
  timeZone = TIME_ZONE,
): string | null {
  const today = localIsoDate(now, timeZone);
  const minutes = localMinutes(now, timeZone);
  const stamps: string[] = [];

  for (const window of source.schedule) {
    if (window.date && window.date > today) {
      stamps.push(openingStamp(window.date, window.opensAt));
    } else if (window.date === today && stillOpen(window, minutes)) {
      stamps.push(openingStamp(window.date, window.opensAt));
    }
    if (!window.date && window.daysOfWeek.length > 0) {
      for (let offset = 0; offset < 8; offset += 1) {
        const isoDate = addDaysIso(today, offset);
        if (!window.daysOfWeek.includes(weekdayForIsoDate(isoDate))) continue;
        if (offset === 0 && !stillOpen(window, minutes)) continue;
        stamps.push(openingStamp(isoDate, window.opensAt));
        break;
      }
    }
  }

  if (stamps.length === 0) return null;
  return stamps.sort()[0] ?? null;
}

export function filterListingsByDate(
  sources: readonly FoodSource[],
  preset: DateFilterPreset,
  specificDate: string,
  now: Date = new Date(),
): FoodSource[] {
  if (preset === "any") return [...sources];
  if (preset === "today") {
    const today = localIsoDate(now);
    return sources.filter((source) => pantryScheduledOnDate(source, today));
  }
  if (preset === "week") {
    const dates = weekDates(now);
    return sources.filter((source) => pantryScheduledOnAnyDate(source, dates));
  }
  if (!specificDate) return [...sources];
  return sources.filter((source) => pantryScheduledOnDate(source, specificDate));
}
