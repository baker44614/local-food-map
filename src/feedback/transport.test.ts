import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createSmtpFeedbackTransport,
  FeedbackTransportError,
  readFeedbackMailSettings,
  type FeedbackMailSettings,
  type OutboundMailMessage,
} from "./transport";
import type { PrivateFeedbackPayload } from "./types";

const settingsEnv = {
  FEEDBACK_FROM_ADDRESS: "map@example.com",
  FEEDBACK_SMTP_HOST: "smtp.example.com",
  FEEDBACK_SMTP_PORT: "587",
  FEEDBACK_SMTP_USER: "map-user",
  FEEDBACK_SMTP_PASSWORD: "map-secret",
};

function payload(): PrivateFeedbackPayload {
  return {
    to: "desk@example.com",
    subject: "Private issue report: North Pantry",
    text: "Door was locked at the posted hour.",
    authorityId: "akron-canton-regional-foodbank",
    authorityName: "Akron-Canton Regional Foodbank",
    report: {
      foodSourceId: "feeding-america:site-1",
      foodSourceName: "North Pantry",
      countyId: "39151",
      sourceId: "feeding-america",
      category: "other",
      details: "Door was locked at the posted hour.",
      reporterContact: null,
      submittedAt: "2026-12-17T15:00:00.000Z",
    },
  };
}

describe("feedback mail transport", () => {
  it("reads SMTP settings only when the required values are present", () => {
    const settings = readFeedbackMailSettings(settingsEnv);
    assert.deepEqual(settings, {
      fromAddress: "map@example.com",
      smtpHost: "smtp.example.com",
      smtpPort: 587,
      smtpUser: "map-user",
      smtpPassword: "map-secret",
    });

    const { FEEDBACK_SMTP_USER: _user, FEEDBACK_SMTP_PASSWORD: _password, ...withoutAuth } =
      settingsEnv;
    const openRelay = readFeedbackMailSettings(withoutAuth);
    assert.equal(openRelay?.smtpUser, null);
    assert.equal(openRelay?.smtpPassword, null);

    assert.equal(readFeedbackMailSettings({}), null);
    assert.equal(readFeedbackMailSettings({ ...settingsEnv, FEEDBACK_SMTP_HOST: "" }), null);
    assert.equal(readFeedbackMailSettings({ ...settingsEnv, FEEDBACK_SMTP_PORT: "0" }), null);
    assert.equal(readFeedbackMailSettings({ ...settingsEnv, FEEDBACK_SMTP_PORT: "abc" }), null);
    assert.equal(
      readFeedbackMailSettings({ ...settingsEnv, FEEDBACK_FROM_ADDRESS: "not-a-mailbox" }),
      null,
    );
    assert.equal(
      readFeedbackMailSettings({ ...settingsEnv, FEEDBACK_SMTP_USER: "map-user", FEEDBACK_SMTP_PASSWORD: "" }),
      null,
    );
    assert.equal(
      readFeedbackMailSettings({ ...settingsEnv, FEEDBACK_SMTP_HOST: "smtp.example.com extra" }),
      null,
    );
  });

  it("does not open a connection when mail settings are incomplete", async () => {
    let connections = 0;
    const transport = createSmtpFeedbackTransport({}, () => {
      connections += 1;
      throw new Error("should not connect");
    });
    await assert.rejects(
      () => transport.deliver(payload()),
      (error: unknown) => error instanceof FeedbackTransportError && error.code === "not_configured",
    );
    assert.equal(connections, 0);
  });

  it("delivers the private payload through the bound sender", async () => {
    const sent: OutboundMailMessage[] = [];
    let seen: FeedbackMailSettings | undefined;
    const transport = createSmtpFeedbackTransport(settingsEnv, (settings) => {
      seen = settings;
      return {
        async send(message) {
          sent.push(message);
        },
      };
    });
    await transport.deliver(payload());
    assert.equal(seen?.smtpHost, "smtp.example.com");
    assert.equal(seen?.smtpPassword, "map-secret");
    assert.deepEqual(sent, [
      {
        from: "map@example.com",
        to: "desk@example.com",
        subject: "Private issue report: North Pantry",
        text: "Door was locked at the posted hour.",
      },
    ]);
  });

  it("hides sender failures from the payload", async () => {
    const transport = createSmtpFeedbackTransport(settingsEnv, () => ({
      async send() {
        throw new Error("Door was locked at the posted hour.");
      },
    }));
    await assert.rejects(
      () => transport.deliver(payload()),
      (error: unknown) => {
        assert.ok(error instanceof FeedbackTransportError);
        assert.equal(error.code, "delivery_failed");
        assert.equal(error.message.includes("Door was locked"), false);
        return true;
      },
    );
  });
});
