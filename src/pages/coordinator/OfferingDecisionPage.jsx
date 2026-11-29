import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Field,
  Input,
  PageHeader,
  StatCard,
  Textarea,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { getRunCourse, listRunCourses } from "@/services/api/coordinator/forecastRuns";
import {
  listOfferingDecisions,
  saveOfferingDecision,
} from "@/services/api/coordinator/offeringDecisions";
import { getCourseRules } from "@/services/api/coordinator/rules";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import { allPages, COMPONENTS, forecastUrl, useForecastContext } from "./forecastData";
import { DecisionFlags, ManagementFilter, ManagementSearch } from "./ManagementControls";

const paths = PATHS.coordinator;
const flagKey = (type) => `${type}_open`;
const countKey = (type) => `implied_${type}_sections`;
const positiveId = (value) => /^[1-9]\d*$/.test(value ?? "") && Number.isSafeInteger(Number(value));

export default function OfferingDecisionPage() {
  const { t } = useTranslation("coordinatorManagement");
  const context = useForecastContext();
  const { termId, runId, courseId, requestedRun, setContext, terms } = context;
  const [search, setSearch] = useState("");
  const [lookupId, setLookupId] = useState("");
  const completed = context.run?.status === "completed";
  const forecasts = useQuery({
    queryKey: ["coordinator", "courses", runId],
    enabled: completed,
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  const saved = useQuery({
    queryKey: ["coordinator", "decisions", termId],
    enabled: positiveId(termId),
    queryFn: () => allPages((page) => listOfferingDecisions({ termId, ...page })),
  });
  const record = saved.data?.find((row) => String(row.course_id) === courseId);
  const forecast = forecasts.data?.find((row) => String(row.course_id) === courseId);
  const course = useQuery({
    queryKey: ["coordinator", "course-rules", courseId],
    enabled:
      positiveId(courseId) &&
      !record &&
      !forecast &&
      saved.isSuccess &&
      (!completed || forecasts.isSuccess),
    queryFn: () => getCourseRules(Number(courseId)),
  });
  const catalog = course.data?.course;
  const options = [
    ...new Map(
      [...(saved.data ?? []), ...(forecasts.data ?? [])].map((row) => [
        row.course_id,
        `${row.course_code} · ${row.course_title}`,
      ]),
    ).entries(),
  ];
  if (catalog && !options.some(([id]) => id === catalog.id))
    options.push([catalog.id, `${catalog.code} · ${catalog.title}`]);
  const selected = options.filter(
    ([id, label]) =>
      String(id) === courseId || label.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const invalidRun = requestedRun && (!context.run || !completed) && !context.pending;
  const linkContext = { termId, runId: runId ?? requestedRun, courseId };
  const courseName = forecast?.course_code ?? record?.course_code ?? catalog?.code;
  const waiting = saved.isLoading || forecasts.isLoading || course.isLoading;
  const queryError = saved.error ?? forecasts.error ?? course.error;

  function selectCourse(id) {
    setContext({
      ...(termId && { termId }),
      ...((runId ?? requestedRun) && { runId: runId ?? requestedRun }),
      ...(id && { courseId: id }),
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("decisionTitle")}
        description={t("decisionIntro")}
        actions={
          <Button
            as={Link}
            variant="secondary"
            icon="history"
            to={forecastUrl(paths.decisionHistory, { termId, courseId })}
          >
            {t("historyTitle")}
          </Button>
        }
      />
      <Card className="space-y-4 p-4">
        {terms.data ? (
          <RunFields context={context} />
        ) : terms.isPending ? (
          <ForecastState pending />
        ) : (
          <Field label={t("termId")}>
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={termId || ""}
                onChange={(event) =>
                  setContext(event.target.value ? { termId: event.target.value } : {})
                }
              />
            )}
          </Field>
        )}
        <div className="grid items-end gap-3 md:grid-cols-2">
          <ManagementSearch value={search} onChange={setSearch} />
          <ManagementFilter
            label={t("course")}
            value={courseId}
            onChange={selectCourse}
            all={t("selectCourse")}
            options={selected.map(([value, label]) => ({ value, label }))}
          />
        </div>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (positiveId(lookupId)) selectCourse(lookupId);
          }}
        >
          <Field label={t("courseId")}>
            {(props) => (
              <Input
                {...props}
                inputMode="numeric"
                value={lookupId}
                onChange={(event) => setLookupId(event.target.value)}
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" disabled={!positiveId(lookupId)}>
            {t("findCourse")}
          </Button>
        </form>
      </Card>
      {terms.data && (context.pending || context.error) ? (
        <ForecastState {...context} />
      ) : invalidRun ? (
        <ForecastState empty="runNotFound" />
      ) : waiting || queryError ? (
        <ForecastState
          pending={waiting}
          error={queryError?.status !== 404 && queryError}
          empty="courseNotFound"
          retry={() => {
            if (saved.isError) saved.refetch();
            if (forecasts.isError) forecasts.refetch();
            if (course.isError) course.refetch();
          }}
        />
      ) : courseName ? (
        <DecisionEditor
          key={`${termId}:${runId}:${courseId}`}
          context={linkContext}
          record={record}
          forecast={forecast}
          catalog={catalog}
          catalogComponents={course.data?.components}
          courseName={courseName}
        />
      ) : (
        <Alert tone="info">{t("selectCourseHelp")}</Alert>
      )}
    </div>
  );
}

function DecisionEditor({ context, record, forecast, catalog, catalogComponents, courseName }) {
  const { t } = useTranslation("coordinatorManagement");
  const { t: label } = useTranslation("coordinatorForecasts");
  const client = useQueryClient();
  const [draft, setDraft] = useState({});
  const [notes, setNotes] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const { termId, courseId } = context;
  const detail = useQuery({
    queryKey: ["coordinator", "course", context.runId, String(courseId)],
    enabled: Boolean(forecast),
    queryFn: () => getRunCourse(context.runId, courseId),
  });
  const componentRows = detail.data?.components ?? record?.components ?? catalogComponents;
  const offered = componentRows?.map((row) => (typeof row === "string" ? row : row.component_type));
  const supported = offered?.length ? offered : COMPONENTS;
  const source = forecast ?? record;
  const linkedForecastId = forecast?.offering_forecast_id ?? record?.offering_forecast_id;
  const values = Object.fromEntries(
    COMPONENTS.map((type) => {
      const key = flagKey(type);
      return [
        key,
        supported.includes(type)
          ? Object.hasOwn(draft, key)
            ? draft[key]
            : (record?.[key] ?? null)
          : null,
      ];
    }),
  );
  const text = (notes ?? record?.decision_notes ?? "").trim();
  const override = COMPONENTS.some(
    (type) =>
      source?.[countKey(type)] != null &&
      values[flagKey(type)] != null &&
      values[flagKey(type)] !== Number(source[countKey(type)]) > 0,
  );
  const mutation = useMutation({
    mutationFn: saveOfferingDecision,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["coordinator"] });
      setDraft({});
      setNotes(null);
      setAttempted(false);
    },
  });
  const needsNotes =
    override || mutation.error?.details?.fields?.decision_notes === "required_when_differs";
  const latest = mutation.data ?? record;

  function submit(event) {
    event.preventDefault();
    setAttempted(true);
    if ((needsNotes && !text) || mutation.isPending) return;
    mutation.mutate({
      course_id: Number(courseId),
      academic_term_id: Number(termId),
      ...values,
      ...(text && { decision_notes: text }),
      ...(linkedForecastId && { offering_forecast_id: linkedForecastId }),
    });
  }

  if (forecast && (detail.isPending || detail.isError))
    return <ForecastState pending={detail.isPending} error={detail.error} retry={detail.refetch} />;

  const columns = [
    { key: "component", header: label("component"), render: (type) => label(`components.${type}`) },
    {
      key: "implied",
      header: label("implied"),
      render: (type) => formatNumber(source?.[countKey(type)]),
    },
    {
      key: "directive",
      header: t("directive"),
      render: (type) => {
        if (!supported.includes(type)) return label("noComponent");
        const key = flagKey(type);
        return (
          <ManagementFilter
            label={label(`components.${type}`)}
            value={String(values[key])}
            onChange={(value) => {
              mutation.reset();
              setDraft({ ...draft, [key]: value === "null" ? null : value === "true" });
            }}
            options={[
              { value: "null", label: t("undecided") },
              { value: "true", label: t("open") },
              { value: "false", label: t("closed") },
            ]}
          />
        );
      },
    },
  ];
  return (
    <form className="space-y-6" onSubmit={submit} noValidate>
      <div className="grid gap-4 md:grid-cols-2">
        <StatCard
          label={t("course")}
          value={<bdi>{courseName}</bdi>}
          hint={forecast?.course_title ?? record?.course_title ?? catalog?.title}
        />
        <StatCard
          label={label("headcount")}
          value={formatNumber(source?.predicted_headcount)}
          hint={t("projectionOnly")}
        />
      </div>
      <Card className="min-w-0">
        <CardHeader title={t("provisioning")} subtitle={t("decisionPolicy")} />
        {!offered?.length && (
          <div className="px-4">
            <Alert tone="info">{t("noComponentRecord")}</Alert>
          </div>
        )}
        <DataTable
          rows={COMPONENTS}
          columns={columns}
          getRowId={(type) => type}
          minWidth={560}
          caption={t("provisioning")}
        />
        <div className="space-y-4 p-4">
          {needsNotes && <Alert tone="warning">{t("notesRequired")}</Alert>}
          <Field
            label={t("notes")}
            required={needsNotes}
            error={attempted && needsNotes && !text ? t("notesRequired") : undefined}
          >
            {(props) => (
              <Textarea
                {...props}
                value={notes ?? record?.decision_notes ?? ""}
                onChange={(event) => {
                  mutation.reset();
                  setNotes(event.target.value);
                }}
              />
            )}
          </Field>
          {mutation.isError && !(needsNotes && !text) && (
            <Alert tone="danger">{t("saveError")}</Alert>
          )}
          {mutation.isSuccess && (
            <div role="status">
              <Alert tone="success">{t("saved")}</Alert>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" icon="save" loading={mutation.isPending}>
              {t("save")}
            </Button>
            {latest?.id && (
              <Button
                as={Link}
                variant="secondary"
                icon="psychology"
                to={forecastUrl(paths.explain, context)}
              >
                {t("explainRecord")}
              </Button>
            )}
          </div>
        </div>
      </Card>
      {latest && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{t("storedDecision")}</h2>
            {latest.differs_from_implied && <Badge tone="warning">{t("override")}</Badge>}
          </div>
          <DecisionFlags row={latest} />
          <p className="text-body-sm text-on-surface-variant">
            {latest.approved_by_name ?? "—"} · {formatDate(latest.approved_at, "datetime")}
          </p>
        </Card>
      )}
    </form>
  );
}
