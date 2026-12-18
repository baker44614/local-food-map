import { resolveFeedbackAuthority, resolveRecipientAddress } from "./authorities";
import {
  AUTHORITY_NOT_ROUTED,
  MAIL_TRANSPORT_NOT_CONFIGURED,
  MAILBOX_NOT_CONFIGURED,
  REPORT_NOT_DELIVERED,
} from "./copy";
import { formatPrivateFeedbackPayload } from "./format-message";
import { FeedbackTransportError, type FeedbackDeliveryTransport } from "./transport";
import type { IssueReportField } from "./validate";
import { validatePrivateIssueReport } from "./validate";

export interface PrivateFeedbackRequest {
  method: string;
  body: unknown;
}

export type FeedbackResponseBody =
  | { ok: true; authorityName: string }
  | { ok: false; error: string; fields?: Partial<Record<IssueReportField, string>> };

export interface FeedbackHttpResult {
  status: number;
  headers: Record<string, string>;
  body: FeedbackResponseBody;
}

export interface HandlePrivateFeedbackOptions {
  env: Readonly<Record<string, string | undefined>>;
  transport: FeedbackDeliveryTransport;
  now?: () => Date;
}

function json(
  status: number,
  body: FeedbackResponseBody,
  extraHeaders: Record<string, string> = {},
): FeedbackHttpResult {
  return {
    status,
    headers: { "cache-control": "no-store", ...extraHeaders },
    body,
  };
}

/**
 * `POST /api/feedback`.
 * Validates the body, routes it to the overseeing authority, and delivers it.
 * There is no read method and no report store. A failed delivery keeps nothing.
 */
export async function handlePrivateFeedbackRequest(
  request: PrivateFeedbackRequest,
  options: HandlePrivateFeedbackOptions,
): Promise<FeedbackHttpResult> {
  if (request.method.toUpperCase() !== "POST") {
    return json(
      405,
      {
        ok: false,
        error: "Issue reports are sent with POST. Nothing was posted publicly.",
      },
      { allow: "POST" },
    );
  }

  const validation = validatePrivateIssueReport(request.body);
  if (!validation.ok) {
    return json(400, {
      ok: false,
      error: validation.error,
      fields: validation.fields,
    });
  }

  const authority = resolveFeedbackAuthority({
    sourceId: validation.value.sourceId,
    countyId: validation.value.countyId,
  });
  if (!authority) {
    return json(422, { ok: false, error: AUTHORITY_NOT_ROUTED });
  }

  const to = resolveRecipientAddress(authority, options.env);
  if (!to) {
    return json(503, { ok: false, error: MAILBOX_NOT_CONFIGURED });
  }

  const submittedAt = (options.now ?? (() => new Date()))().toISOString();
  const payload = formatPrivateFeedbackPayload({
    report: { ...validation.value, submittedAt },
    authority,
    to,
  });

  try {
    await options.transport.deliver(payload);
  } catch (error) {
    if (error instanceof FeedbackTransportError && error.code === "not_configured") {
      return json(503, { ok: false, error: MAIL_TRANSPORT_NOT_CONFIGURED });
    }
    return json(502, { ok: false, error: REPORT_NOT_DELIVERED });
  }

  return json(202, { ok: true, authorityName: payload.authorityName });
}
