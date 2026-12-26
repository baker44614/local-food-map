import type { SourceAdapter } from "../sources/adapter";
import type { County } from "../config/counties";
import {
  foodSourceId,
  type AccessRequirements,
  type FoodSource,
  type HoursWindow,
  type PostalAddress,
} from "../types/food-source";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const ZIP_PATTERN = /^\d{5}(?:-\d{4})?$/;

export interface ValidatedBatch {
  accepted: FoodSource[];
  errors: string[];
}

function blankToNull(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeRequirements(requirements: AccessRequirements): AccessRequirements {
  return {
    residency: blankToNull(requirements.residency),
    zipCodes: requirements.zipCodes.map((zip) => zip.trim()),
    requiresChurchService: requirements.requiresChurchService,
    idNotes: blankToNull(requirements.idNotes),
    letterOfProxyNotes: blankToNull(requirements.letterOfProxyNotes),
    otherNotes: blankToNull(requirements.otherNotes),
  };
}

function sanitizeAddress(address: PostalAddress | null): PostalAddress | null {
  if (!address) return null;
  return {
    street: blankToNull(address.street),
    city: blankToNull(address.city),
    state: blankToNull(address.state),
    postalCode: blankToNull(address.postalCode),
  };
}

function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function checkWindow(window: HoursWindow, recordId: string, index: number): string[] {
  const errors: string[] = [];
  const where = `${recordId} schedule[${index}]`;
  if (window.date !== null && !isValidDate(window.date)) {
    errors.push(`${where} has an invalid date.`);
  }
  if (window.date !== null && window.daysOfWeek.length > 0) {
    errors.push(`${where} sets both a date and weekdays.`);
  }
  for (const day of window.daysOfWeek) {
    if (!Number.isInteger(day) || day < 0 || day > 6) {
      errors.push(`${where} has a weekday outside Sunday–Saturday.`);
    }
  }
  if (window.opensAt !== null && !CLOCK_PATTERN.test(window.opensAt)) {
    errors.push(`${where} has an invalid opening time.`);
  }
  if (window.closesAt !== null && !CLOCK_PATTERN.test(window.closesAt)) {
    errors.push(`${where} has an invalid closing time.`);
  }
  const hasClock = window.opensAt !== null || window.closesAt !== null;
  if (hasClock && (window.opensAt === null || window.closesAt === null)) {
    errors.push(`${where} needs both an opening and a closing time.`);
  }
  const hasWhen = window.date !== null || window.daysOfWeek.length > 0;
  const hasDetail = hasClock || blankToNull(window.label) !== null;
  if (!hasWhen && !hasDetail) {
    errors.push(`${where} is empty.`);
  }
  return errors;
}

function isFiniteCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Accept a batch only when every record belongs to this county and adapter.
 * One bad record fails the batch so a partial feed cannot replace a good snapshot.
 */
export function validateFoodSourceBatch(
  county: County,
  adapter: SourceAdapter,
  records: readonly FoodSource[],
  syncedAt: string,
): ValidatedBatch {
  const errors: string[] = [];
  const seen = new Set<string>();
  const accepted: FoodSource[] = [];

  for (const record of records) {
    const recordErrors: string[] = [];
    const label = record.sourceRecordId || record.id || record.name || "record";

    if (record.countyId !== county.id) {
      recordErrors.push(
        `${label} is for county ${record.countyId || "(blank)"}, expected ${county.id}.`,
      );
    }
    if (record.sourceId !== adapter.id) {
      recordErrors.push(`${label} uses source ${record.sourceId}, expected ${adapter.id}.`);
    }
    if (!adapter.kinds.includes(record.kind)) {
      recordErrors.push(`${label} uses kind ${record.kind}, which ${adapter.id} does not publish.`);
    }
    if (!record.sourceRecordId.trim()) {
      recordErrors.push(`${label} is missing a source record id.`);
    }
    const expectedId = foodSourceId(adapter.id, record.sourceRecordId);
    if (record.id !== expectedId) {
      recordErrors.push(`${label} must use id ${expectedId}.`);
    }
    if (seen.has(record.sourceRecordId)) {
      recordErrors.push(`${label} duplicates source record id ${record.sourceRecordId}.`);
    }
    seen.add(record.sourceRecordId);
    if (!record.name.trim()) {
      recordErrors.push(`${label} is missing a name.`);
    }
    if (!isFiniteCoordinate(record.location.latitude, record.location.longitude)) {
      recordErrors.push(`${label} has coordinates outside the valid range.`);
    }
    if (record.phone !== null && !/\d/.test(record.phone)) {
      recordErrors.push(`${label} has a phone number with no digits.`);
    }
    if (record.appointmentUrl !== null) {
      try {
        const url = new URL(record.appointmentUrl);
        if (url.protocol !== "https:" && url.protocol !== "http:") {
          recordErrors.push(`${label} has an appointment link that is not http(s).`);
        }
      } catch {
        recordErrors.push(`${label} has an appointment link that is not a URL.`);
      }
    }
    if (record.websiteUrl !== null && record.websiteUrl !== undefined) {
      try {
        const url = new URL(record.websiteUrl);
        if (url.protocol !== "https:" && url.protocol !== "http:") {
          recordErrors.push(`${label} has a website link that is not http(s).`);
        }
      } catch {
        recordErrors.push(`${label} has a website link that is not a URL.`);
      }
    }
    record.requirements.zipCodes.forEach((zip) => {
      if (!ZIP_PATTERN.test(zip.trim())) {
        recordErrors.push(`${label} has a ZIP code that is not 5 digits.`);
      }
    });
    record.schedule.forEach((window, index) => {
      recordErrors.push(...checkWindow(window, label, index));
    });

    if (recordErrors.length > 0) {
      errors.push(...recordErrors);
      continue;
    }

    accepted.push({
      ...record,
      name: record.name.trim(),
      phone: blankToNull(record.phone),
      address: sanitizeAddress(record.address),
      requirements: sanitizeRequirements(record.requirements),
      websiteUrl: record.websiteUrl ?? null,
      schedule: record.schedule.map((window) => ({
        ...window,
        label: blankToNull(window.label),
      })),
      lastSyncedAt: syncedAt,
    });
  }

  return { accepted, errors };
}
