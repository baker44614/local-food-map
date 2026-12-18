import type { DataSourceId } from "../types/food-source";

/**
 * Private issue categories. These are operational problems for an overseer,
 * not public ratings or reviews.
 */
export const ISSUE_CATEGORIES = [
  "wrong_hours_or_unexpected_closure",
  "unlisted_requirements",
  "unsafe_or_poor_food_quality",
  "accessibility_or_logistics",
  "other",
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

/** Organization that receives a private report for a listing. */
export interface FeedbackAuthority {
  id: string;
  name: string;
  /** Why this authority receives the report. Included in the private message. */
  role: string;
  /**
   * Environment variable that holds the recipient mailbox.
   * The address itself is never stored in the repository.
   */
  emailEnvVar: string;
}

/**
 * Fields the form and `POST /api/feedback` accept.
 * `details` and `reporterContact` are null when the person left them blank.
 */
export interface PrivateIssueReportInput {
  foodSourceId: string;
  foodSourceName: string;
  countyId: string;
  sourceId: DataSourceId;
  category: IssueCategory;
  details: string | null;
  reporterContact: string | null;
}

/** A validated report plus the server timestamp. This value is not kept in a store. */
export interface PrivateIssueReport extends PrivateIssueReportInput {
  /** ISO-8601 time the handler accepted the report. */
  submittedAt: string;
}

/** Private email handed to a delivery transport. Not returned to the browser. */
export interface PrivateFeedbackPayload {
  to: string;
  subject: string;
  text: string;
  authorityId: string;
  authorityName: string;
  report: PrivateIssueReport;
}

export const ISSUE_DETAILS_MAX_LENGTH = 2000;
export const REPORTER_CONTACT_MAX_LENGTH = 200;
export const FOOD_SOURCE_NAME_MAX_LENGTH = 200;
export const FOOD_SOURCE_RECORD_ID_MAX_LENGTH = 200;
