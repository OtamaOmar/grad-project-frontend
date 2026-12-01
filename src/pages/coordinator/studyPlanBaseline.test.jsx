import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, fireEvent, render, screen, within } from "@testing-library/react";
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

import StudyPlanBaselinePage from "./StudyPlanBaselinePage";
import { listStudyPlanBaseline, getStudyPlanTemplate } from "@/services/api/coordinator/studyPlans";

it("matches the draft nulls, reports only open scoped plan gaps, and returns 404 for an unknown sheet", async () => {
  const data = await listStudyPlanBaseline();
  expect(data.students_without_template).toBeNull();
  expect(data.students_2025_without_sheet).toBeNull();
  expect(data.templates_2025).toEqual([]);
  expect(data.data_gaps.length).toBeGreaterThan(0);
  expect(
    data.data_gaps.every((gap) => gap.status === "open" && gap.bylaw_scope.includes("old_cs")),
  ).toBe(true);
  expect(
    data.items.every(
      (item) => item.matched_student_count === null && item.unreadable_regions.length === 0,
    ),
  ).toBe(true);
  await expect(getStudyPlanTemplate(999999)).rejects.toMatchObject({ status: 404 });
});

it("opens a direct sheet link and filters the baseline by bylaw", async () => {
  open(StudyPlanBaselinePage, "/coordinator/study-plans", "/coordinator/study-plans?templateId=1");
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findAllByText(/Year .+ ·/);
  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  fireEvent.change(await screen.findByRole("combobox", { name: "Bylaw" }), {
    target: { value: "bylaw_2025" },
  });
  await screen.findByText("No study plan templates are available for the 2025 bylaw.");
});
