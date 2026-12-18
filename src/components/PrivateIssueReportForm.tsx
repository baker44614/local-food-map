import { useState, type FormEvent } from "react";
import { ISSUE_CATEGORY_OPTIONS, PRIVATE_REPORT_REASSURANCE } from "../feedback/copy";
import {
  PrivateIssueReportError,
  submitPrivateIssueReport,
} from "../feedback/submit";
import type { IssueCategory, PrivateIssueReportInput } from "../feedback/types";
import { validatePrivateIssueReport, type IssueReportField } from "../feedback/validate";
import type { FoodSource } from "../types/food-source";

export interface PrivateIssueReportFormProps {
  source: FoodSource;
  onCancel: () => void;
  /** Replaces the default POST. Tests and previews can pass their own sender. */
  submitReport?: (report: PrivateIssueReportInput) => Promise<{ authorityName: string }>;
}

function formDomId(sourceId: string): string {
  return `private-issue-${sourceId.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

/** Private issue form. It does not collect a rating, a star, or a public comment. */
export function PrivateIssueReportForm({
  source,
  onCancel,
  submitReport = submitPrivateIssueReport,
}: PrivateIssueReportFormProps) {
  const formId = formDomId(source.id);
  const [category, setCategory] = useState<IssueCategory | "">("");
  const [details, setDetails] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<IssueReportField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [authorityName, setAuthorityName] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validatePrivateIssueReport({
      foodSourceId: source.id,
      foodSourceName: source.name,
      countyId: source.countyId,
      sourceId: source.sourceId,
      category,
      details,
      reporterContact,
    });
    if (!validation.ok) {
      setFieldErrors(validation.fields);
      setFormError(validation.error);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const result = await submitReport(validation.value);
      setAuthorityName(result.authorityName);
    } catch (error) {
      if (error instanceof PrivateIssueReportError) {
        setFormError(error.message);
        setFieldErrors(error.fields);
      } else {
        setFormError("The report could not be sent. It was not posted publicly.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authorityName) {
    return (
      <p role="status" className="private-issue-report">
        Your report was sent privately to {authorityName}. It is never posted publicly.
      </p>
    );
  }

  return (
    <form
      className="private-issue-report"
      aria-label="Private issue report"
      aria-describedby={`${formId}-reassurance`}
      onSubmit={onSubmit}
      noValidate
    >
      <p id={`${formId}-reassurance`} className="reassurance">
        {PRIVATE_REPORT_REASSURANCE}
      </p>
      {formError ? (
        <p role="alert" className="error">
          {formError}
        </p>
      ) : null}
      <label htmlFor={`${formId}-category`}>
        Issue type
        <select
          id={`${formId}-category`}
          name="category"
          value={category}
          onChange={(event) => setCategory(event.target.value as IssueCategory | "")}
        >
          <option value="">Select an issue type</option>
          {ISSUE_CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {fieldErrors.category ? (
        <p role="alert" className="error">
          {fieldErrors.category}
        </p>
      ) : null}
      <label htmlFor={`${formId}-details`}>
        Details <span className="optional">(optional)</span>
        <textarea
          id={`${formId}-details`}
          name="details"
          value={details}
          maxLength={2000}
          rows={4}
          onChange={(event) => setDetails(event.target.value)}
        />
      </label>
      {fieldErrors.details ? (
        <p role="alert" className="error">
          {fieldErrors.details}
        </p>
      ) : null}
      <label htmlFor={`${formId}-contact`}>
        Your contact information <span className="optional">(optional)</span>
        <input
          id={`${formId}-contact`}
          name="reporterContact"
          type="text"
          value={reporterContact}
          maxLength={200}
          autoComplete="on"
          onChange={(event) => setReporterContact(event.target.value)}
        />
      </label>
      <p className="optional-note">
        Optional. Add a phone number or email only if the overseeing authority may contact you.
        It is included only in the private report and is not shown on the map.
      </p>
      {fieldErrors.reporterContact ? (
        <p role="alert" className="error">
          {fieldErrors.reporterContact}
        </p>
      ) : null}
      <div className="actions">
        <button type="submit" disabled={submitting}>
          {submitting ? "Sending privately…" : "Send private report"}
        </button>
        <button type="button" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
      </div>
    </form>
  );
}
