import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { env } from "@/config/env";
import { appUsers } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";

configure({ asyncUtilTimeout: 5000 });
const priorEnv = { ...env };
beforeEach(() => {
  Object.assign(env, { useMocks: true, realApiPaths: [] });
  setSessionUser(appUsers.find((user) => user.username === "coordinator"));
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value() {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value() {
        this.open = false;
      },
    },
  });
});
afterEach(() => {
  cleanup();
  Object.assign(env, priorEnv);
  setSessionUser(null);
  vi.unstubAllGlobals();
});

function open(Component, path, url = path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path, element: <Component /> }], { initialEntries: [url] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

import RuleReferencePage from "./RuleReferencePage";
import { getBylawReference } from "@/services/api/coordinator/rules";

it("matches the PR #39 comparison and leaves class sizes unconfirmed", async () => {
  const data = await getBylawReference();
  expect(data.class_sizes).toBeNull();
  expect(data.comparison.map((row) => row.parameter)).toEqual([
    "graduation_credits",
    "pass_percentage",
    "final_exam_min_percentage",
    "training_credits_excluded_from_gpa",
  ]);
  for (const row of data.bylaws) expect(row.rule_count).toBe(row.credit_limits.length);
});

it("loads a direct bylaw filter and switches rule categories", async () => {
  open(
    RuleReferencePage,
    "/coordinator/rules",
    "/coordinator/rules?bylaw=bylaw_2025&category=grades",
  );
  await screen.findByRole("table", { name: "Bylaw comparison" });
  await screen.findByRole("table", { name: "2025 bylaw · Grade scale" });
  fireEvent.change(screen.getByRole("combobox", { name: "Category" }), {
    target: { value: "standing" },
  });
  await screen.findByRole("table", { name: "2025 bylaw · Academic standing" });
});

it("calls the backend for the bylaw read once the path is opted in", async () => {
  env.apiUrl = "http://example.invalid/api";
  env.realApiPaths = ["/coordinator/bylaw-reference"];
  const fetch = vi.fn(async () => Response.json({ bylaws: [], class_sizes: null, comparison: [] }));
  vi.stubGlobal("fetch", fetch);
  await expect(getBylawReference()).resolves.toMatchObject({ class_sizes: null });
  expect(new URL(fetch.mock.calls[0][0]).pathname).toBe("/api/coordinator/bylaw-reference");
});
