import { useState } from "react";
import { requirementLines, toTelHref, isHttpUrl } from "../format/contact";
import { formatHoursWindow } from "../format/schedule";
import type { FoodSource } from "../types/food-source";
import { PrivateIssueReportForm } from "./PrivateIssueReportForm";

export interface PantryDetailCardProps {
  source: FoodSource;
  onClose: () => void;
}

function addressLine(source: FoodSource): string | null {
  if (!source.address) return null;
  const parts = [
    source.address.street,
    source.address.city,
    source.address.state,
    source.address.postalCode,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : null;
}

/** Expanded card for the pin the user clicked. */
export function PantryDetailCard({ source, onClose }: PantryDetailCardProps) {
  const [reporting, setReporting] = useState(false);
  const phoneHref = source.phone ? toTelHref(source.phone) : null;
  const requirements = requirementLines(source.requirements);
  const appointment =
    source.appointmentUrl && isHttpUrl(source.appointmentUrl) ? source.appointmentUrl : null;
  const website = source.websiteUrl && isHttpUrl(source.websiteUrl) ? source.websiteUrl : null;
  const address = addressLine(source);

  return (
    <article className="pantry-detail" id="pantry-detail" tabIndex={-1} aria-label={source.name}>
      <header>
        <h2>{source.name}</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      {address ? <p>{address}</p> : null}
      <section>
        <h3>Date and hours</h3>
        {source.schedule.length === 0 ? (
          <p>Hours were not published by the source.</p>
        ) : (
          <ul>
            {source.schedule.map((window, index) => (
              <li key={`${source.id}-hours-${index}`}>{formatHoursWindow(window)}</li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>Requirements</h3>
        {requirements.length === 0 ? (
          <p>
            No requirements were published by the source.
            {website ? " Check the pantry website for current requirements and details." : ""}
          </p>
        ) : (
          <dl>
            {requirements.map((line) => (
              <div key={line.label}>
                <dt>{line.label}</dt>
                <dd>{line.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      <section>
        <h3>Phone</h3>
        {source.phone && phoneHref ? (
          <a href={phoneHref}>{source.phone}</a>
        ) : (
          <p>No phone number was published by the source.</p>
        )}
      </section>
      {website ? (
        <p>
          <a href={website} target="_blank" rel="noopener noreferrer">
            Website
          </a>
        </p>
      ) : null}
      {appointment ? (
        <p>
          <a href={appointment} target="_blank" rel="noopener noreferrer">
            Book an appointment
          </a>
        </p>
      ) : null}
      <p>Last synced {source.lastSyncedAt}</p>
      {reporting ? (
        <PrivateIssueReportForm source={source} onCancel={() => setReporting(false)} />
      ) : (
        <p className="report-issue-trigger">
          <button type="button" onClick={() => setReporting(true)}>
            Report an issue
          </button>
        </p>
      )}
    </article>
  );
}
