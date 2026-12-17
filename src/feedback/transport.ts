import * as nodemailer from "nodemailer";
import { blankToNull, readMailbox } from "./mailbox";
import type { PrivateFeedbackPayload } from "./types";

/**
 * Sends one private report to an overseer.
 * Implementations must not keep a public copy of the report.
 */
export interface FeedbackDeliveryTransport {
  deliver(payload: PrivateFeedbackPayload): Promise<void>;
}

export interface FeedbackMailSettings {
  fromAddress: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string | null;
  smtpPassword: string | null;
}

export interface OutboundMailMessage {
  from: string;
  to: string;
  subject: string;
  text: string;
}

export interface OutboundMail {
  send(message: OutboundMailMessage): Promise<void>;
}

export class FeedbackTransportError extends Error {
  readonly code: "not_configured" | "delivery_failed";

  constructor(code: "not_configured" | "delivery_failed", message: string) {
    super(message);
    this.name = "FeedbackTransportError";
    this.code = code;
  }
}

/**
 * SMTP settings from the environment. Nothing is assumed when a value is missing.
 * Set both `FEEDBACK_SMTP_USER` and `FEEDBACK_SMTP_PASSWORD`, or neither.
 */
export function readFeedbackMailSettings(
  env: Readonly<Record<string, string | undefined>>,
): FeedbackMailSettings | null {
  const fromAddress = readMailbox(env.FEEDBACK_FROM_ADDRESS);
  const smtpHost = blankToNull(env.FEEDBACK_SMTP_HOST);
  const portText = blankToNull(env.FEEDBACK_SMTP_PORT);
  const smtpUser = blankToNull(env.FEEDBACK_SMTP_USER);
  const smtpPassword = blankToNull(env.FEEDBACK_SMTP_PASSWORD);
  if (!fromAddress || !smtpHost || !portText) return null;
  if (/\s/.test(smtpHost)) return null;
  const authPairIsComplete = (smtpUser === null && smtpPassword === null) || (smtpUser !== null && smtpPassword !== null);
  if (!authPairIsComplete) return null;
  if (!/^\d+$/.test(portText)) return null;
  const smtpPort = Number(portText);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) return null;
  return {
    fromAddress,
    smtpHost,
    smtpPort,
    smtpUser,
    smtpPassword,
  };
}

function connectWithNodemailer(settings: FeedbackMailSettings): OutboundMail {
  const transporter = nodemailer.createTransport({
    host: settings.smtpHost,
    port: settings.smtpPort,
    secure: settings.smtpPort === 465,
    auth:
      settings.smtpUser !== null && settings.smtpPassword !== null
        ? { user: settings.smtpUser, pass: settings.smtpPassword }
        : undefined,
  });
  return {
    async send(message) {
      await transporter.sendMail(message);
    },
  };
}

/**
 * Deliver through SMTP using settings from `env`.
 * `connect` is the socket factory. Tests pass a fake. The default factory uses nodemailer.
 */
export function createSmtpFeedbackTransport(
  env: Readonly<Record<string, string | undefined>>,
  connect: (settings: FeedbackMailSettings) => OutboundMail = connectWithNodemailer,
): FeedbackDeliveryTransport {
  return {
    async deliver(payload) {
      const settings = readFeedbackMailSettings(env);
      if (!settings) {
        throw new FeedbackTransportError(
          "not_configured",
          "Mail transport settings are incomplete.",
        );
      }
      if (!readMailbox(payload.to)) {
        throw new FeedbackTransportError("delivery_failed", "Recipient is not a mailbox.");
      }
      let mail: OutboundMail;
      try {
        mail = connect(settings);
      } catch {
        throw new FeedbackTransportError("delivery_failed", "Outbound mail could not be opened.");
      }
      try {
        await mail.send({
          from: settings.fromAddress,
          to: payload.to,
          subject: payload.subject,
          text: payload.text,
        });
      } catch (error) {
        if (error instanceof FeedbackTransportError) throw error;
        throw new FeedbackTransportError("delivery_failed", "Outbound mail was rejected.");
      }
    },
  };
}
