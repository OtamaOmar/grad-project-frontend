import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { getRunCourse } from "@/services/api/coordinator/forecastRuns";
import { formatNumber } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import { termName } from "./forecastLabels";
import { COMPONENTS, downloadForecastCsv, forecastUrl, useForecastContext } from "./forecastData";

export default function CourseForecastDetailsPage() {
  const { t } = useTranslation("coordinatorForecasts");
  const { t: management } = useTranslation("coordinatorManagement");
  const { courseId } = useParams();
  const context = useForecastContext();
  const { run, runId, termId } = context;
  const query = useQuery({
    queryKey: ["coordinator", "course", runId, courseId],
    enabled: run?.status === "completed",
    queryFn: () => getRunCourse(runId, courseId),
  });
  const back = (
    <Button
      as={Link}
      to={forecastUrl(PATHS.coordinator.courseForecasts, { termId, runId })}
      variant="ghost"
      icon="arrow_back"
    >
      {t("courseForecasts")}
    </Button>
  );
  const course = query.data;
  if (context.pending || context.error) return <ForecastState {...context} />;
  if (!run)
    return (
      <>
        {back}
        <ForecastState empty={context.requestedRun ? "runNotFound" : "noRun"} />
      </>
    );
  if (run.status !== "completed")
    return (
      <>
        {back}
        <Alert
          tone={run.status === "failed" ? "danger" : "info"}
          title={t(`statuses.${run.status}`, { defaultValue: t("unknown") })}
        >
          {t(run.status === "failed" ? "runFailed" : "resultsPending")}
        </Alert>
      </>
    );
  if (query.isPending || query.isError)
    return (
      <>
        {back}
        <ForecastState
          pending={query.isPending}
          error={query.isError && query.error.status !== 404}
          empty="courseNotFound"
          retry={query.refetch}
        />
      </>
    );

  const evidence = course.by_rule ?? [];
  const reasons = course.unresolved_reasons ?? [];
  const name = course.course ?? {};
  const reasonLabel = (reason) => t(`reasons.${reason}`, { defaultValue: t("unknown") });
  const ruleColumns = [
    { key: "rule", header: t("rules"), render: (row) => formatNumber(row.rule_number) },
    { key: "lines", header: t("evidenceLines"), render: (row) => formatNumber(row.line_count) },
    {
      key: "trimmed",
      header: t("trimmed"),
      render: (row) => formatNumber(row.trimmed_by_cap_count),
    },
  ];
  const reasonColumns = [
    { key: "reason", header: t("reason"), render: (row) => reasonLabel(row.unresolved_reason) },
    { key: "lines", header: t("evidenceLines"), render: (row) => formatNumber(row.line_count) },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>{back}</div>
      <PageHeader
        title={t("courseDetails", { code: name.code ?? courseId })}
        description={name.title}
        meta={
          <div className="flex flex-wrap gap-2">
            <Badge tone="outline">{termName(t, run)}</Badge>
            <Badge tone="outline">
              {t(`bylaws.${name.bylaw_code}`, { defaultValue: t("unknown") })}
            </Badge>
            <Badge tone={course.is_incomplete ? "warning" : "success"}>
              {t(course.is_incomplete ? "incomplete" : "complete")}
            </Badge>
          </div>
        }
        actions={
          <Button
            variant="secondary"
            icon="download"
            disabled={!evidence.length && !reasons.length}
            onClick={() =>
              downloadForecastCsv("course-forecast-evidence", [
                [t("rules"), t("evidenceLines"), t("trimmed")],
                ...evidence.map((row) => [
                  row.rule_number,
                  row.line_count,
                  row.trimmed_by_cap_count,
                ]),
                [],
                [t("reason"), t("evidenceLines")],
                ...reasons.map((row) => [reasonLabel(row.unresolved_reason), row.line_count]),
              ])
            }
          >
            {t("export")}
          </Button>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button
          as={Link}
          to={forecastUrl(PATHS.coordinator.decisions, { termId, runId, courseId })}
          icon="fact_check"
        >
          {management("decisionTitle")}
        </Button>
        <Button
          as={Link}
          to={forecastUrl(PATHS.coordinator.explain, { termId, runId, courseId })}
          variant="secondary"
          icon="psychology"
        >
          {management("explainRecord")}
        </Button>
        <Button
          as={Link}
          to={forecastUrl(PATHS.coordinator.rules, { courseId })}
          variant="secondary"
          icon="gavel"
        >
          {management("requisites")}
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("headcount")}
          value={formatNumber(course.predicted_headcount)}
          hint={t(`methods.${course.method}`, { defaultValue: t("unknown") })}
        />
        <StatCard
          label={t("evidenceLines")}
          value={formatNumber(
            course.line_count_total ?? evidence.reduce((total, row) => total + row.line_count, 0),
          )}
        />
        <StatCard
          label={t("trimmed")}
          value={formatNumber(
            course.trimmed_by_cap_total ??
              evidence.reduce((total, row) => total + row.trimmed_by_cap_count, 0),
          )}
        />
        <StatCard label={t("unresolved")} value={formatNumber(course.unresolved_pair_count)} />
      </div>
      <Card className="min-w-0">
        <CardHeader title={t("ruleEvidence")} subtitle={course.source_reference} />
        <DataTable
          columns={ruleColumns}
          rows={evidence}
          getRowId={(row) => row.rule_number}
          minWidth={440}
          caption={t("ruleEvidence")}
          empty={t("noEvidence")}
        />
      </Card>
      <Card className="min-w-0">
        <CardHeader title={t("unresolvedReasons")} />
        <DataTable
          columns={reasonColumns}
          rows={reasons}
          getRowId={(row) => row.unresolved_reason}
          minWidth={380}
          caption={t("unresolvedReasons")}
          empty={t("noReasons")}
        />
        <div className="flex flex-wrap gap-2 p-4">
          {[
            "null_cap_student_count",
            "first_year_undefined_student_count",
            "cap_flag_unknown_student_count",
          ].map((key) => (
            <Badge key={key} tone={course[key] > 0 ? "warning" : "neutral"}>
              {t(`gaps.${key}`)} · {formatNumber(course[key])}
            </Badge>
          ))}
        </div>
      </Card>
      <Card className="min-w-0">
        <CardHeader
          title={t("implied")}
          actions={
            <Button
              as={Link}
              iconEnd="arrow_forward"
              variant="secondary"
              to={forecastUrl(PATHS.coordinator.sections, { termId, runId, courseId })}
            >
              {t("sections")}
            </Button>
          }
        />
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          {COMPONENTS.map((type) => (
            <div key={type} className="rounded-lg bg-surface-container-low p-4">
              <span className="text-body-sm">{t(`components.${type}`)}</span>
              <strong className="block text-headline-sm">
                {formatNumber(course[`implied_${type}_sections`])}
              </strong>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
