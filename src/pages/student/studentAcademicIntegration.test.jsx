import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import i18n from "@/i18n";
import ProfilePage from "@/pages/shared/ProfilePage";
import AcademicDataPage from "@/pages/student/AcademicDataPage";
import StudentDashboardPage from "@/pages/student/StudentDashboardPage";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useTheme: vi.fn(),
  useToast: vi.fn(),
  dashboard: vi.fn(),
  academicData: vi.fn(),
  saveOnboarding: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: mocks.useAuth }));
vi.mock("@/hooks/useTheme", () => ({ useTheme: mocks.useTheme }));
vi.mock("@/hooks/useToast", () => ({ useToast: mocks.useToast }));
vi.mock("@/services/api/auth", () => ({
  authApi: { saveOnboarding: mocks.saveOnboarding },
}));
vi.mock("@/services/api/student/student", () => ({
  studentApi: {
    dashboard: mocks.dashboard,
    academicData: mocks.academicData,
  },
}));

const academicRecord = () => ({
  profile: {
    university_id: "2025-0001",
    cohort_year: 2025,
    bylaw_code: "bylaw_2025",
    program_name: "Computer Science",
    track_name: null,
    english_path: "english_1",
    math_path: "calculus_1",
  },
  summary: {
    cgpa: "3.70",
    credits_passed: 36,
    graduation_credits: 138,
    credits_remaining: 102,
    progress_percent: 26.1,
    standing: "sophomore",
    standing_band: { min_credits_passed: 27 },
    unresolved_count: 1,
  },
  terms: [
    {
      term: { term_type: "fall", academic_year: 2025 },
      courses: [
        {
          code: "CS101",
          title: "Foundations",
          credits: 3,
          attempt_state: "passed",
          letter: "A",
          grade_points: 4,
        },
      ],
    },
    {
      term: { term_type: "spring", academic_year: 2026 },
      courses: [
        {
          code: "CS201",
          title: "Algorithms",
          credits: 3,
          attempt_state: "passed",
          letter: "A",
          grade_points: 4,
        },
      ],
    },
  ],
  in_progress: [
    {
      course_id: 2,
      code: "CS102",
      title: "Unresolved Programming",
      credits: 3,
      attempt_state: "unresolved",
      term: { term_type: "spring", academic_year: 2026 },
    },
  ],
});

function renderPage(page) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("en");
  mocks.useAuth.mockReturnValue({
    user: {
      id: 1,
      role: "student",
      username: "test_student",
      displayName: "Test Student",
    },
    signOut: vi.fn(),
  });
  mocks.useTheme.mockReturnValue({
    theme: "dark",
    resolvedTheme: "dark",
    setTheme: vi.fn(),
  });
  mocks.useToast.mockReturnValue({ success: vi.fn(), error: vi.fn() });
  mocks.dashboard.mockResolvedValue({
    summary: { cgpa: "0.00", credits_passed: 0 },
    profile: { university_id: "FAKE-ID" },
  });
  mocks.academicData.mockResolvedValue(academicRecord());
  mocks.saveOnboarding.mockResolvedValue({
    user: {
      id: 1,
      role: "student",
      username: "test_student",
      full_name: "Updated Student",
      student_id: 1,
    },
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("student academic integration", () => {
  it("uses official academic summary and identity instead of dashboard mock values", async () => {
    renderPage(<StudentDashboardPage />);

    await waitFor(() => expect(document.title).toBe("Student Dashboard · CS Planning"));
    expect(await screen.findByText("3.70")).toBeTruthy();
    expect(screen.getByText("2025-0001")).toBeTruthy();
    expect(screen.queryByText("0.00")).toBeNull();
    expect(screen.getAllByText("Demo data").length).toBeGreaterThan(0);
  });

  it("renders transcript and unresolved attempts from the academic-data response", async () => {
    renderPage(<AcademicDataPage />);

    await waitFor(() => expect(document.title).toBe("My Academic Data · CS Planning"));
    expect(await screen.findByText("CS102")).toBeTruthy();
    expect(screen.getByText("Unresolved Programming")).toBeTruthy();
    expect(screen.getByText("Grade pending")).toBeTruthy();
    expect(screen.getByText("Foundations")).toBeTruthy();
    expect(screen.getByText("Algorithms")).toBeTruthy();
    expect(screen.getByText("Fall 2025")).toBeTruthy();
    expect(screen.getAllByText("Spring 2026").length).toBeGreaterThan(0);
    expect(
      within(screen.getByRole("heading", { name: "Completed Courses" }).parentElement).queryByText(
        "Fall 2025",
      ),
    ).toBeNull();
    expect(screen.queryByText("CSCI 201")).toBeNull();
  });

  it("shows the Arabic empty transcript state in RTL when no courses are returned", async () => {
    await i18n.changeLanguage("ar");
    mocks.academicData.mockResolvedValue({
      ...academicRecord(),
      terms: [],
      in_progress: [],
    });
    renderPage(<AcademicDataPage />);

    expect(await screen.findByText("لا توجد مقررات مجتازة مسجلة.")).toBeTruthy();
    expect(document.documentElement.dir).toBe("rtl");
  });
});

describe("profile onboarding payload", () => {
  it("sends only supported profile preferences and a trimmed full name", async () => {
    renderPage(<ProfilePage />);

    await waitFor(() => expect(document.title).toBe("Account & Profile Settings · CS Planning"));
    fireEvent.change(await screen.findByLabelText("Full Name"), {
      target: { value: "  Updated Student  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() =>
      expect(mocks.saveOnboarding).toHaveBeenCalledWith({
        preferred_language: "en",
        preferred_theme: "dark",
        full_name: "Updated Student",
      }),
    );
  });
});
