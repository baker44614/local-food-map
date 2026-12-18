import { ISSUE_CATEGORIES, type IssueCategory } from "./types";

/** Shown on the form and copied into the private message. */
export const PRIVATE_REPORT_REASSURANCE =
  "This report is sent privately to the food bank or other authority that oversees this listing. It is never posted publicly.";

export const ISSUE_CATEGORY_LABELS = {
  wrong_hours_or_unexpected_closure: "Wrong hours or closed unexpectedly",
  unlisted_requirements: "Unlisted requirements",
  unsafe_or_poor_food_quality: "Unsafe or poor food quality",
  accessibility_or_logistics: "Accessibility or logistics issue",
  other: "Other",
} as const satisfies Record<IssueCategory, string>;

export const ISSUE_CATEGORY_OPTIONS: readonly { value: IssueCategory; label: string }[] =
  ISSUE_CATEGORIES.map((value) => ({ value, label: ISSUE_CATEGORY_LABELS[value] }));

export const MAILBOX_NOT_CONFIGURED =
  "The overseeing authority's mailbox is not configured. The report was not sent. It was not saved and it was not posted publicly.";

export const MAIL_TRANSPORT_NOT_CONFIGURED =
  "Outbound mail is not configured. The report was not sent. It was not saved and it was not posted publicly.";

export const REPORT_NOT_DELIVERED =
  "The report could not be delivered. It was not saved and it was not posted publicly.";

export const AUTHORITY_NOT_ROUTED =
  "This listing is not routed to an overseeing authority. The report was not sent. It was not saved and it was not posted publicly.";

export const REPORT_NEEDS_CORRECTION =
  "The report needs a correction before it can be sent. Nothing was posted publicly.";

export const PUBLIC_REVIEW_REJECTED =
  "Public ratings and comments are not accepted. Nothing was posted publicly.";
