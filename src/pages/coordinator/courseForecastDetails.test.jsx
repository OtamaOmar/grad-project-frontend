import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { env } from "@/config/env";
import { appUsers } from "@/test/mockApi/data/people";
import { setSessionUser } from "@/test/mockApi/session";

configure({ asyncUtilTimeout: 2500 });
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

import CourseForecastDetailsPage from "./CourseForecastDetailsPage";
import { getRunCourse, listRunCourses } from "@/services/api/coordinator/forecastRuns";
const RUN_ID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

it("exposes only aggregate rule and cap counts and reconciles unresolved reasons", async () => {
  const rows = await listRunCourses(RUN_ID, { page_size: 100 });
  const row = rows.items.find((item) => item.unresolved_pair_count > 0 && item.method === "rates");
  const data = await getRunCourse(RUN_ID, row.course_id);
  expect(JSON.stringify(data)).not.toMatch(/"(student_id|university_id|forecast_lines)"/);
  expect(
    data.by_rule.every(
      (entry) =>
        entry.rule_number >= 1 &&
        entry.rule_number <= 6 &&
        entry.trimmed_by_cap_count <= entry.line_count,
    ),
  ).toBe(true);
  expect(data.unresolved_reasons.reduce((total, item) => total + item.line_count, 0)).toBe(
    data.unresolved_pair_count,
  );
  expect(data.line_count_total).toBe(
    data.by_rule.reduce((total, item) => total + item.line_count, 0),
  );
});

it("loads evidence from a direct URL and shows a localized 404 for an unknown course", async () => {
  open(
    CourseForecastDetailsPage,
    "/coordinator/course-forecasts/:courseId",
    "/coordinator/course-forecasts/18?runId=" + RUN_ID,
  );
  await screen.findByRole("table", { name: "Evidence behind the forecast" });
  await screen.findByRole("table", { name: "Why some pairs are still open" });
  cleanup();
  open(
    CourseForecastDetailsPage,
    "/coordinator/course-forecasts/:courseId",
    "/coordinator/course-forecasts/999?runId=" + RUN_ID,
  );
  await screen.findByText("This course isn't in this run", { selector: "p" });
});
