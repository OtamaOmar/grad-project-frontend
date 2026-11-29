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
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { env } from "@/config/env";
import { THEME_KEY } from "@/features/preferences/storage";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import i18n from "@/i18n";
import { appUsers } from "@/mocks/data/people";
import { setSessionUser } from "@/mocks/session";
import { coordinatorRoutes } from "@/routes/coordinatorRoutes";
import { listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { listOfferingDecisions } from "@/services/api/coordinator/offeringDecisions";
import { listStudyPlanBaseline } from "@/services/api/coordinator/studyPlans";

configure({ asyncUtilTimeout: 5000 });
const runId = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

function open(path) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const router = createMemoryRouter(
    [{ hydrateFallbackElement: <div />, children: coordinatorRoutes }],
    {
      initialEntries: [path],
    },
  );
  render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { client, router };
}

beforeEach(() => {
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
  setSessionUser(appUsers.find((user) => user.username === "coordinator"));
});

afterEach(async () => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  await i18n.changeLanguage("en");
});

describe("Coordinator management routes", { timeout: 16000 }, () => {
  it("filters decision history and restores a direct URL", async () => {
    open("/coordinator/decisions/history?q=no-such-record");
    await screen.findByText("No decision records match these filters.");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect((await screen.findAllByRole("button", { name: "Inspect" })).length).toBeGreaterThan(0);
  });

  it("compares both bylaws and filters rule categories", async () => {
    open("/coordinator/rules?bylaw=bylaw_2025&category=grades");
    await screen.findByRole("table", { name: "Bylaw comparison" });
    await screen.findByRole("table", { name: "2025 bylaw · Grade scale" });
    fireEvent.change(screen.getByRole("combobox", { name: "Category" }), {
      target: { value: "standing" },
    });
    await screen.findByRole("table", { name: "2025 bylaw · Academic standing" });
  });

  it("opens a study plan directly and shows the 2025 coverage gap", async () => {
    const baseline = await listStudyPlanBaseline();
    open(`/coordinator/study-plans?templateId=${baseline.items[0].id}`);
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findAllByText(/Year .+ ·/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.change(await screen.findByRole("combobox", { name: "Bylaw" }), {
      target: { value: "bylaw_2025" },
    });
    await screen.findByText("No study plan templates are available for the 2025 bylaw.");
  });

  it("filters and inspects the read-only gap registry in Arabic, RTL and dark mode", async () => {
    const priorApiUrl = env.apiUrl;
    env.apiUrl = "http://example.invalid/api";
    const gap = {
      id: 1,
      gap_code: "GAP-001",
      status: "open",
      severity: "high",
      category: "credit_cap",
      affected_entity: "credit_limit",
      description: "Credit gap",
      source_reference: "Old bylaw Art. 16",
      notes: null,
      created_at: "2026-11-28T10:00:00Z",
      updated_at: "2026-11-28T10:00:00Z",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          items: [gap],
          total: 1,
          page: 1,
          page_size: 10,
          open_count: 1,
          resolved_count: 0,
        }),
      ),
    );
    onTestFinished(() => {
      env.apiUrl = priorApiUrl;
      vi.unstubAllGlobals();
    });
    localStorage.setItem(THEME_KEY, "dark");
    await i18n.changeLanguage("ar");
    open("/coordinator/data-gaps?severity=high");
    await screen.findByRole("heading", { name: "الحالات غير المحسومة" });
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    const table = await screen.findByRole("table", { name: "سجل فجوات البيانات والالتباسات" });
    expect(within(table).queryByText("منخفضة")).toBeNull();
    fireEvent.click(within(table).getAllByRole("button", { name: "عرض التفاصيل" })[0]);
    await within(await screen.findByRole("dialog")).findByText("أثر الحالة في التنبؤ");
  });

  it("explains stored aggregate evidence with a restored run, course, and term", async () => {
    const rows = await listRunCourses(runId, { page_size: 100 });
    const decisions = await listOfferingDecisions({ termId: rows.items[0].academic_term_id });
    const row = rows.items.find((item) =>
      decisions.items.some((decision) => decision.course_id === item.course_id),
    );
    open(
      `/coordinator/explain?termId=${row.academic_term_id}&runId=${runId}&courseId=${row.course_id}`,
    );
    await screen.findByRole("heading", { name: "Audit & Model Explanation Engine" });
    await waitFor(() => expect(screen.getByRole("textbox").disabled).toBe(false));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Explain the demand" } });
    fireEvent.click(screen.getByRole("button", { name: i18n.t("explain:send") }));
    await screen.findByText(/projected headcount of/);
    expect(screen.getByText("Stored forecast")).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Explain" }), {
      target: { value: "decision" },
    });
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Explain the recorded flags" },
    });
    fireEvent.click(screen.getByRole("button", { name: i18n.t("explain:send") }));
    await screen.findByText(/The current decision for/);
  });
});
