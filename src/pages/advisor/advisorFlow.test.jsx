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
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { env } from "@/config/env";
import { ThemeProvider } from "@/features/preferences/ThemeProvider";
import i18n from "@/i18n";
import { PreferenceControls } from "@/layouts/shell/PreferenceControls";
import { appUsers, advisorAssignments } from "@/mocks/data/people";
import { setSessionUser } from "@/mocks/session";
import { advisorRoutes } from "@/routes/advisorRoutes";
import { advisorOfferingsApi } from "@/services/api/advisor/offerings";
import { advisorStudentsApi } from "@/services/api/advisor/students";

configure({ asyncUtilTimeout: 5000 });
const advisor = appUsers.find((user) => user.username === "advisor");

function open(path) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const router = createMemoryRouter(
    [{ hydrateFallbackElement: <div />, children: advisorRoutes }],
    { initialEntries: [path] },
  );
  render(
    <ThemeProvider>
      <PreferenceControls />
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return router;
}

beforeEach(() => {
  setSessionUser(advisor);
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

afterEach(async () => {
  cleanup();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  await i18n.changeLanguage("en");
});

describe("Advisor routes with the Phase 2 mock reads", { timeout: 16000 }, () => {
  it("navigates from dashboard to the roster and paginates and filters assigned students", async () => {
    const router = open("/advisor");
    await screen.findByRole("heading", { name: "Advisor Dashboard" });
    await screen.findByText("Advisee Degree Completion Progress");
    expect(screen.getByRole("link", { name: "Offering Forecast" }).getAttribute("href")).toMatch(
      /termId=/,
    );
    fireEvent.click(screen.getByRole("link", { name: "Assigned Students" }));
    const roster = await screen.findByRole("table", { name: "Assigned student roster" });
    expect(within(roster).getAllByRole("row")).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(new URLSearchParams(router.state.location.search).get("page")).toBe("2"),
    );
    await waitFor(() =>
      expect(
        within(screen.getByRole("table", { name: "Assigned student roster" })).getAllByRole("row"),
      ).toHaveLength(4),
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing-student" } });
    await screen.findByText("No assigned students match these filters.");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Bylaw" }), {
      target: { value: "bylaw_2025" },
    });
    // The table stays on screen while the filtered page loads: wait for its new rows.
    await waitFor(() => {
      const filtered = screen.getByRole("table", { name: "Assigned student roster" });
      expect(within(filtered).getAllByRole("link").length).toBeGreaterThan(0);
      expect(within(filtered).queryByText("Old CS bylaw")).toBeNull();
    });
  });

  it("shows assigned academic records and remaining courses, with eligibility inspection and navigation", async () => {
    const roster = await advisorStudentsApi.list();
    const row = roster.items.find((item) => item.credits_passed > 0);
    const router = open(`/advisor/students/${row.id}?termId=5`);
    await screen.findByRole("heading", { name: /Student Academic Overview:/ });
    await screen.findByText("Academic transcript");
    expect(screen.getByText("Registration credit limits")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Remaining courses" }));
    const table = await screen.findByRole("table", {
      name: "Curriculum Sequence & Term Forecast Audit",
    });
    expect(router.state.location.search).toBe("?termId=5");
    fireEvent.click(within(table).getAllByRole("button", { name: "Inspect" })[0]);
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog)
        .getByRole("link", { name: "Course Offering Information" })
        .getAttribute("href"),
    ).toContain("termId=5");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "missing-course" } });
    await screen.findByText("No courses match these filters.");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Eligibility" }), {
      target: { value: "eligible" },
    });
    const eligible = await screen.findByRole("table", {
      name: "Curriculum Sequence & Term Forecast Audit",
    });
    expect(within(eligible).queryByText("Not eligible")).toBeNull();
  });

  it("rejects unassigned and unknown student URLs without exposing academic records", async () => {
    const unassigned = advisorAssignments[9][0];
    const router = open(`/advisor/students/${unassigned}`);
    await screen.findByText("You do not have access to this record.");
    expect(screen.queryByText("Academic transcript")).toBeNull();
    for (const studentId of [unassigned, 999999]) {
      await act(() => router.navigate(`/advisor/students/${studentId}/courses?termId=5`));
      await screen.findByText("You do not have access to this record.");
      expect(screen.queryByRole("table")).toBeNull();
    }
  });

  it("selects a term in the offering matrix and preserves it in course details and on direct entry", async () => {
    const router = open("/advisor/offerings");
    await screen.findByRole("heading", { name: "Offering Forecast" });
    const term = await screen.findByRole("combobox", { name: "Academic term" });
    fireEvent.change(term, { target: { value: "5" } });
    const table = await screen.findByRole("table", { name: "Term Course Offerings Matrix" });
    const link = within(table).getAllByRole("link")[0];
    expect(link.getAttribute("href")).toContain("termId=5");
    fireEvent.click(link);
    await screen.findByRole("heading", { name: /Course Offering Information:/ });
    await screen.findByRole("table", { name: "Section Provisioning & Capacity" });
    await screen.findByRole("table", { name: "Aggregate Forecast Evidence" });
    expect(screen.getByRole("link", { name: "Offering Forecast" }).getAttribute("href")).toBe(
      "/advisor/offerings?termId=5",
    );
    const url = router.state.location.pathname + router.state.location.search;
    cleanup();
    open(url);
    await screen.findByRole("heading", { name: /Course Offering Information:/ });
    expect(screen.getByRole("link", { name: "Offering Forecast" }).getAttribute("href")).toBe(
      "/advisor/offerings?termId=5",
    );
  });

  it("renders course and term errors and can recover from an invalid term", async () => {
    const router = open("/advisor/offerings/999999?termId=5");
    await screen.findByText("This record could not be found.");
    await act(() => router.navigate("/advisor/offerings?termId=999999"));
    await screen.findByText("Select an available academic term.");
    fireEvent.change(await screen.findByRole("combobox", { name: "Academic term" }), {
      target: { value: "5" },
    });
    await screen.findByRole("table", { name: "Term Course Offerings Matrix" });
  });

  it("uses the shared settings controls to switch the theme and Arabic RTL", async () => {
    open("/advisor");
    await screen.findByRole("heading", { name: "Advisor Dashboard" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleTheme") }));
    await waitFor(() => expect(document.documentElement.classList.contains("dark")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: i18n.t("preferences.toggleLanguage") }));
    await screen.findByRole("heading", { name: "لوحة المرشد الأكاديمي" });
    expect(document.documentElement.dir).toBe("rtl");
  });

  it("keeps proposed Advisor reads off the production transport", async () => {
    const useMocks = env.useMocks;
    try {
      env.useMocks = false;
      await expect(advisorOfferingsApi.list()).rejects.toMatchObject({
        code: "ADVISOR_PROPOSAL_UNAVAILABLE",
      });
      open("/advisor");
      await screen.findByText(
        "Advisor data is available in mock mode while the Phase 2 backend contract is pending.",
      );
    } finally {
      env.useMocks = useMocks;
    }
  });
});
