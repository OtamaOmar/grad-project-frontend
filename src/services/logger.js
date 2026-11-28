import { env } from "@/config/env";

/**
 * Browser error logger. Errors are queued and sent in small batches to the API
 * (POST /client-logs), which writes them into the server log next to the request that
 * failed (same request id). Nothing here is shown to the user. In development every
 * entry is also printed to the console.
 *
 * It sends straight with fetch, not through http.js, so a failed report never reports itself.
 */

const BATCH_SIZE = 20; // the API takes at most 20 entries per request
const FLUSH_DELAY_MS = 2000;
const MAX_PER_PAGE_LOAD = 50; // a page stuck in an error loop stops reporting
const DUPLICATE_WINDOW_MS = 10_000;

let queue = [];
let timer = null;
let sentCount = 0;
const recent = new Map(); // same error, same page: report once per window

const clip = (text, max) => (typeof text === "string" ? text.slice(0, max) : undefined);

function send(entries, { keepalive = false } = {}) {
  return fetch(`${env.apiUrl}/client-logs`, {
    method: "POST",
    credentials: "include",
    keepalive,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ entries }),
  }).catch(() => {}); // the API is down or unreachable: drop the batch quietly
}

/** Sends everything queued now. `keepalive` lets the request finish while the page closes. */
export function flush(options) {
  clearTimeout(timer);
  timer = null;
  while (queue.length) send(queue.splice(0, BATCH_SIZE), options);
}

function record(level, kind, message, details = {}) {
  const path = window.location.pathname;
  const key = `${kind}|${message}|${path}`;
  const now = Date.now();
  if (now - (recent.get(key) ?? -Infinity) < DUPLICATE_WINDOW_MS) return;
  recent.set(key, now);

  if (env.isDev) console[level](`[${kind}]`, message, details);
  if (sentCount >= MAX_PER_PAGE_LOAD) return;
  sentCount += 1;

  queue.push({
    level,
    kind,
    message: clip(String(message || "Unknown error"), 500),
    path: clip(path, 200),
    at: new Date().toISOString(),
    ...(details.requestId && { requestId: clip(details.requestId, 64) }),
    ...(Number.isInteger(details.status) && { status: details.status }),
    ...(details.stack && { stack: clip(details.stack, 4000) }),
  });
  if (queue.length >= BATCH_SIZE) flush();
  else if (!timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
}

export const logger = {
  /** kind: "crash" | "api" | "unhandled" | "rejection" */
  error: (kind, message, details) => record("error", kind, message, details),
  warn: (kind, message, details) => record("warn", kind, message, details),
};

/** Reports errors nothing else caught, and sends what is queued when the page closes. */
export function installGlobalErrorLogging() {
  window.addEventListener("error", (event) => {
    logger.error("unhandled", event.message, { stack: event.error?.stack });
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    logger.error("rejection", reason?.message ?? String(reason), { stack: reason?.stack });
  });
  window.addEventListener("pagehide", () => flush({ keepalive: true }));
}

/** Test helper: empties the queue and counters. */
export function resetLoggerForTests() {
  clearTimeout(timer);
  timer = null;
  queue = [];
  sentCount = 0;
  recent.clear();
}
