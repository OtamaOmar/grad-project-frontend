import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { env } from "@/config/env";
import { appUsers } from "@/mocks/data/people";
import { setSessionUser } from "@/mocks/session";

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

import UnresolvedCasesPage from "./UnresolvedCasesPage";
import { listDataGaps } from "@/services/api/coordinator/dataGaps";

it("sends filter, search, sort and pagination to the API and displays unfiltered register counts", async () => {
  env.apiUrl = "http://example.invalid/api";
  const transport = vi.fn(async (url) => {
    const request = new URL(url);
    const page = Number(request.searchParams.get("page"));
    return new Response(
      JSON.stringify({
        items: [
          {
            id: page,
            gap_code: "GAP-00" + page,
            status: "open",
            severity: "high",
            category: "credit_cap",
            affected_entity: "credit_limit",
            description: "Credit gap",
          },
        ],
        total: 14,
        page,
        page_size: 10,
        open_count: 26,
        resolved_count: 7,
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  });
  vi.stubGlobal("fetch", transport);
  open(
    UnresolvedCasesPage,
    "/coordinator/data-gaps",
    "/coordinator/data-gaps?status=open&category=credit_cap&severity=high&affected_entity=credit_limit&sort=-updated_at",
  );
  const table = await screen.findByRole("table");
  expect(screen.getByText("26")).toBeTruthy();
  expect(screen.getByText("33")).toBeTruthy();
  fireEvent.click(within(table).getByRole("button", { name: "Inspect" }));
  expect(await screen.findByRole("dialog")).toBeTruthy();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "credit" } });
  await waitFor(() =>
    expect(new URL(transport.mock.calls.at(-1)[0]).searchParams.get("q")).toBe("credit"),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Next" }));
  await screen.findByText("GAP-002");
  const request = new URL(transport.mock.calls.at(-1)[0]);
  expect(request.pathname).toBe("/api/data-gaps");
  expect(Object.fromEntries(request.searchParams)).toEqual({
    q: "credit",
    status: "open",
    category: "credit_cap",
    severity: "high",
    affected_entity: "credit_limit",
    sort: "-updated_at",
    page: "2",
    page_size: "10",
  });
});

it("calls the real backend even with mocks on and no opt-in paths", async () => {
  env.apiUrl = "http://example.invalid/api";
  const transport = vi.fn(async () =>
    Response.json(
      { error: { code: "FORBIDDEN", message: "Forbidden." } },
      { status: 403 },
    ),
  );
  vi.stubGlobal("fetch", transport);
  await expect(listDataGaps({ status: "open" })).rejects.toMatchObject({ status: 403 });
  const request = new URL(transport.mock.calls[0][0]);
  expect(request.pathname).toBe("/api/data-gaps");
  expect(request.searchParams.get("status")).toBe("open");
});
