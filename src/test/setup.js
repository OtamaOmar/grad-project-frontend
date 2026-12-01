import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import "@/i18n";

// jsdom has no matchMedia; the theme provider asks it for the system colour scheme.
window.matchMedia ??= () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
});

afterEach(() => cleanup());

// The app has no mock data: every call goes to the backend. Tests answer from the fixture
// handlers in src/test/mockApi instead, unless no handler exists for the path or a test
// sends the path to its stubbed fetch (env.useMocks = false or env.realApiPaths). Those two
// env fields exist only in tests.
vi.mock("@/services/http", async (importOriginal) => {
  const real = await importOriginal();
  const { env } = await import("@/config/env");
  const { handleMockRequest, hasMockRoute } = await import("@/test/mockApi/server");
  const toNetwork = (method, path) =>
    env.useMocks === false ||
    (env.realApiPaths ?? []).some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`),
    ) ||
    !hasMockRoute(method, path);
  const send = (method, path, options) =>
    toNetwork(method, path)
      ? real.http[method.toLowerCase()](
          path,
          ...(["GET", "DELETE"].includes(method) ? [options] : [options?.body, options]),
        )
      : handleMockRequest(method, path, options);
  return {
    ...real,
    http: {
      get: (path, options) => send("GET", path, options),
      post: (path, body, options) => send("POST", path, { ...options, body }),
      put: (path, body, options) => send("PUT", path, { ...options, body }),
      patch: (path, body, options) => send("PATCH", path, { ...options, body }),
      delete: (path, options) => send("DELETE", path, options),
    },
  };
});
