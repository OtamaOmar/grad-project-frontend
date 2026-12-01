import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import i18n from "@/i18n";
import MyCoursesPage from "@/pages/student/MyCoursesPage";

const mocks = vi.hoisted(() => ({ myCourses: vi.fn() }));

vi.mock("@/services/api/student/student", () => ({
  studentApi: { myCourses: mocks.myCourses },
}));

const term = { id: 9, academic_year: 2026, term_type: "fall" };
const run = {
  id: "37054415-993f-4341-875c-1ffc2b09c511",
  finished_at: "2026-11-30T11:49:45.143Z",
  status: "completed",
};
const creditLimit = (population, max) => ({
  graduating: false,
  max_credits: max,
  min_credits: null,
  matched_row: { population, source_reference: "CS Old Bylaws.pdf, Art. 16, p.11" },
});
const offering = (overrides) => ({
  decision_status: "not_decided",
  predicted_headcount: "4.00",
  implied_lecture_sections: 1,
  implied_tutorial_sections: null,
  implied_lab_sections: 1,
  is_incomplete: false,
  lecture_open: null,
  tutorial_open: null,
  lab_open: null,
  ...overrides,
});

// Trimmed from a real GET /api/student/my-courses response (Science_Intensive_bigdata).
const withSheet = () => ({
  term,
  run,
  planning_position: { study_year: 3, term_type: "fall", ordinal: 5 },
  has_template: true,
  source_sheet: "Science_Intensive_bigdata",
  summary: {
    remaining: 23,
    remaining_credits: 67,
    open_elective_slots: 1,
    eligible: 12,
    unresolved: 0,
    not_eligible: 11,
    behind: 0,
    this_term: 6,
    later: 17,
    expected_for_me: 6,
  },
  credit_limit: creditLimit("past_first_year", 21),
  items: [
    {
      course_id: 117,
      code: "CSCI 311",
      title: "Computer Architecture",
      credits: 3,
      plan_order: 23,
      plan_study_year: 3,
      plan_term_type: "fall",
      plan_status: "this_term",
      attempts: 0,
      last_attempt: null,
      eligibility: "eligible",
      requisite_groups: [
        {
          group_number: 1,
          satisfied: true,
          requirements: [
            {
              requisite_id: 98,
              requisite_type: "course",
              required_course_code: "CSCI 221",
              standing_level: null,
              min_credits_passed: null,
              placement_code: null,
              source_reference: "Old CS bylaw course tables, p.20, prerequisite",
              met: true,
            },
          ],
        },
      ],
      blocked_by: [],
      projection: "expected",
      expected_for_me: true,
      offering: offering(),
    },
    {
      course_id: 136,
      code: "CSCI 495",
      title: "Senior Project I",
      credits: 2,
      plan_order: 37,
      plan_study_year: 4,
      plan_term_type: "fall",
      plan_status: "later",
      attempts: 0,
      last_attempt: null,
      eligibility: "not_eligible",
      requisite_groups: [
        {
          group_number: 1,
          satisfied: false,
          requirements: [
            {
              requisite_id: 140,
              requisite_type: "credits",
              required_course_code: null,
              standing_level: null,
              min_credits_passed: 100,
              placement_code: null,
              source_reference: null,
              met: false,
            },
          ],
        },
      ],
      blocked_by: [],
      projection: "later",
      expected_for_me: false,
      offering: offering({ decision_status: "not_forecast", predicted_headcount: null }),
    },
  ],
  total: 23,
  page: 1,
  page_size: 25,
});

const noSheet = () => ({
  term,
  run,
  planning_position: { study_year: 1, term_type: "fall", ordinal: 1 },
  has_template: false,
  source_sheet: null,
  summary: {
    remaining: 0,
    remaining_credits: 0,
    open_elective_slots: 0,
    eligible: 0,
    unresolved: 0,
    not_eligible: 0,
    behind: 0,
    this_term: 0,
    later: 0,
    expected_for_me: 0,
  },
  credit_limit: creditLimit("default", 19),
  items: [],
  total: 0,
  page: 1,
  page_size: 25,
});

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <MyCoursesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  // jsdom has no <dialog> modal API.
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
  vi.clearAllMocks();
});

describe("MyCoursesPage", () => {
  it("lists the courses from the my-courses response", async () => {
    mocks.myCourses.mockResolvedValue(withSheet());
    renderPage();

    const link = await screen.findByRole("link", { name: "CSCI 311" });
    expect(link.getAttribute("href")).toBe("/student/expected-offerings/117");
    expect(screen.getByRole("link", { name: "CSCI 495" })).toBeTruthy();
    expect(screen.getByText("Computer Architecture")).toBeTruthy();
    expect(screen.getByText("Science_Intensive_bigdata")).toBeTruthy();
    expect(screen.getByText("67 credits remaining")).toBeTruthy();
    expect(screen.getByText("After the first year")).toBeTruthy();
    expect(within(screen.getByRole("table")).getByText("Not in forecast")).toBeTruthy();
    expect(screen.queryByText(/CSCI 207/)).toBeNull();
    expect(mocks.myCourses).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, page_size: 25 }),
    );
  });

  it("shows the requisite groups of a course", async () => {
    mocks.myCourses.mockResolvedValue(withSheet());
    renderPage();

    const row = (await screen.findByRole("link", { name: "CSCI 495" })).closest("tr");
    fireEvent.click(within(row).getByRole("button", { name: /Requisites/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("100 passed credits")).toBeTruthy();
    expect(within(dialog).getAllByText("Not met")).toHaveLength(2);
  });

  it("explains a missing plan sheet instead of a table", async () => {
    mocks.myCourses.mockResolvedValue(noSheet());
    renderPage();

    expect(await screen.findByText("Your plan sheet is not matched yet")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
