import type { IncomingMessage, ServerResponse } from "node:http";
import type { Connect, Plugin } from "vite";
import { loadEnv } from "vite";
import {
  handlePrivateFeedbackRequest,
  type FeedbackResponseBody,
} from "../feedback/handle-feedback";
import { createSmtpFeedbackTransport } from "../feedback/transport";

const MAX_BODY_BYTES = 16_384;

function writeJson(
  res: ServerResponse,
  status: number,
  body: FeedbackResponseBody,
  headers: Record<string, string>,
): void {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  for (const [name, value] of Object.entries(headers)) {
    res.setHeader(name, value);
  }
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("too_large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function feedbackEnv(mode: string, root: string): Readonly<Record<string, string | undefined>> {
  const fromFile = loadEnv(mode, root, "FEEDBACK_");
  return { ...fromFile, ...process.env };
}

function attach(
  middlewares: Connect.Server,
  env: Readonly<Record<string, string | undefined>>,
): void {
  const transport = createSmtpFeedbackTransport(env);
  middlewares.use((req, res, next) => {
    const path = req.url?.split("?")[0];
    if (path !== "/api/feedback") {
      next();
      return;
    }

    void (async () => {
      const method = req.method ?? "GET";
      if (method.toUpperCase() !== "POST") {
        const result = await handlePrivateFeedbackRequest({ method, body: undefined }, { env, transport });
        writeJson(res, result.status, result.body, result.headers);
        return;
      }

      const contentType = req.headers["content-type"] ?? "";
      if (!contentType.includes("application/json")) {
        writeJson(
          res,
          400,
          { ok: false, error: "The report could not be read. Nothing was posted publicly." },
          { "cache-control": "no-store" },
        );
        return;
      }

      let raw: string;
      try {
        raw = await readBody(req);
      } catch {
        writeJson(
          res,
          413,
          {
            ok: false,
            error: "The report is too large. It was not sent and it was not posted publicly.",
          },
          { "cache-control": "no-store" },
        );
        return;
      }

      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        writeJson(
          res,
          400,
          { ok: false, error: "The report could not be read. Nothing was posted publicly." },
          { "cache-control": "no-store" },
        );
        return;
      }

      const result = await handlePrivateFeedbackRequest({ method, body }, { env, transport });
      writeJson(res, result.status, result.body, result.headers);
    })().catch(() => {
      writeJson(
        res,
        500,
        {
          ok: false,
          error:
            "The report could not be delivered. It was not saved and it was not posted publicly.",
        },
        { "cache-control": "no-store" },
      );
    });
  });
}

/** Serves `POST /api/feedback` from the Vite dev and preview servers. */
export function privateFeedbackApiPlugin(): Plugin {
  return {
    name: "private-feedback-api",
    configureServer(server) {
      attach(server.middlewares, feedbackEnv(server.config.mode, server.config.root));
    },
    configurePreviewServer(server) {
      attach(server.middlewares, feedbackEnv(server.config.mode, server.config.root));
    },
  };
}
