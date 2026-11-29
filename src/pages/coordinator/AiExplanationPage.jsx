import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link } from "react-router";
import { Alert, Badge, Button, Card, CardHeader, PageHeader } from "@/components/ui";
import { env } from "@/config/env";
import { ExplainPanel } from "@/features/explain/ExplainPanel";
import { PATHS } from "@/routes/paths";
import { getRunCourse, listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { listOfferingDecisions } from "@/services/api/coordinator/offeringDecisions";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import { allPages, forecastUrl, useForecastContext } from "./forecastData";
import { termName } from "./forecastLabels";
import { DecisionFlags, ManagementFilter, RecordDetails } from "./ManagementControls";

const paths = PATHS.coordinator;
const contextualMock = env.useMocks && !env.realApiPaths.includes("/explanations");

export default function AiExplanationPage() {
  const { t } = useTranslation("coordinatorManagement");
  const { t: label } = useTranslation("coordinatorForecasts");
  const selection = useForecastContext();
  const [topic, setTopic] = useState("forecast");
  const { termId, runId, courseId, run, terms, setContext } = selection;
  const completed = run?.status === "completed";
  const courseList = useQuery({
    queryKey: ["coordinator", "courses", runId],
    enabled: completed,
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  const rows = courseList.data ?? [];
  const courseSelected = /^[1-9]\d*$/.test(courseId ?? "");
  const detail = useQuery({
    queryKey: ["coordinator", "course", runId, courseId],
    enabled: completed && rows.some((row) => String(row.course_id) === courseId),
    queryFn: () => getRunCourse(runId, courseId),
  });
  const decisions = useQuery({
    queryKey: ["coordinator", "decisions", termId],
    enabled: Boolean(termId && courseSelected),
    queryFn: () => allPages((page) => listOfferingDecisions({ termId, ...page })),
  });
  const record = decisions.data?.find((row) => String(row.course_id) === courseId);
  const course = detail.data?.course;
  const forecast = detail.data;
  const term = terms.data?.items.find((item) => item.id === termId);
  const route = { termId, runId, courseId };
  const options = rows.map((row) => ({
    value: row.course_id,
    label: `${row.course_code} · ${row.course_title}`,
  }));
  if (courseSelected && !options.some((item) => String(item.value) === courseId)) {
    options.push({ value: courseId, label: record?.course_code ?? courseId });
  }
  const lookupError = courseList.error ?? detail.error ?? decisions.error;
  const loading = courseList.isLoading || detail.isLoading || decisions.isLoading;
  const kind = record && (topic === "decision" || !forecast) ? "decision" : "forecast";
  const explanation = {
    ...(forecast && { run_id: runId }),
    ...((forecast || record) && { course_id: Number(courseId) }),
    ...(record && { decision_id: record.id }),
    ...((forecast || record) && { term_id: termId }),
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("explainTitle")}
        description={t("explainIntro")}
        meta={<Badge tone="outline">{t("readOnly")}</Badge>}
      />
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <Card className="p-4">
            <div className="space-y-3">
              {terms.data && <RunFields context={selection} />}
              {terms.data && (
                <ManagementFilter
                  label={t("course")}
                  value={courseId}
                  all={t("selectCourse")}
                  onChange={(value) =>
                    setContext({
                      ...(termId && { termId }),
                      ...(runId && { runId }),
                      ...(value && { courseId: value }),
                    })
                  }
                  options={options}
                />
              )}
              {selection.pending || selection.error ? <ForecastState {...selection} /> : null}
            </div>
          </Card>
          {loading || lookupError ? (
            <ForecastState
              pending={loading}
              error={lookupError}
              retry={() => {
                if (courseList.isError) courseList.refetch();
                if (detail.isError) detail.refetch();
                if (decisions.isError) decisions.refetch();
              }}
            />
          ) : (
            <Card className="min-w-0">
              <CardHeader title={t("explanationRecords")} />
              <div className="space-y-4 p-4">
                <RecordDetails
                  fields={[
                    [label("term"), termName(label, term ?? run)],
                    [label("run"), runId],
                    [t("course"), course?.code ?? record?.course_code],
                    [label("headcount"), formatNumber(forecast?.predicted_headcount)],
                    [label("unresolved"), formatNumber(forecast?.unresolved_pair_count)],
                    [t("source"), forecast?.source_reference],
                  ]}
                />
                {record && (
                  <div className="space-y-2 border-t border-outline-variant pt-4">
                    <h2 className="font-semibold">{t("storedDecision")}</h2>
                    <DecisionFlags row={record} />
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {record.decision_notes || "—"}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {record.approved_by_name ?? "—"} ·{" "}
                      {formatDate(record.approved_at, "datetime")}
                    </p>
                  </div>
                )}
                {!forecast && !record && (
                  <p className="text-body-sm text-on-surface-variant">{t("noExplanationRecord")}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {forecast && (
                    <Button
                      as={Link}
                      variant="secondary"
                      to={forecastUrl(
                        generatePath(paths.courseForecastDetails, { courseId }),
                        route,
                      )}
                    >
                      {label("viewEvidence")}
                    </Button>
                  )}
                  {courseSelected && termId && (
                    <Button as={Link} variant="secondary" to={forecastUrl(paths.decisions, route)}>
                      {t("decisionTitle")}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>
        <Card className="min-w-0 overflow-hidden">
          {forecast && record && (
            <div className="p-4">
              <ManagementFilter
                label={t("explanationTopic")}
                value={kind}
                onChange={setTopic}
                options={[
                  { value: "forecast", label: label("courseForecasts") },
                  { value: "decision", label: t("storedDecision") },
                ]}
              />
            </div>
          )}
          <ExplainPanel
            key={kind + JSON.stringify(explanation)}
            role="coordinator"
            kind={kind}
            context={contextualMock ? explanation : undefined}
            disabled={
              selection.pending ||
              loading ||
              Boolean(!contextualMock || lookupError || (!forecast && !record))
            }
          />
        </Card>
      </div>
      {contextualMock ? (
        <Alert tone="info">{t("mockExplanation")}</Alert>
      ) : (
        <Alert tone="warning">{t("contextUnavailable")}</Alert>
      )}
    </div>
  );
}
