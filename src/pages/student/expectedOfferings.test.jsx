import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import i18n from "@/i18n";
import ExpectedOfferingsPage from "@/pages/student/ExpectedOfferingsPage";
import OfferingDetailsPage from "@/pages/student/OfferingDetailsPage";

const mocks = vi.hoisted(() => ({
  expectedOfferings: vi.fn(),
  expectedOffering: vi.fn(),
}));

vi.mock("@/services/api/student/student", () => ({
  studentApi: {
    expectedOfferings: mocks.expectedOfferings,
    expectedOffering: mocks.expectedOffering,
  },
}));

// Trimmed from a real GET /api/student/expected-offerings response.
const term = { id: 9, academic_year: 2026, term_type: "fall" };
const run = {
  id: "37054415-993f-4341-875c-1ffc2b09c511",
  finished_at: "2026-11-30T11:49:45.143Z",
  information_cutoff_term_id: 8,
  method_label: "phase1-baseline v1",
  course_count: 50,
  incomplete_course_count: 1,
  academic_term_id: 9,
  status: "completed",
};
const item = (overrides) => ({
  lecture_hours: null,
  tutorial_hours: null,
  lab_hours: null,
  lab_kind: null,
  method: "simple_count",
  implied_lecture_sections: null,
  implied_tutorial_sections: null,
  implied_lab_sections: null,
  implied_sections_total: null,
  is_incomplete: false,
  unresolved_pair_count: 0,
  decision_status: "not_decided",
  lecture_open: null,
  tutorial_open: null,
  lab_open: null,
  on_my_plan: false,
  plan_study_year: null,
  plan_term_type: null,
  plan_status: null,
  blocked_by: [],
  expected_for_me: false,
  ...overrides,
});
const csci311 = item({
  course_id: 117,
  code: "CSCI 311",
  title: "Computer Architecture",
  credits: 3,
  lecture_hours: "2",
  lab_hours: "2",
  lab_kind: "computing",
  predicted_headcount: 4,
  implied_lecture_sections: 1,
  implied_lab_sections: 1,
  implied_sections_total: 2,
  on_my_plan: true,
  plan_study_year: 3,
  plan_term_type: "fall",
  plan_status: "this_term",
  eligibility: "eligible",
  expected_for_me: true,
});
const list = {
  term,
  run,
  summary: {
    course_count: 3,
    on_my_plan: 2,
    expected_for_me: 1,
    open: 0,
    not_open: 0,
    not_decided: 3,
  },
  items: [
    item({
      course_id: 90,
      code: "COMM 401",
      title: "Internship & Service Learning",
      credits: 3,
      predicted_headcount: 1,
      is_incomplete: true,
      on_my_plan: true,
      plan_study_year: 4,
      plan_term_type: "fall",
      plan_status: "later",
      eligibility: "not_eligible",
    }),
    item({
      course_id: 103,
      code: "CSCI 102",
      title: "Introduction to Programming",
      credits: 3,
      predicted_headcount: null,
      eligibility: "passed",
    }),
    csci311,
  ],
  total: 3,
  page: 1,
  page_size: 20,
};

