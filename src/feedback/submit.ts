import type { PrivateIssueReportInput } from "./types";
import { ISSUE_REPORT_FIELDS, type IssueReportField } from "./validate";

export interface PrivateIssueReportAccepted {
  ok: true;
  authorityName: string;
}

export class PrivateIssueReportError extends Error {
  readonly fields: Partial<Record<IssueReportField, string>>;

  constructor(message: string, fields: Partial<Record<IssueReportField, string>> = {}) {
    super(message);
    this.name = "PrivateIssueReportError";
    this.fields = fields;
  }
}

function readFields(value: unknown): Partial<Record<IssueReportField, string>> {
  if (!value || typeof value !== "object") return {};
  const record = value as Record<string, unknown>;
  const fields: Partial<Record<IssueReportField, string>> = {};
  for (const key of ISSUE_REPORT_FIELDS) {
    const entry = record[key];
    if (typeof entry === "string") fields[key] = entry;
  }
  return fields;
}

/** POST a validated report. The response does not include the report text. */
export async function submitPrivateIssueReport(
  report: PrivateIssueReportInput,
  fetchImpl: typeof fetch = fetch,
): Promise<PrivateIssueReportAccepted> {
  let response: Response;
  try {
    response = await fetchImpl("/api/feedback", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(report),
    });
  } catch {
    throw new PrivateIssueReportError(
      "The report could not be sent. It was not posted publicly.",
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (
    response.ok &&
    payload !== null &&
    typeof payload === "object" &&
    "ok" in payload &&
    payload.ok === true &&
    "authorityName" in payload &&
    typeof payload.authorityName === "string"
  ) {
    return { ok: true, authorityName: payload.authorityName };
  }

  const error =
    payload !== null &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof payload.error === "string"
      ? payload.error
      : "The report could not be sent. It was not posted publicly.";
  const fields =
    payload !== null && typeof payload === "object" && "fields" in payload
      ? readFields(payload.fields)
      : {};
  throw new PrivateIssueReportError(error, fields);
}
