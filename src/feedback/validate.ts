import { getCounty } from "../config/counties";
import { DATA_SOURCE_IDS, type DataSourceId } from "../types/food-source";
import { PUBLIC_REVIEW_REJECTED, REPORT_NEEDS_CORRECTION } from "./copy";
import {
  FOOD_SOURCE_NAME_MAX_LENGTH,
  FOOD_SOURCE_RECORD_ID_MAX_LENGTH,
  ISSUE_CATEGORIES,
  ISSUE_DETAILS_MAX_LENGTH,
  REPORTER_CONTACT_MAX_LENGTH,
  type IssueCategory,
  type PrivateIssueReportInput,
} from "./types";

export const ISSUE_REPORT_FIELDS = [
  "foodSourceId",
  "foodSourceName",
  "countyId",
  "sourceId",
  "category",
  "details",
  "reporterContact",
  "form",
] as const;

export type IssueReportField = (typeof ISSUE_REPORT_FIELDS)[number];

const ALLOWED_KEYS = new Set<string>([
  "foodSourceId",
  "foodSourceName",
  "countyId",
  "sourceId",
  "category",
  "details",
  "reporterContact",
]);

/** Keys that would turn this endpoint into a public review or rating API. */
const PUBLIC_REVIEW_KEYS = new Set([
  "rating",
  "stars",
  "starrating",
  "score",
  "review",
  "reviews",
  "public",
  "publish",
  "published",
  "comment",
  "comments",
]);

export type PrivateIssueReportValidation =
  | { ok: true; value: PrivateIssueReportInput }
  | { ok: false; error: string; fields: Partial<Record<IssueReportField, string>> };

function fail(
  error: string,
  fields: Partial<Record<IssueReportField, string>>,
): PrivateIssueReportValidation {
  return { ok: false, error, fields };
}

function isDataSourceId(value: unknown): value is DataSourceId {
  return typeof value === "string" && (DATA_SOURCE_IDS as readonly string[]).includes(value);
}

function isIssueCategory(value: unknown): value is IssueCategory {
  return typeof value === "string" && (ISSUE_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Shared checks for the form and for `POST /api/feedback`.
 * Unknown review fields are rejected. Blank optional text becomes null.
 */
export function validatePrivateIssueReport(input: unknown): PrivateIssueReportValidation {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return fail("The report could not be read. Nothing was posted publicly.", {
      form: "The report could not be read.",
    });
  }

  const record = input as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.some((key) => PUBLIC_REVIEW_KEYS.has(key.toLowerCase()))) {
    return fail(PUBLIC_REVIEW_REJECTED, { form: "Public ratings and comments are not accepted." });
  }
  if (keys.some((key) => !ALLOWED_KEYS.has(key))) {
    return fail("The report has fields this form does not send. Nothing was posted publicly.", {
      form: "The report has fields this form does not send.",
    });
  }

  const fields: Partial<Record<IssueReportField, string>> = {};

  const sourceId = isDataSourceId(record.sourceId) ? record.sourceId : null;
  if (!sourceId) {
    fields.sourceId = "The data source is missing.";
  }

  let foodSourceId: string | null = null;
  if (typeof record.foodSourceId !== "string" || record.foodSourceId.trim() === "") {
    fields.foodSourceId = "The listing id is missing.";
  } else if (sourceId) {
    const id = record.foodSourceId.trim();
    const prefix = `${sourceId}:`;
    const recordId = id.startsWith(prefix) ? id.slice(prefix.length) : "";
    if (
      !id.startsWith(prefix) ||
      recordId.length === 0 ||
      recordId.length > FOOD_SOURCE_RECORD_ID_MAX_LENGTH ||
      /\s/.test(recordId)
    ) {
      fields.foodSourceId = "The listing id does not match the data source.";
    } else {
      foodSourceId = id;
    }
  }

  let foodSourceName: string | null = null;
  if (typeof record.foodSourceName !== "string") {
    fields.foodSourceName = "The listing name is missing.";
  } else {
    foodSourceName = record.foodSourceName.trim().replace(/[\r\n]+/g, " ");
    if (foodSourceName.length === 0) {
      fields.foodSourceName = "The listing name is missing.";
      foodSourceName = null;
    } else if (foodSourceName.length > FOOD_SOURCE_NAME_MAX_LENGTH) {
      fields.foodSourceName = `The listing name must be ${FOOD_SOURCE_NAME_MAX_LENGTH} characters or fewer.`;
      foodSourceName = null;
    }
  }

  let countyId: string | null = null;
  if (typeof record.countyId !== "string" || record.countyId.trim() === "") {
    fields.countyId = "The county is missing.";
  } else if (!getCounty(record.countyId.trim())) {
    fields.countyId = "The county is not part of this map.";
  } else {
    countyId = record.countyId.trim();
  }

  const category = isIssueCategory(record.category) ? record.category : null;
  if (!category) {
    fields.category = "Choose an issue type.";
  }

  const details = optionalText(
    record.details,
    ISSUE_DETAILS_MAX_LENGTH,
    "Details",
    "details",
    fields,
  );
  const reporterContact = optionalText(
    record.reporterContact,
    REPORTER_CONTACT_MAX_LENGTH,
    "Contact information",
    "reporterContact",
    fields,
  );

  if (
    !sourceId ||
    !foodSourceId ||
    !foodSourceName ||
    !countyId ||
    !category ||
    details === undefined ||
    reporterContact === undefined
  ) {
    return fail(REPORT_NEEDS_CORRECTION, fields);
  }

  return {
    ok: true,
    value: {
      foodSourceId,
      foodSourceName,
      countyId,
      sourceId,
      category,
      details,
      reporterContact,
    },
  };
}

/**
 * Returns the trimmed text, null when the field was left blank, or undefined when invalid.
 * Omitted and null fields count as blank.
 */
function optionalText(
  value: unknown,
  maxLength: number,
  label: string,
  field: IssueReportField,
  fields: Partial<Record<IssueReportField, string>>,
): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    fields[field] = `${label} must be text.`;
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > maxLength) {
    fields[field] = `${label} must be ${maxLength} characters or fewer.`;
    return undefined;
  }
  return trimmed;
}
