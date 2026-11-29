import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastContext } from "@/components/ui/toast/ToastContext";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import i18n from "@/i18n";
import { appUsers } from "@/mocks/data/people";
import { setSessionUser } from "@/mocks/session";
import { coordinatorRoutes } from "@/routes/coordinatorRoutes";
import { createForecastRun, listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { listCoordinatorTerms } from "@/services/api/coordinator/terms";

configure({ asyncUtilTimeout: 4500 });

function open(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const router = createMemoryRouter(
    [{ hydrateFallbackElement: <div />, children: coordinatorRoutes }],
    { initialEntries: [path] },
  );
  render(
    <ThemeProvider>
      <ToastContext.Provider value={{ success: vi.fn(), info: vi.fn() }}>
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ToastContext.Provider>
    </ThemeProvider>,
  );
  return router;
}

beforeEach(() => {
  // jsdom does not implement the native dialog open/close methods.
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
  setSessionUser(null);
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  await i18n.changeLanguage("en");
});

describe("Coordinator forecast routes with mock APIs", { timeout: 15000 }, () => {
  it("preserves the selected term and run across listings, evidence, section dialog and direct entry", async () => {
    const router = open("/coordinator");
    await screen.findByRole("heading", { name: "Coordinator Dashboard" });
    fireEvent.click(screen.getByRole("link", { name: "Re-run Simulation" }));
    await screen.findByRole("heading", { name: "Forecast Runs" });
    const start = await screen.findByRole("dialog");
    expect(
      within(start).getByRole("combobox", { name: "Information cutoff term" }).options.length,
    ).toBeGreaterThan(1);
    fireEvent.click(within(start).getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getAllByRole("link", { name: "View Details" })[0]);
    await screen.findByRole("heading", { name: /Forecast Run Details/ });
    const runId = router.state.location.pathname.split("/").at(-1);
    const termId = new URLSearchParams(router.state.location.search).get("termId");
    const rows = await screen.findByRole("table", { name: "Curriculum Demand Matrix" });
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "no such course" } });
    await screen.findByText("No courses match these filters.");
    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(screen.getByRole("link", { name: "Course Forecasts" }));
    await screen.findByRole("heading", { name: "Course Forecasts" });
    const matrix = await screen.findByRole("table", { name: "Curriculum Demand Matrix" });
    expect(rows).not.toBe(matrix);
    const courseLink = within(matrix).getAllByRole("link")[0];
    fireEvent.click(courseLink);
    await screen.findByRole("heading", { name: /Course Forecast Details/ });
    await screen.findByRole("table", { name: "Forecast evaluation evidence" });
    fireEvent.click(screen.getByRole("link", { name: "Section Calculation" }));
    await screen.findByRole("heading", { name: "Section Calculation" });
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("table", { name: "Section Calculation" });
    const { pathname, search: params } = router.state.location;
    expect(new URLSearchParams(params).get("termId")).toBe(termId);
    expect(new URLSearchParams(params).get("runId")).toBe(runId);

    cleanup();
    open(pathname + params);
    await within(await screen.findByRole("dialog")).findByRole("table", {
      name: "Section Calculation",
    });
  });

  it("resolves a legacy run link and updates theme and RTL while retaining the run", async () => {
    open("/coordinator/forecast-runs/5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9");
    await screen.findByRole("heading", { name: /Forecast Run Details/ });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Switch theme" }));
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    await act(() => i18n.changeLanguage("ar"));
    await screen.findByRole("heading", { name: /تفاصيل عملية التنبؤ/ });
    expect(document.documentElement.dir).toBe("rtl");
  });

  it("handles failed runs without a demand matrix", async () => {
    open("/coordinator/forecast-runs/a0b1c2d3-e4f5-4678-9abc-def012345678");
    await screen.findByText("The forecast run failed.");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("validates the cutoff and keeps aggregate evidence from new mock runs in tab storage", async () => {
    const terms = await listCoordinatorTerms();
    const targetTermId = terms.planning_term_id;
    await expect(
      createForecastRun({ targetTermId, informationCutoffTermId: targetTermId }),
    ).rejects.toMatchObject({ status: 400 });
    const spring = terms.items.find((term) => term.term_type === "spring");
    const priorFall = terms.items.find(
      (term) => term.term_type === "fall" && term.starts_on < spring.starts_on,
    );
    await expect(
      createForecastRun({ targetTermId: spring.id, informationCutoffTermId: priorFall.id }),
    ).rejects.toMatchObject({ status: 400 });
    const created = await createForecastRun({
      targetTermId,
      informationCutoffTermId: terms.default_cutoff_term_id,
    });
    const rows = await listRunCourses(created.forecast_run_id);
    expect(rows.items.length).toBeGreaterThan(0);
    const saved = JSON.parse(sessionStorage.getItem("acops.mock.coordinator.forecast-runs.v1"));
    expect(saved.find(({ run }) => run.id === created.forecast_run_id).rows).toHaveLength(
      rows.total,
    );
  });
});
