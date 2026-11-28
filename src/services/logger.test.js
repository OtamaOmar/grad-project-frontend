// The browser logger batches errors to POST /client-logs, skips repeats and caps a page load.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flush, logger, resetLoggerForTests } from "./logger";

const sentBatches = () =>
  fetch.mock.calls.map(([url, init]) => ({ url, body: JSON.parse(init.body) }));

beforeEach(() => {
  resetLoggerForTests();
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("logger", () => {
  it("sends queued errors in one batch with only the fields the API accepts", () => {
    logger.error("api", "GET /admin/users → 500 INTERNAL_ERROR", { status: 500, requestId: "abc-12345" });
    logger.warn("api", "GET /me could not reach the API", { status: 0 });
    flush();

    const [batch] = sentBatches();
    expect(batch.url).toMatch(/\/client-logs$/);
    expect(batch.body.entries).toHaveLength(2);
    expect(Object.keys(batch.body.entries[0]).sort()).toEqual(
      ["at", "kind", "level", "message", "path", "requestId", "status"].sort(),
    );
    expect(batch.body.entries[1]).toMatchObject({ level: "warn", status: 0 });
  });

  it("reports the same error on the same page once, and stops after 50 per page load", () => {
    logger.error("crash", "boom");
    logger.error("crash", "boom");
    for (let i = 0; i < 80; i += 1) logger.error("crash", `error ${i}`);
    flush();

    const total = sentBatches().reduce((n, batch) => n + batch.body.entries.length, 0);
    expect(total).toBe(50);
    expect(sentBatches().every((batch) => batch.body.entries.length <= 20)).toBe(true);
  });

  it("clips long text to the API limits", () => {
    logger.error("crash", "x".repeat(900), { stack: "y".repeat(9000) });
    flush();
    const [entry] = sentBatches()[0].body.entries;
    expect(entry.message).toHaveLength(500);
    expect(entry.stack).toHaveLength(4000);
  });
});
