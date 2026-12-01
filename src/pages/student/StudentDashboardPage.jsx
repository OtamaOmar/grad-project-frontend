import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Icon,
  ProgressBar,
  Skeleton,
} from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { PATHS } from "@/routes/paths";
import { studentApi } from "@/services/api/student/student";
import { cn } from "@/utils/cn";

export default function StudentDashboardPage() {
  const { t } = useTranslation(["studentDashboard", "common"]);
  useDocumentTitle(t("header.title"));
  const navigate = useNavigate();
  const { user } = useAuth();

  const [auditQueueOpen, setAuditQueueOpen] = useState(false);
  const [selectedCohort, setSelectedCohort] = useState("standard");

  // Query 1: Primary dashboard summary and profile
  const {
    data: dashboardData,
    isError: isDashError,
    refetch: refetchDash,
  } = useQuery({
    queryKey: ["student", "dashboard"],
    queryFn: studentApi.dashboard,
  });

  // Query 2: Academic records (transcripts, current in_progress courses)
  const {
    data: academicData,
    isLoading: isAcadLoading,
    isError: isAcadError,
    error: acadError,
    refetch: refetchAcad,
  } = useQuery({
    queryKey: ["student", "academic-data"],
    queryFn: studentApi.academicData,
  });

  const isLoading = isAcadLoading;
  const isError = isAcadError;
  const error = acadError;

  const handleRefetch = () => {
    if (isDashError) refetchDash();
    refetchAcad();
  };

  // Identity and official academic values come from the session and academic-data API.
  const profile = useMemo(() => {
    const raw = academicData?.profile || {};
    const fullName = user?.displayName || user?.username || "—";
    const initials =
      fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase() || "NU";

    return {
      fullName,
      initials,
      studentId: raw.university_id || "—",
      cohort: raw.cohort_year ?? "—",
      bylaw: raw.bylaw_code
        ? t(`bylaws.${raw.bylaw_code}`, { defaultValue: raw.bylaw_code })
        : "—",
      programName: raw.program_name || "—",
      trackName: raw.track_name || null,
    };
  }, [academicData?.profile, t, user?.displayName, user?.username]);

  // Planning and forecast metadata comes from the mock dashboard endpoint.
  const termContext = useMemo(() => {
    const term = dashboardData?.planning_term || {};
    const termName = [
      term.term_type
        ? t(`terms.${term.term_type}`, { defaultValue: term.term_type })
        : null,
      term.academic_year,
    ]
      .filter(Boolean)
      .join(" ");
    return {
      termName: termName || "—",
      auditCycle: dashboardData?.planning_position?.ordinal ?? null,
    };
  }, [dashboardData, t]);

  // Do not recalculate academic metrics: the backend is their source of truth.
  const summaryMetrics = useMemo(() => {
    const summary = academicData?.summary || {};
    const progress = summary.progress_percent == null ? null : Number(summary.progress_percent);

    return {
      cgpa: summary.cgpa ?? "—",
      creditsPassed: summary.credits_passed ?? "—",
      graduationCredits: summary.graduation_credits ?? "—",
      creditsRemaining: summary.credits_remaining ?? "—",
      progressPercent: progress != null && Number.isFinite(progress) ? progress : null,
      standing: summary.standing ?? null,
      standingBand: summary.standing_band ?? null,
      unresolvedCount: summary.unresolved_count ?? "—",
    };
  }, [academicData?.summary]);
  const standingLabel = summaryMetrics.standing
    ? t(`summaryCards.standing.levels.${summaryMetrics.standing}`, {
        defaultValue: summaryMetrics.standing.replaceAll("_", " "),
      })
    : t("summaryCards.standing.notScored", { defaultValue: "Not yet scored" });
  const progressValue = summaryMetrics.progressPercent ?? 0;

  // This endpoint's in_progress list contains unresolved attempts, not active enrollments.
  const currentCourses = useMemo(() => {
    return (academicData?.in_progress ?? []).map((item) => {
      const termType = item.term?.term_type;
      const termLabel = [
        termType
          ? t(`terms.${termType}`, {
              defaultValue: termType.charAt(0).toUpperCase() + termType.slice(1),
            })
          : null,
        item.term?.academic_year,
      ]
        .filter(Boolean)
        .join(" ");
      return {
        course_id: item.course_id,
        code: item.code,
        title: item.title,
        credits: item.credits,
        termLabel: termLabel || "—",
      };
    });
  }, [academicData?.in_progress, t]);

  // Domain breakdown and forecasts are demo data until a student planning API exists.
  const domainBreakdown = useMemo(() => {
    return (dashboardData?.credits_by_area ?? []).map((area) => ({
      name: area.area_label || area.area || "—",
      passed: area.credits_passed ?? null,
      required: area.required_credits ?? null,
      percent: area.progress_percent == null ? null : Number(area.progress_percent),
    }));
  }, [dashboardData?.credits_by_area]);

  // Expected offerings remain mock-only; never backfill them with a local fixture.
  const expectedOfferings = useMemo(() => {
    return (dashboardData?.expected_this_term ?? []).map((item) => {
      const satisfied = item.satisfied_requisites?.[0];
      const structure = [
        item.lecture_hours != null ? `${item.lecture_hours}h Lec` : null,
        item.tutorial_hours != null ? `${item.tutorial_hours}h Tut` : null,
        item.lab_hours != null ? `${item.lab_hours}h Lab` : null,
      ]
        .filter(Boolean)
        .join(" + ");

      return {
        course_id: item.course_id,
        code: item.code,
        title: item.title,
        credits: item.credits == null ? "—" : Number(item.credits).toFixed(2),
        structure: structure || "—",
        prereqText: satisfied?.required_course_code
          ? `${satisfied.required_course_code} ${satisfied.letter || ""}`.trim()
          : "—",
        eligibility: item.eligibility,
      };
    });
  }, [dashboardData]);

  // Loading Skeleton State
  if (isLoading && !academicData) {
    return (
      <div className="flex flex-col gap-6 w-full" aria-busy="true">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
          <div className="space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-9 w-64" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-8 w-44 rounded-lg" />
            <Skeleton className="h-8 w-32 rounded-lg" />
          </div>
        </div>
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="lg:col-span-7 h-80 rounded-xl" />
          <Skeleton className="lg:col-span-5 h-80 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  // Error State
  if (isError) {
    return (
      <ErrorState
        error={error}
        onRetry={handleRefetch}
        title={t("error.title", { defaultValue: "Failed to load student dashboard" })}
        description={t("error.description", {
          defaultValue: "An error occurred while fetching your student records. Please try again.",
        })}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* 1. Header & Operational Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-on-surface-variant text-label-sm uppercase tracking-wider font-semibold">
            <span>
              {t("header.breadcrumb", {
                defaultValue: "Curriculum Workspace / Undergraduate Computer Science",
              })}
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-on-surface tracking-tight">
            {t("header.title", { defaultValue: "Student Dashboard" })}
          </h1>
          <p className="text-body-sm text-on-surface-variant">
            {t("header.welcome", {
              name: profile.fullName,
              defaultValue: `Welcome back, ${profile.fullName}`,
            })}{" "}
            —{" "}
            <span className="text-secondary font-medium">
              {t("header.subtitle", {
                defaultValue:
                  "Here is an overview of your academic progress, enrolled courses, and planning milestones.",
              })}
            </span>
          </p>
        </div>

        {/* Term & Quick Actions */}
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <div className="flex items-center gap-2 bg-surface-container-lowest px-3 py-1.5 rounded-lg border border-outline-variant shadow-sm text-label-sm">
            <span className="w-2 h-2 rounded-full bg-[#3D4F8C]" />
            <span className="font-semibold text-on-surface">
              {t("header.activeTerm", {
                term: termContext.termName,
                defaultValue: `Term: ${termContext.termName}`,
              })}
            </span>
            {termContext.auditCycle != null && (
              <>
                <span className="text-outline-variant">·</span>
                <span className="text-on-surface-variant text-body-xs">
                  {t("header.auditCycle", { cycle: termContext.auditCycle })}
                </span>
              </>
            )}
          </div>
          <Button
            variant="primary"
            onClick={() => window.print()}
            className="gap-1.5 shadow-sm bg-primary text-on-primary hover:bg-primary-container"
          >
            <Icon name="file_download" size={16} />
            <span>{t("header.exportAudit", { defaultValue: "Export Degree Audit" })}</span>
          </Button>
        </div>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4 text-body-sm text-on-surface-variant"
      >
        <Icon name="info" size={18} className="mt-0.5 shrink-0 text-primary" />
        <p>{t("dataNotice")}</p>
      </div>

      {/* 2. Notification Banner Strip */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center size-9 rounded-lg bg-[#FFF6E8] text-[#B54708] shrink-0">
            <Icon name="schedule" size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-on-surface text-label-md">
                {t("notificationBanner.title", {
                  defaultValue: "Degree Audit & Offering Forecast",
                })}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FFF6E8] text-[#B54708]">
                {t("demoLabel", { defaultValue: "Demo data" })}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              {t("notificationBanner.description", {
                defaultValue: "Fall 2026 forecast is in review by the Academic Curriculum Board.",
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAuditQueueOpen(true)}
            className="text-primary hover:text-primary-container font-semibold hover:bg-surface-container-low"
          >
            {t("notificationBanner.inspectQueue", { defaultValue: "Inspect Queue" })}
          </Button>
        </div>
      </div>

      {/* 3. Four Core Academic Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* GPA Card */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-label-sm font-semibold tracking-wider text-on-surface-variant uppercase">
              {t("summaryCards.gpa.label", { defaultValue: "Cumulative GPA" })}
            </span>
            <span className="grid size-9 place-items-center rounded-lg bg-surface-container-low text-primary">
              <Icon name="grade" size={20} />
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif text-3xl font-semibold text-on-surface tabular-nums">
                {summaryMetrics.cgpa}
              </span>
              <span className="text-body-sm text-outline font-medium">
                {t("summaryCards.gpa.scale", { defaultValue: "/ 4.00" })}
              </span>
            </div>
            <p className="mt-1 text-body-xs text-[#067647] font-semibold flex items-center gap-1">
              <Icon name="verified" size={13} />
              {standingLabel}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-outline-variant/60 flex items-center justify-between text-body-xs text-on-surface-variant">
            <span>
              {t("summaryCards.gpa.hint", {
                defaultValue: "Current cumulative grade point average",
              })}
            </span>
          </div>
        </div>

        {/* Degree Credits Card */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-label-sm font-semibold tracking-wider text-on-surface-variant uppercase">
              {t("summaryCards.credits.label", { defaultValue: "Degree Progress" })}
            </span>
            <span className="grid size-9 place-items-center rounded-lg bg-surface-container-low text-[#3D4F8C]">
              <Icon name="school" size={20} />
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="font-serif text-3xl font-semibold text-on-surface tabular-nums">
                {summaryMetrics.creditsPassed}
              </span>
              <span className="text-body-sm text-outline font-medium">
                {t("summaryCards.credits.total", {
                  total: summaryMetrics.graduationCredits,
                  defaultValue: `/ ${summaryMetrics.graduationCredits} total credits`,
                })}
              </span>
              <span className="text-label-sm font-semibold text-primary ms-auto font-mono">
                {summaryMetrics.progressPercent == null
                  ? "—"
                  : `${summaryMetrics.progressPercent}%`}
              </span>
            </div>
            <div className="mt-2">
              <ProgressBar value={progressValue} className="h-2" />
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-outline-variant/60 flex items-center justify-between text-body-xs text-on-surface-variant">
            <span>
              {summaryMetrics.creditsPassed === "—"
                ? "—"
                : t("summaryCards.credits.completed", { count: summaryMetrics.creditsPassed })}
            </span>
            <span className="font-semibold text-on-surface">
              {summaryMetrics.creditsRemaining === "—"
                ? "—"
                : t("summaryCards.credits.remaining", {
                    count: summaryMetrics.creditsRemaining,
                  })}
            </span>
          </div>
        </div>

        {/* Unresolved attempts card */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-label-sm font-semibold tracking-wider text-on-surface-variant uppercase">
              {t("summaryCards.courses.label", { defaultValue: "Courses awaiting grades" })}
            </span>
            <span className="grid size-9 place-items-center rounded-lg bg-surface-container-low text-primary">
              <Icon name="menu_book" size={20} />
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-3xl font-semibold text-on-surface tabular-nums">
                {summaryMetrics.unresolvedCount}
              </span>
              <span className="text-body-sm text-outline font-medium">
                {t("summaryCards.courses.count", {
                  count: summaryMetrics.unresolvedCount,
                })}
              </span>
            </div>
            <p className="mt-1 text-body-xs text-on-surface-variant">
              {t("summaryCards.courses.pending", { defaultValue: "Attempts with grades pending" })}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-outline-variant/60 flex items-center justify-between text-body-xs text-on-surface-variant">
            <span>
              {currentCourses
                .map((c) => c.code)
                .slice(0, 2)
                .join(", ") || "—"}
            </span>
            <button
              onClick={() => navigate(PATHS.student.myCourses)}
              className="text-primary hover:underline font-semibold"
            >
              {t("currentCourses.viewAll", { defaultValue: "View All" })} →
            </button>
          </div>
        </div>

        {/* Academic Standing Card */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-label-sm font-semibold tracking-wider text-on-surface-variant uppercase">
              {t("summaryCards.standing.label", { defaultValue: "Academic Standing" })}
            </span>
            <span className="grid size-9 place-items-center rounded-lg bg-[#E7F6EF] text-[#067647]">
              <Icon name="verified_user" size={20} />
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-1 rounded text-label-sm font-semibold bg-surface-container text-on-surface-variant">
                {standingLabel}
              </span>
            </div>
            <p className="mt-2 text-body-xs text-on-surface-variant">
              {summaryMetrics.standingBand
                ? t("summaryCards.standing.minimumCredits", {
                    min: summaryMetrics.standingBand.min_credits_passed,
                  })
                : t("summaryCards.standing.notScored", { defaultValue: "Not yet scored" })}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-outline-variant/60 flex items-center justify-between text-body-xs text-on-surface-variant font-mono">
            <span>ID: {profile.studentId}</span>
            <span>Cohort {profile.cohort}</span>
          </div>
        </div>
      </div>

      {/* 4. Main Two-Column Academic Matrix & Curriculum Insights Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Academic Status Card (7 columns) */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl border border-outline-variant p-6 shadow-sm flex flex-col justify-between">
          <div>
            {/* Student Identity Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-outline-variant gap-4">
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-lg bg-surface-container flex items-center justify-center ring-2 ring-[#3D4F8C] ring-offset-2 shrink-0">
                  <span className="font-serif font-bold text-primary text-lg">
                    {profile.initials}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-serif text-xl font-semibold text-on-surface">
                      {profile.fullName}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-container text-on-surface-variant">
                      {standingLabel}
                    </span>
                  </div>
                  <p className="text-body-xs text-on-surface-variant mt-0.5">
                    {profile.programName}
                    {profile.trackName && ` · ${profile.trackName}`}
                  </p>
                </div>
              </div>
              {profile.trackName && (
                <span className="text-label-sm text-outline font-mono self-start sm:self-auto bg-surface-container-low px-2 py-1 rounded border border-outline-variant/40">
                  {profile.trackName}
                </span>
              )}
            </div>

            {/* Academic Tokens Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-outline-variant">
              <div>
                <span className="block text-label-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  {t("academicProfile.studentId", { defaultValue: "Student ID" })}
                </span>
                <span className="block text-label-md font-semibold text-on-surface mt-1 font-mono">
                  {profile.studentId}
                </span>
              </div>
              <div>
                <span className="block text-label-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  {t("academicProfile.cohort", { defaultValue: "Cohort" })}
                </span>
                <span className="block text-label-md font-semibold text-on-surface mt-1">
                  {profile.cohort}
                </span>
              </div>
              <div>
                <span className="block text-label-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  {t("academicProfile.bylaw", { defaultValue: "Bylaw" })}
                </span>
                <span className="block text-label-md font-semibold text-on-surface mt-1">
                  {profile.bylaw}
                </span>
              </div>
              <div>
                <span className="block text-label-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  {t("academicProfile.standing", { defaultValue: "Standing" })}
                </span>
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-container text-on-surface-variant">
                  {standingLabel}
                </span>
              </div>
            </div>

            {/* Degree Progress Breakdown */}
            <div className="pt-5">
              <div className="flex items-baseline justify-between mb-2">
                <div>
                  <span className="font-semibold text-label-md text-on-surface">
                    {t("academicProgress.title", { defaultValue: "Degree Progress (Credits)" })}
                  </span>
                  <span className="text-body-xs text-on-surface-variant ms-2">
                    {t("summaryCards.credits.hint", {
                      defaultValue: "Foundational & Core Allocation",
                    })}
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-serif text-lg font-bold text-on-surface">
                    {summaryMetrics.creditsPassed}
                  </span>
                  <span className="text-body-sm text-outline">
                    / {summaryMetrics.graduationCredits} credits
                  </span>
                  <span className="text-label-sm font-semibold text-primary ms-2 font-mono">
                    {summaryMetrics.progressPercent == null
                      ? "—"
                      : `${summaryMetrics.progressPercent}%`}
                  </span>
                </div>
              </div>

              {/* Progress Bar Track */}
              <div className="w-full bg-surface-container h-3 rounded-full overflow-hidden flex">
                <div
                  className="grow-x bg-[#3D4F8C] h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, progressValue))}%`,
                  }}
                />
              </div>

              <div className="flex flex-wrap justify-between items-center text-body-xs text-on-surface-variant mt-2.5 pt-1 gap-2">
                <span>
                  {t("academicProgress.remaining", { defaultValue: "Remaining Requirement" })}:{" "}
                  <strong className="text-on-surface font-semibold">
                    {summaryMetrics.creditsRemaining} cr
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Footer Milestone */}
          <div className="mt-6 pt-4 border-t border-outline-variant flex flex-col sm:flex-row items-start sm:items-center justify-between text-body-xs text-outline gap-2">
            <span className="flex items-center gap-1.5 text-on-surface-variant">
              <Icon name="info" size={16} className="text-primary" />
              {t("academicProgress.source", {
                defaultValue: "Official academic metrics from your academic record.",
              })}
            </span>
            <button
              onClick={() => navigate(PATHS.student.academicData)}
              className="text-primary hover:underline font-semibold inline-flex items-center gap-0.5 text-label-sm"
            >
              {t("academicProgress.viewBylawMatrix", { defaultValue: "View full bylaw matrix" })}
              <Icon name="arrow_forward" size={14} />
            </button>
          </div>
        </div>

        {/* Curriculum Domain Breakdown (5 columns) */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl border border-outline-variant p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-outline-variant">
              <div>
                <span className="font-serif text-lg font-semibold text-on-surface">
                  {t("academicProgress.domainBreakdown", {
                    defaultValue: "Curriculum Domain Breakdown",
                  })}
                </span>
                <span className="ms-2 rounded bg-surface-container px-2 py-0.5 text-[11px] font-semibold text-on-surface-variant">
                  {t("demoLabel", { defaultValue: "Demo data" })}
                </span>
                <p className="text-body-xs text-on-surface-variant mt-0.5">
                  {t("academicProgress.subtitle", {
                    defaultValue: "Completed vs. Mandated Component Distribution",
                  })}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-surface-container-low text-on-surface border border-outline-variant/40">
                {profile.bylaw}
              </span>
            </div>

            {/* Donut and Metric Distribution */}
            <div className="py-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              {/* Donut Chart */}
              <div className="flex flex-col items-center justify-center">
                <div className="relative size-24">
                  <svg className="size-full transform -rotate-90" viewBox="0 0 36 36">
                    <path
                      className="text-surface-container"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.8"
                    />
                    <path
                      className="ring-draw text-[#3D4F8C]"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      strokeDasharray={`${progressValue}, 100`}
                      strokeLinecap="round"
                      strokeWidth="3.8"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-serif font-bold text-on-surface text-lg">
                      {summaryMetrics.creditsPassed}
                    </span>
                    <span className="text-[9px] uppercase tracking-tighter text-outline font-semibold">
                      {t("academicProgress.completed", { defaultValue: "Completed" })}
                    </span>
                  </div>
                </div>
                <span className="text-label-xs font-semibold text-on-surface mt-1.5">
                  {t("academicProgress.totalPace", { defaultValue: "Total Pace" })}
                </span>
              </div>

              {/* Detail Domain Metric Bars */}
              <div className="sm:col-span-2 space-y-3">
                {domainBreakdown.length === 0 ? (
                  <EmptyState
                    title={t("academicProgress.domainUnavailable", {
                      defaultValue: "Demo breakdown unavailable.",
                    })}
                  />
                ) : domainBreakdown.map((domain, i) => (
                  <div key={i}>
                    <div className="flex justify-between text-body-xs mb-1">
                      <span className="text-on-surface-variant font-medium">{domain.name}</span>
                      <span className="font-mono text-on-surface font-semibold">
                        {domain.passed ?? "—"} / {domain.required ?? "—"} cr
                      </span>
                    </div>
                    <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "grow-x h-full rounded-full transition-all duration-500",
                          domain.colorClass || "bg-primary",
                        )}
                        style={{
                          width: `${Math.min(100, Math.max(0, domain.percent ?? 0))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Academic Advisory Pin */}
          <div className="bg-surface-container-low rounded-lg p-3 border border-outline-variant flex items-center justify-between text-body-xs">
            <div className="flex items-center gap-2">
              <Icon name="support_agent" size={16} className="text-primary" />
              <span className="text-on-surface-variant font-medium">
                {t("alerts.advisorPin", { defaultValue: "Academic Advisory:" })}
              </span>
              <span className="font-semibold text-primary">
                {t("alerts.advisorUnavailable", { defaultValue: "Not available" })}
              </span>
            </div>
            <button
              onClick={() => navigate(PATHS.help)}
              className="text-primary hover:underline font-semibold"
            >
              {t("alerts.contact", { defaultValue: "Contact" })}
            </button>
          </div>
        </div>
      </div>

      {/* 5. My Current Courses Section */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-outline-variant gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-xl font-semibold text-on-surface">
                {t("currentCourses.title", { defaultValue: "Attempts awaiting grades" })}
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-container-high text-primary">
                {summaryMetrics.unresolvedCount}
                {" "}
                {t("currentCourses.pending", { defaultValue: "Pending" })}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              {t("currentCourses.subtitle", {
                defaultValue: "Course attempts recorded without a final grade.",
              })}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(PATHS.student.myCourses)}
            className="self-start sm:self-auto gap-1 border-outline-variant"
          >
            <span>{t("currentCourses.viewAll", { defaultValue: "View All Courses" })}</span>
            <Icon name="arrow_forward" size={14} />
          </Button>
        </div>

        {currentCourses.length === 0 ? (
          <EmptyState
            title={t("currentCourses.empty", {
              defaultValue: "No unresolved course attempts.",
            })}
          />
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-surface-container border-b border-outline-variant text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-2.5 px-3">
                    {t("currentCourses.code", { defaultValue: "Course Code" })}
                  </th>
                  <th className="py-2.5 px-3">
                    {t("currentCourses.courseTitle", { defaultValue: "Course Title" })}
                  </th>
                  <th className="py-2.5 px-3">
                    {t("currentCourses.credits", { defaultValue: "Credits" })}
                  </th>
                  <th className="py-2.5 px-3">
                    {t("currentCourses.term", { defaultValue: "Term" })}
                  </th>
                  <th className="py-2.5 px-3">
                    {t("currentCourses.status", { defaultValue: "Status" })}
                  </th>
                  <th className="py-2.5 px-3 text-end">
                    {t("currentCourses.action", { defaultValue: "Action" })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant text-body-sm">
                {currentCourses.map((c) => (
                  <tr
                    key={c.course_id}
                    className="hover:bg-surface-container-low transition-colors"
                  >
                    <td className="py-3 px-3 font-semibold text-primary font-mono">
                      <span className="flex items-center gap-1">{c.code}</span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-on-surface">{c.title}</td>
                    <td className="py-3 px-3 font-mono">{c.credits ?? "—"}</td>
                    <td className="py-3 px-3 text-on-surface-variant">{c.termLabel}</td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-container text-on-surface-variant">
                        {t("currentCourses.pendingGrade", { defaultValue: "Grade pending" })}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-end">
                      <button
                        onClick={() => navigate(PATHS.student.myCourses)}
                        className="px-2.5 py-1 bg-surface-container-lowest border border-outline-variant rounded hover:bg-surface-container text-label-sm text-primary transition-colors"
                      >
                        {t("currentCourses.details", { defaultValue: "Details" })}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. Expected Course Offerings Section */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-outline-variant gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-xl font-semibold text-on-surface">
                {t("expectedOfferings.title", { defaultValue: "Expected Offerings" })}
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#E7F6EF] text-[#067647]">
                {t("demoLabel", { defaultValue: "Demo data" })}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              {t("expectedOfferings.subtitle", {
                defaultValue: "Course forecasts are mock data and are not authoritative.",
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <div className="flex items-center gap-2">
              <span className="text-label-sm text-on-surface-variant">
                {t("expectedOfferings.filterCohort", { defaultValue: "Filter cohort:" })}
              </span>
              <select
                value={selectedCohort}
                onChange={(e) => setSelectedCohort(e.target.value)}
                className="h-8 px-2 bg-surface-container-lowest border border-outline-variant rounded text-label-sm text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="standard">{t("expectedOfferings.standardCohort")}</option>
                <option value="honors">{t("expectedOfferings.honorsCohort")}</option>
              </select>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(PATHS.student.expectedOfferings)}
              className="gap-1 border-outline-variant"
            >
              <span>
                {t("expectedOfferings.exploreOfferings", { defaultValue: "Explore All" })}
              </span>
              <Icon name="arrow_forward" size={14} />
            </Button>
          </div>
        </div>

        {/* Expected Offerings Table */}
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="bg-surface-container border-b border-outline-variant text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                <th className="py-2.5 px-3">
                  {t("expectedOfferings.code", { defaultValue: "Course Code" })}
                </th>
                <th className="py-2.5 px-3">
                  {t("expectedOfferings.courseTitle", { defaultValue: "Course Title" })}
                </th>
                <th className="py-2.5 px-3">
                  {t("expectedOfferings.credits", { defaultValue: "Credits" })}
                </th>
                <th className="py-2.5 px-3">
                  {t("expectedOfferings.structure", { defaultValue: "Structure" })}
                </th>
                <th className="py-2.5 px-3">
                  {t("expectedOfferings.prerequisites", {
                    defaultValue: "Prerequisite Satisfaction",
                  })}
                </th>
                <th className="py-2.5 px-3">
                  {t("expectedOfferings.status", { defaultValue: "Status" })}
                </th>
                <th className="py-2.5 px-3 text-end">
                  {t("expectedOfferings.actions", { defaultValue: "Actions" })}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant text-body-sm">
              {expectedOfferings.length ? expectedOfferings.map((offering) => (
                <tr
                  key={offering.course_id}
                  className="hover:bg-surface-container-low transition-colors"
                >
                  <td className="py-3 px-3 font-semibold text-primary font-mono">
                    <button
                      onClick={() => navigate(`/student/expected-offerings/${offering.course_id}`)}
                      className="hover:underline flex items-center gap-1 text-start"
                    >
                      {offering.code}
                      <Icon name="open_in_new" size={13} className="text-outline" />
                    </button>
                  </td>
                  <td className="py-3 px-3 font-semibold text-on-surface">{offering.title}</td>
                  <td className="py-3 px-3 font-mono">{offering.credits}</td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] bg-surface-container text-on-surface-variant border border-outline-variant">
                      <Icon name="schedule" size={12} />
                      {offering.structure}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-on-surface">{offering.prereqText}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-container text-on-surface-variant">
                      {offering.eligibility
                        ? t(`expectedOfferings.eligibility.${offering.eligibility}`, {
                            defaultValue: offering.eligibility,
                          })
                        : "—"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-end">
                    <button
                      onClick={() => navigate(PATHS.student.expectedOfferings)}
                      className="px-2.5 py-1 bg-surface-container-lowest border border-outline-variant rounded hover:bg-surface-container text-label-sm text-primary transition-colors font-semibold"
                    >
                      {t("expectedOfferings.sectionSlots", { defaultValue: "Section slots" })}
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={7} className="py-4">
                    <EmptyState
                      title={t("expectedOfferings.empty", {
                        defaultValue: "No demo offerings are available.",
                      })}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footnotes */}
        <div className="mt-4 pt-3 border-t border-outline-variant text-body-xs text-on-surface-variant">
          {t("expectedOfferings.notAuthoritative", {
            defaultValue: "Demonstration only; not an official course forecast.",
          })}
        </div>
      </div>

      {/* 7. Provisional Section Timetable Matrix */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-outline-variant gap-3">
          <div className="flex items-center gap-2">
            <Icon name="calendar_view_week" size={20} className="text-primary" />
            <h3 className="font-serif text-xl font-semibold text-on-surface">
              {t("schedule.title")}
            </h3>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-container text-on-surface-variant">
              {t("demoLabel")}
            </span>
          </div>
          <div className="flex items-center gap-3 text-body-xs text-on-surface-variant flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-primary" /> CSCI 207
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-[#3D4F8C]" /> MATH 201
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded bg-surface-container border border-outline-variant" />{" "}
              {t("schedule.openSlot")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center text-body-xs pt-4 font-mono">
          <div className="p-2 font-semibold text-on-surface-variant uppercase bg-surface-container rounded">
            {t("schedule.timeDay")}
          </div>
          <div className="p-2 font-semibold text-on-surface-variant uppercase bg-surface-container rounded">
            {t("schedule.days.sunday")}
          </div>
          <div className="p-2 font-semibold text-on-surface-variant uppercase bg-surface-container rounded">
            {t("schedule.days.monday")}
          </div>
          <div className="p-2 font-semibold text-on-surface-variant uppercase bg-surface-container rounded">
            {t("schedule.days.tuesday")}
          </div>
          <div className="p-2 font-semibold text-on-surface-variant uppercase bg-surface-container rounded">
            {t("schedule.days.wednesday")}
          </div>
          <div className="p-2 font-semibold text-on-surface-variant uppercase bg-surface-container rounded">
            {t("schedule.days.thursday")}
          </div>

          {/* Slot 08:30 - 10:00 */}
          <div className="p-2 bg-surface-container-low rounded border border-outline-variant flex items-center justify-center text-outline">
            08:30 - 10:00
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border-s-4 border-s-primary border border-outline-variant text-start">
            <strong className="text-primary block font-mono">CSCI 207-L1</strong>
            <span className="text-[10px] text-on-surface-variant">Hall 301 · Dr. Tarek</span>
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border-s-4 border-s-primary border border-outline-variant text-start">
            <strong className="text-primary block font-mono">CSCI 207-L2</strong>
            <span className="text-[10px] text-on-surface-variant">Hall 301 · Dr. Tarek</span>
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>

          {/* Slot 10:15 - 11:45 */}
          <div className="p-2 bg-surface-container-low rounded border border-outline-variant flex items-center justify-center text-outline">
            10:15 - 11:45
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border-s-4 border-s-[#3D4F8C] border border-outline-variant text-start">
            <strong className="text-[#3D4F8C] block font-mono">MATH 201-L1</strong>
            <span className="text-[10px] text-on-surface-variant">Auditorium B · Dr. Noha</span>
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border-s-4 border-s-[#3D4F8C] border border-outline-variant text-start">
            <strong className="text-[#3D4F8C] block font-mono">MATH 201-L2</strong>
            <span className="text-[10px] text-on-surface-variant">Auditorium B · Dr. Noha</span>
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>

          {/* Slot 12:00 - 13:30 */}
          <div className="p-2 bg-surface-container-low rounded border border-outline-variant flex items-center justify-center text-outline">
            12:00 - 13:30
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-start">
            <strong className="text-on-surface block font-mono text-[11px]">CSCI 207-T01</strong>
            <span className="text-[10px] text-on-surface-variant">Lab 12 · Eng. Samar</span>
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-start">
            <strong className="text-on-surface block font-mono text-[11px]">MATH 201-T01</strong>
            <span className="text-[10px] text-on-surface-variant">Tut Room 4 · Eng. Hany</span>
          </div>
          <div className="p-2 bg-surface-container-lowest rounded border border-outline-variant text-outline flex items-center justify-center">
            --
          </div>
        </div>
      </div>

      {/* 8. Quick Actions Navigation Grid */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-6 shadow-sm">
        <div className="pb-4 border-b border-outline-variant">
          <h2 className="font-serif text-xl font-semibold text-on-surface">
            {t("quickActions.title", { defaultValue: "Quick Actions" })}
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-0.5">
            {t("quickActions.subtitle", {
              defaultValue: "Direct access to key academic tools and planning resources",
            })}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {/* Action 1: Academic Data */}
          <div
            onClick={() => navigate(PATHS.student.academicData)}
            className="lift p-4 rounded-xl border border-outline-variant/70 hover:border-primary/50 hover:bg-surface-container-low cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="size-10 rounded-lg bg-surface-container grid place-items-center text-primary group-hover:bg-primary group-hover:text-on-primary transition-colors">
                <Icon name="school" size={20} />
              </span>
              <Icon
                name="arrow_forward"
                size={16}
                className="text-outline group-hover:text-primary transition-colors"
              />
            </div>
            <div>
              <h4 className="font-semibold text-label-md text-on-surface group-hover:text-primary transition-colors">
                {t("quickActions.academicData", { defaultValue: "Academic Data" })}
              </h4>
              <p className="text-body-xs text-on-surface-variant mt-1">
                {t("quickActions.academicDataDesc", {
                  defaultValue: "Inspect transcripts, passed terms, and bylaw requirements",
                })}
              </p>
            </div>
          </div>

          {/* Action 2: My Courses */}
          <div
            onClick={() => navigate(PATHS.student.myCourses)}
            className="lift p-4 rounded-xl border border-outline-variant/70 hover:border-primary/50 hover:bg-surface-container-low cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="size-10 rounded-lg bg-surface-container grid place-items-center text-[#3D4F8C] group-hover:bg-[#3D4F8C] group-hover:text-on-primary transition-colors">
                <Icon name="menu_book" size={20} />
              </span>
              <Icon
                name="arrow_forward"
                size={16}
                className="text-outline group-hover:text-primary transition-colors"
              />
            </div>
            <div>
              <h4 className="font-semibold text-label-md text-on-surface group-hover:text-primary transition-colors">
                {t("quickActions.myCourses", { defaultValue: "My Courses" })}
              </h4>
              <p className="text-body-xs text-on-surface-variant mt-1">
                {t("quickActions.myCoursesDesc", {
                  defaultValue: "Review your degree roadmap and remaining graduation courses",
                })}
              </p>
            </div>
          </div>

          {/* Action 3: Expected Offerings */}
          <div
            onClick={() => navigate(PATHS.student.expectedOfferings)}
            className="lift p-4 rounded-xl border border-outline-variant/70 hover:border-primary/50 hover:bg-surface-container-low cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="size-10 rounded-lg bg-surface-container grid place-items-center text-primary group-hover:bg-primary group-hover:text-on-primary transition-colors">
                <Icon name="calendar_month" size={20} />
              </span>
              <Icon
                name="arrow_forward"
                size={16}
                className="text-outline group-hover:text-primary transition-colors"
              />
            </div>
            <div>
              <h4 className="font-semibold text-label-md text-on-surface group-hover:text-primary transition-colors">
                {t("quickActions.expectedOfferings", { defaultValue: "Expected Offerings" })}
              </h4>
              <p className="text-body-xs text-on-surface-variant mt-1">
                {t("quickActions.expectedOfferingsDesc", {
                  defaultValue: "Discover projected course offerings for upcoming semesters",
                })}
              </p>
            </div>
          </div>

          {/* Action 4: Notifications & Advising */}
          <div
            onClick={() => navigate(PATHS.notifications)}
            className="lift p-4 rounded-xl border border-outline-variant/70 hover:border-primary/50 hover:bg-surface-container-low cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="size-10 rounded-lg bg-surface-container grid place-items-center text-[#B54708] group-hover:bg-[#B54708] group-hover:text-on-primary transition-colors">
                <Icon name="notifications" size={20} />
              </span>
              <Icon
                name="arrow_forward"
                size={16}
                className="text-outline group-hover:text-primary transition-colors"
              />
            </div>
            <div>
              <h4 className="font-semibold text-label-md text-on-surface group-hover:text-primary transition-colors">
                {t("quickActions.notifications", { defaultValue: "Notifications" })}
              </h4>
              <p className="text-body-xs text-on-surface-variant mt-1">
                {t("quickActions.notificationsDesc", {
                  defaultValue: "Review academic announcements and registration updates",
                })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Queue Details Dialog */}
      <Dialog
        open={auditQueueOpen}
        onClose={() => setAuditQueueOpen(false)}
        title={t("notificationBanner.title", {
          defaultValue: "Degree Audit & Offering Forecast Queue",
        })}
        description={t("auditQueue.demoDescription")}
        className="max-w-xl"
      >
        <div className="space-y-4 py-2">
          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-label-sm font-semibold text-on-surface">
                {t("demoLabel")}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant">
              {t("auditQueue.demoNotice")}
            </p>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAuditQueueOpen(false)}>
              {t("auditQueue.close")}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setAuditQueueOpen(false);
                navigate(PATHS.student.expectedOfferings);
              }}
            >
              {t("auditQueue.explore")}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
