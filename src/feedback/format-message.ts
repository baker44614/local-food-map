import { countyLabel, getCounty } from "../config/counties";
import { getAdapter } from "../sources/registry";
import { ISSUE_CATEGORY_LABELS, PRIVATE_REPORT_REASSURANCE } from "./copy";
import type { FeedbackAuthority, PrivateFeedbackPayload, PrivateIssueReport } from "./types";

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

/** Plain-text message for the overseeing authority. The browser never receives this. */
export function formatPrivateFeedbackPayload(input: {
  report: PrivateIssueReport;
  authority: FeedbackAuthority;
  to: string;
}): PrivateFeedbackPayload {
  const county = getCounty(input.report.countyId);
  const countyName = county ? countyLabel(county) : input.report.countyId;
  const sourceName = getAdapter(input.report.sourceId)?.name ?? input.report.sourceId;
  const categoryLabel = ISSUE_CATEGORY_LABELS[input.report.category];
  const lines = [
    PRIVATE_REPORT_REASSURANCE,
    "",
    "This message is for the overseeing authority only. Do not publish it.",
    "",
    `Authority: ${input.authority.name}`,
    `Authority role: ${input.authority.role}`,
    `Listing: ${oneLine(input.report.foodSourceName)}`,
    `Listing id: ${input.report.foodSourceId}`,
    `County: ${countyName}`,
    `Data source: ${sourceName} (${input.report.sourceId})`,
    `Issue type: ${categoryLabel}`,
    `Details: ${input.report.details ?? "(none provided)"}`,
    `Reporter contact: ${input.report.reporterContact ?? "(not provided)"}`,
    `Submitted at: ${input.report.submittedAt}`,
  ];

  return {
    to: input.to,
    subject: `Private issue report: ${oneLine(input.report.foodSourceName)}`,
    text: lines.join("\n"),
    authorityId: input.authority.id,
    authorityName: input.authority.name,
    report: input.report,
  };
}