const detail = {
  term,
  run,
  course: {
    id: 117,
    code: "CSCI 311",
    title: "Computer Architecture",
    credits: 3,
    counts_toward_degree: true,
    counts_in_gpa: true,
    counts_toward_registration_cap: true,
    source_reference: "Old CS bylaw course tables, p.20",
  },
  components: [
    { course_id: 117, component_type: "lab", weekly_contact_hours: "2", lab_kind: "computing" },
    { course_id: 117, component_type: "lecture", weekly_contact_hours: "2", lab_kind: null },
  ],
  offering: csci311,
  eligibility: "eligible",
  requisite_groups: [
    {
      group_number: 1,
      satisfied: true,
      requirements: [
        {
          requisite_id: 98,
          requisite_type: "course",
          required_course_id: 115,
          required_course_code: "CSCI 221",
          standing_level: null,
          min_credits_passed: null,
          placement_code: null,
          source_reference: "Old CS bylaw course tables, p.20, prerequisite",
          met: true,
        },
      ],
    },
    {
      group_number: 2,
      satisfied: false,
      requirements: [
        {
          requisite_id: 99,
          requisite_type: "credits",
          required_course_id: null,
          required_course_code: null,
          standing_level: null,
          min_credits_passed: 87,
          placement_code: null,
          source_reference: null,
          met: false,
        },
      ],
    },
  ],
  blocked_by: [],
  plan: {
    plan_order: 23,
    plan_study_year: 3,
    plan_term_type: "fall",
    plan_status: "this_term",
    attempts: 0,
    last_attempt: null,
  },
  planning_position: { study_year: 3, term_type: "fall", ordinal: 5 },
  expected_for_me: true,
  reasons: [
    { code: "on_my_plan", ok: true, detail: "Year 3 fall" },
    { code: "requisites", ok: true, detail: "eligible" },
    { code: "plan_term", ok: true, detail: "this_term" },
    { code: "decision", ok: null, detail: "not_decided" },
  ],
  same_plan_term_courses: [
    { course_id: 118, code: "CSCI 313", title: "Software Engineering", eligibility: "eligible" },
  ],
  offering_history: [
    { term: { id: 7, academic_year: 2025, term_type: "fall" }, had_enrollments: true },
  ],
};

function renderAt(path) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/student/expected-offerings" element={<ExpectedOfferingsPage />} />
          <Route path="/student/expected-offerings/:courseId" element={<OfferingDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  mocks.expectedOfferings.mockReset().mockResolvedValue(list);
  mocks.expectedOffering.mockReset().mockResolvedValue(detail);
});

describe("Expected offerings", () => {
  it("lists the API's courses and no invented figures", async () => {
    renderAt("/student/expected-offerings");
    const table = await screen.findByRole("table", { name: "Expected course offerings" });
    for (const code of ["COMM 401", "CSCI 102", "CSCI 311"]) {
      expect(within(table).getAllByText(code).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Fall 2026");
    expect(screen.getByText(/phase1-baseline v1/)).toBeTruthy();
    // A null headcount shows a dash, never 0.
    const row = within(table).getByText("CSCI 102").closest("tr");
    expect(within(row).getAllByText("—").length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/confidence|retention/i);
    expect(mocks.expectedOfferings).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, page_size: 20 }),
    );
  });

  it("says so when no forecast has been run", async () => {
    mocks.expectedOfferings.mockResolvedValue({ ...list, run: null });
    renderAt("/student/expected-offerings");
    expect(await screen.findByText(/No forecast has been run/)).toBeTruthy();
  });

  it("sends URL filters to the server", async () => {
    renderAt("/student/expected-offerings?eligibility=eligible&show=expected_for_me&sort=-credits");
    await screen.findByRole("table", { name: "Expected course offerings" });
    expect(mocks.expectedOfferings).toHaveBeenCalledWith(
      expect.objectContaining({ eligibility: "eligible", expected_for_me: true, sort: "-credits" }),
    );
  });
});

describe("Offering details", () => {
  it("shows the course, its requisite groups and the reasons", async () => {
    renderAt("/student/expected-offerings/117");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Offering details: CSCI 311" }),
    ).toBeTruthy();
    expect(mocks.expectedOffering).toHaveBeenCalledWith("117");
    const group1 = screen.getByRole("region", { name: "Group 1" });
    expect(within(group1).getByText("CSCI 221")).toBeTruthy();
    expect(within(group1).getByText("Satisfied")).toBeTruthy();
    const group2 = screen.getByRole("region", { name: "Group 2" });
    expect(within(group2).getByText("87 passed credits")).toBeTruthy();
    expect(screen.getByText("This course is expected for you this term.")).toBeTruthy();
    expect(screen.getByText("CSCI 313")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/confidence/i);
  });

  it("shows a not-found state for a course outside the bylaw", async () => {
    mocks.expectedOffering.mockRejectedValue(
      Object.assign(new Error("Not found"), { status: 404 }),
    );
    renderAt("/student/expected-offerings/999");
    expect(await screen.findByText("This course is not in your bylaw's catalogue.")).toBeTruthy();
  });
});
