import { countyContains } from "../geo/county-contains";
import type { County } from "../config/counties";
import {
  foodSourceId,
  unknownRequirements,
  type AccessRequirements,
  type FoodSource,
  type HoursWindow,
  type PostalAddress,
} from "../types/food-source";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_PATTERN = /^(\d{1,2})(?::(\d{2}))?\s*([AaPp][Mm])$/;

/**
 * Published clock text from the food bank finder, such as "9 AM" or "2:30 PM".
 * Returns 24-hour HH:MM, or null when the text is not a clock time.
 */
export function parseFreshTrakClock(value: string): string | null {
  const match = CLOCK_PATTERN.exec(value.trim());
  if (!match) return null;
  const hourText = match[1];
  const minuteText = match[2];
  const meridiem = match[3];
  if (!hourText || !meridiem) return null;
  const hour12 = Number(hourText);
  const minute = minuteText === undefined ? 0 : Number(minuteText);
  if (!Number.isInteger(hour12) || hour12 < 1 || hour12 > 12) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  let hour = hour12 % 12;
  if (meridiem.toUpperCase() === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function clausesOf(text: string): string[] {
  return text
    .split(/[|\n]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

/**
 * Pull structured rules out of the finder's published notes.
 * A field stays null or empty unless that note actually states it.
 * "Located behind church" is not treated as a church-service requirement.
 */
export function requirementsFromPublishedNotes(
  details: string | null,
  exceptionNote: string | null,
): AccessRequirements {
  const blocks = [details, exceptionNote].filter((part): part is string => Boolean(part && part.trim()));
  const requirements = unknownRequirements();
  if (blocks.length === 0) return requirements;
  const clauses = clausesOf(blocks.join("\n"));
  const residency = clauses.filter((clause) => /\b(residents?|intended for)\b/i.test(clause));
  const zipClauses = clauses.filter((clause) => /\bzip\s*codes?\b/i.test(clause));
  const idClauses = clauses.filter((clause) =>
    /photo\s*id\b|\bidentification\b|utility bill|proof of address|proof of residence/i.test(clause),
  );
  const proxyClauses = clauses.filter((clause) => /\bletter of proxy\b|\bproxy letter\b|\bproxy\b/i.test(clause));
  const churchRequired = clauses.some(
    (clause) =>
      /church service|worship service/i.test(clause) && /requir|must attend|attendance is required/i.test(clause),
  );
  const zipCodes: string[] = [];
  for (const clause of zipClauses) {
    for (const zip of clause.match(/\b\d{5}\b/g) ?? []) {
      if (!zipCodes.includes(zip)) zipCodes.push(zip);
    }
  }
  return {
    residency: residency.length > 0 ? residency.join(" | ") : null,
    zipCodes,
    requiresChurchService: churchRequired ? true : null,
    idNotes: idClauses.length > 0 ? idClauses.join(" | ") : null,
    letterOfProxyNotes: proxyClauses.length > 0 ? proxyClauses.join(" | ") : null,
    otherNotes: null,
  };
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function flag(value: unknown): boolean {
  return value === 1 || value === true;
}

interface StopDate {
  id: number;
  date: string;
  start: string;
  end: string;
  bookable: boolean;
}

function readStops(value: unknown): StopDate[] {
  if (!Array.isArray(value)) return [];
  const stops: StopDate[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = numberValue(row.id);
    const date = text(row.date);
    const start = text(row.start_time);
    const end = text(row.end_time);
    if (id === null || !date || !start || !end) continue;
    stops.push({
      id,
      date,
      start,
      end,
      bookable: flag(row.accept_reservations) || flag(row.accept_interest),
    });
  }
  return stops;
}

function publishedLabel(details: string | null, exceptionNote: string | null): string | null {
  const note = exceptionNote && details && details.includes(exceptionNote) ? null : exceptionNote;
  const parts = [details, note].filter((part): part is string => Boolean(part));
  const label = parts.join(" | ").trim();
  return label.length > 0 ? label : null;
}

function scheduleFor(details: string | null, exceptionNote: string | null, stops: readonly StopDate[]): HoursWindow[] {
  const windows: HoursWindow[] = [];
  const label = publishedLabel(details, exceptionNote);
  if (label) {
    windows.push({ date: null, daysOfWeek: [], opensAt: null, closesAt: null, label });
  }
  const dated: HoursWindow[] = [];
  for (const stop of stops) {
    if (!DATE_PATTERN.test(stop.date)) continue;
    const opensAt = parseFreshTrakClock(stop.start);
    const closesAt = parseFreshTrakClock(stop.end);
    if (!opensAt || !closesAt) continue;
    dated.push({ date: stop.date, daysOfWeek: [], opensAt, closesAt, label: null });
  }
  dated.sort((left, right) => (left.date ?? "").localeCompare(right.date ?? "") || (left.opensAt ?? "").localeCompare(right.opensAt ?? ""));
  return [...windows, ...dated];
}

function bookingUrl(stops: readonly StopDate[]): string | null {
  const bookable = stops.filter((stop) => stop.bookable).sort((left, right) => left.date.localeCompare(right.date) || left.id - right.id);
  const earliest = bookable[0];
  if (!earliest) return null;
  return `https://freshtrak.com/register/event/${earliest.id}/`;
}

function readAddress(event: Record<string, unknown>): PostalAddress | null {
  const street = text(event.address);
  const city = text(event.city);
  const state = text(event.state);
  const postalCode = text(event.zip);
  if (!street && !city && !state && !postalCode) return null;
  return { street, city, state, postalCode };
}

function readPoint(event: Record<string, unknown>, agency: Record<string, unknown>): { latitude: number; longitude: number } | null {
  const latitude = numberValue(event.latitude) ?? numberValue(agency.latitude);
  const longitude = numberValue(event.longitude) ?? numberValue(agency.longitude);
  if (latitude === null || longitude === null) return null;
  return { latitude, longitude };
}

function phoneOf(event: Record<string, unknown>, agency: Record<string, unknown>): string | null {
  for (const candidate of [event.agency_phone, agency.phone]) {
    const value = text(candidate);
    if (value && /\d/.test(value)) return value;
  }
  return null;
}

export interface FreshTrakParseStats {
  records: FoodSource[];
  pantryEvents: number;
  skippedMeals: number;
  skippedOutsideCounty: number;
  skippedWithoutCoordinates: number;
}

/**
 * Turn one or more FreshTrak `agencies` payloads into county pantry records.
 * Meal events are omitted. A pantry is kept only when its published coordinates
 * fall inside the county outline. The same event id from overlapping ZIP searches is stored once.
 */
export function parseFreshTrakPayloads(
  payloads: readonly unknown[],
  county: County,
  syncedAt: string,
): FreshTrakParseStats {
  const events = new Map<string, { agency: Record<string, unknown>; event: Record<string, unknown> }>();
  let skippedMeals = 0;

  for (const payload of payloads) {
    if (!payload || typeof payload !== "object" || !Array.isArray((payload as { agencies?: unknown }).agencies)) {
      throw new Error("The Akron-Canton Regional Foodbank finder did not return an agencies list.");
    }
    for (const agencyValue of (payload as { agencies: unknown[] }).agencies) {
      if (!agencyValue || typeof agencyValue !== "object") continue;
      const agency = agencyValue as Record<string, unknown>;
      const eventList = Array.isArray(agency.events) ? agency.events : [];
      for (const eventValue of eventList) {
        if (!eventValue || typeof eventValue !== "object") continue;
        const event = eventValue as Record<string, unknown>;
        const eventName = text(event.name)?.toLowerCase() ?? "";
        if (eventName !== "pantry") {
          if (eventName === "meal") skippedMeals += 1;
          continue;
        }
        const eventId = text(event.id) ?? (numberValue(event.id) === null ? null : String(numberValue(event.id)));
        if (!eventId) continue;
        const existing = events.get(eventId);
        const stops = readStops(event.event_dates);
        const existingStops = existing ? readStops(existing.event.event_dates) : [];
        if (!existing || stops.length >= existingStops.length) {
          events.set(eventId, { agency, event });
        }
      }
    }
  }

  const byAgency = new Map<string, string[]>();
  for (const { agency, event } of events.values()) {
    const agencyId = String(agency.id ?? "");
    const street = text(event.address) ?? "";
    const streets = byAgency.get(agencyId) ?? [];
    streets.push(street);
    byAgency.set(agencyId, streets);
  }

  const records: FoodSource[] = [];
  let skippedOutsideCounty = 0;
  let skippedWithoutCoordinates = 0;

  for (const { agency, event } of events.values()) {
    const point = readPoint(event, agency);
    if (!point) {
      skippedWithoutCoordinates += 1;
      continue;
    }
    if (!countyContains(county.id, point)) {
      skippedOutsideCounty += 1;
      continue;
    }
    const sourceRecordId = String(numberValue(event.id) ?? text(event.id));
    const agencyName = text(event.agency_name) ?? text(agency.name);
    if (!agencyName) continue;
    const street = text(event.address) ?? "";
    const streets = byAgency.get(String(agency.id ?? "")) ?? [];
    const distinctStreets = new Set(streets.map((value) => value.trim()).filter((value) => value.length > 0));
    const name = distinctStreets.size > 1 && street ? `${agencyName} (${street})` : agencyName;
    const details = text(event.event_details);
    const exceptionNote = text(event.exception_note);
    const stops = readStops(event.event_dates);
    records.push({
      id: foodSourceId("feeding-america", sourceRecordId),
      name,
      kind: "pantry",
      countyId: county.id,
      location: point,
      address: readAddress(event),
      phone: phoneOf(event, agency),
      schedule: scheduleFor(details, exceptionNote, stops),
      requirements: requirementsFromPublishedNotes(details, exceptionNote),
      appointmentUrl: bookingUrl(stops),
      websiteUrl: null,
      sourceId: "feeding-america",
      sourceRecordId,
      lastSyncedAt: syncedAt,
    });
  }

  records.sort((left, right) => left.id.localeCompare(right.id));
  return {
    records,
    pantryEvents: events.size,
    skippedMeals,
    skippedOutsideCounty,
    skippedWithoutCoordinates,
  };
}
