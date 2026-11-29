import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { getRunCourseSections, listRunSections } from "@/services/api/coordinator/sections";
import { formatNumber } from "@/utils/format";
import { ForecastState, RunFields } from "./ForecastControls";
import {
  allPages,
  bylawTotals,
  BYLAW_CODES,
  COMPONENTS,
  downloadForecastCsv,
  forecastUrl,
  useForecastContext,
} from "./forecastData";

const paths = PATHS.coordinator;
const PAGE_SIZE = 10;

function SectionTable({ row }) {
  const { t } = useTranslation("coordinatorForecasts");
  const columns = [
    {
      key: "component",
      header: t("component"),
      render: (item) => t(`components.${item.component_type}`),
    },
    {
      key: "capacity",
      header: t("capacity"),
      render: (item) => formatNumber(item.exists ? item.class_size : null),
    },
    {
      key: "formula",
      header: t("formula"),
      render: (item) =>
        item.exists && item.class_size > 0 && row.predicted_headcount != null ? (
          <bdi>
            ⌈{formatNumber(row.predicted_headcount)} / {formatNumber(item.class_size)}⌉
          </bdi>
        ) : (
          "—"
        ),
    },
    {
      key: "sections",
      header: t("implied"),
      render: (item) => formatNumber(item.exists ? item.implied_sections : null),
    },
    {
      key: "status",
      header: t("status"),
      render: (item) =>
        t(
          !item.exists
            ? "noComponent"
            : item.implied_sections == null
              ? "unavailable"
              : "calculated",
        ),
    },
  ];
  return (
    <DataTable
      columns={columns}
      rows={row.components}
      getRowId={(item) => item.component_type}
      minWidth={530}
      caption={t("sections")}
    />
  );
}

export default function ForecastMatrix({ sections = false }) {
  const { t } = useTranslation("coordinatorForecasts");
  const context = useForecastContext();
  const { run, termId, runId, courseId } = context;
  const title = t(sections ? "sections" : "courseForecasts");
  const complete = run?.status === "completed";
  const rows = useQuery({
    queryKey: ["coordinator", sections ? "sections" : "courses", runId],
    enabled: complete,
    queryFn: () =>
      allPages((page) => (sections ? listRunSections(runId, page) : listRunCourses(runId, page))),
  });
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={title}
        description={t(sections ? "sectionsIntro" : "courseForecastsIntro")}
        actions={
          runId && (
            <Button
              as={Link}
              variant="secondary"
              to={forecastUrl(generatePath(paths.forecastRunDetails, { runId }), { termId })}
            >
              {t("runDetails")}
            </Button>
          )
        }
      />
      <Card className="p-4">
        <RunFields context={context} />
      </Card>
      {context.pending || context.error ? (
        <ForecastState {...context} />
      ) : !run ? (
        <ForecastState empty={context.requestedRun ? "runNotFound" : "noRun"} />
      ) : !complete ? (
        <Alert
          tone={run.status === "failed" ? "danger" : "info"}
          title={t(`statuses.${run.status}`, { defaultValue: t("unknown") })}
        >
          {t(run.status === "failed" ? "runFailed" : "resultsPending")}
        </Alert>
      ) : rows.isPending || rows.isError ? (
        <ForecastState pending={rows.isPending} error={rows.error} retry={rows.refetch} />
      ) : (
        <MatrixResults
          key={runId}
          rows={rows.data}
          sections={sections}
          termId={termId}
          runId={runId}
          courseId={courseId}
          closeCourse={() => context.setContext({ termId, runId })}
        />
      )}
    </div>
  );
}

function MatrixResults({ rows, sections, termId, runId, courseId, closeCourse }) {
  const { t } = useTranslation("coordinatorForecasts");
  const { t: management } = useTranslation("coordinatorManagement");
  const [search, setSearch] = useState("");
  const [bylaw, setBylaw] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const filtered = rows.filter(
    (row) =>
      `${row.course_code} ${row.course_title}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!bylaw || row.bylaw_code === bylaw) &&
      (!filter ||
        (sections ? row.has_components === (filter === "available") : row.method === filter)),
  );
  const selected =
    sections && courseId ? rows.find((row) => String(row.course_id) === courseId) : null;
  const selectedDetail = useQuery({
    queryKey: ["coordinator", "section", runId, courseId],
    enabled: Boolean(selected),
    queryFn: () => getRunCourseSections(runId, courseId),
  });
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const bylawName = (code) => t(`bylaws.${code}`, { defaultValue: t("unknown") });
  const available = sections ? ["available", "unavailable"] : ["rates", "simple_count"];
  const detailsUrl = (id) =>
    forecastUrl(generatePath(paths.courseForecastDetails, { courseId: id }), { termId, runId });
  const urlFor = (row) =>
    sections
      ? forecastUrl(paths.sections, { termId, runId, courseId: row.course_id })
      : detailsUrl(row.course_id);
  const count = (row, type) =>
    sections
      ? row.components.find((item) => item.component_type === type && item.exists)?.implied_sections
      : row[`implied_${type}_sections`];
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <Link className="font-semibold text-primary hover:underline" to={urlFor(row)}>
          <bdi>{row.course_code}</bdi>
          <span className="block text-on-surface-variant">{row.course_title}</span>
        </Link>
      ),
    },
    {
      key: "bylaw",
      header: t("bylaw"),
      render: (row) => <Badge tone="outline">{bylawName(row.bylaw_code)}</Badge>,
    },
    {
      key: "headcount",
      header: t("headcount"),
      align: "end",
      render: (row) => formatNumber(row.predicted_headcount),
    },
    ...(sections
      ? COMPONENTS.map((type) => ({
          key: type,
          header: t(`components.${type}`),
          render: (row) => formatNumber(count(row, type)),
        }))
      : [
          {
            key: "method",
            header: t("method"),
            render: (row) => t(`methods.${row.method}`, { defaultValue: t("unknown") }),
          },
          {
            key: "rules",
            header: t("rules"),
            render: (row) => row.rule_numbers?.map((rule) => formatNumber(rule)).join(" · ") || "—",
          },
        ]),
    {
      key: "status",
      header: t("status"),
      render: (row) => (
        <Badge tone={row.is_incomplete ? "warning" : "success"}>
          {t(row.is_incomplete ? "incomplete" : "complete")}
        </Badge>
      ),
    },
  ];
  function exportCsv() {
    downloadForecastCsv(sections ? "section-calculations" : "course-forecasts", [
      [
        t("course"),
        t("bylaw"),
        t("headcount"),
        ...COMPONENTS.map((type) => t(`components.${type}`)),
      ],
      ...filtered.map((row) => [
        row.course_code,
        bylawName(row.bylaw_code),
        row.predicted_headcount,
        ...COMPONENTS.map((type) => count(row, type)),
      ]),
    ]);
  }
  return (
    <>
      {sections && (
        <Alert tone="info" title={t("calculationPolicy")}>
          {t("calculationNote")}
        </Alert>
      )}
      {filtered.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {bylawTotals(filtered).map(({ bylaw, headcount }) => (
            <StatCard
              key={bylaw}
              label={bylawName(bylaw)}
              value={formatNumber(headcount)}
              hint={t("headcount")}
            />
          ))}
        </div>
      )}
      <Card className="min-w-0">
        <CardHeader
          title={t(sections ? "sectionMatrix" : "forecastMatrix")}
          actions={
            <Button
              variant="secondary"
              icon="download"
              disabled={!filtered.length}
              onClick={exportCsv}
            >
              {t("export")}
            </Button>
          }
        />
        <div className="grid items-end gap-3 p-4 sm:grid-cols-3">
          <SearchInput
            aria-label={t("search")}
            placeholder={t("search")}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <Field label={t("bylaw")}>
            {(props) => (
              <Select
                {...props}
                value={bylaw}
                onChange={(event) => {
                  setBylaw(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("allBylaws") },
                  ...BYLAW_CODES.map((value) => ({ value, label: bylawName(value) })),
                ]}
              />
            )}
          </Field>
          <Field label={t(sections ? "component" : "method")}>
            {(props) => (
              <Select
                {...props}
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("all") },
                  ...available.map((value) => ({
                    value,
                    label: sections ? t(value) : t(`methods.${value}`),
                  })),
                ]}
              />
            )}
          </Field>
        </div>
        <DataTable
          columns={columns}
          rows={filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
          getRowId={(row) => row.course_id}
          minWidth={700}
          caption={t(sections ? "sectionMatrix" : "forecastMatrix")}
          empty={t("noMatching")}
        />
        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          onPageChange={setPage}
        />
      </Card>
      {sections && courseId && (
        <Dialog
          open
          onClose={closeCourse}
          size="lg"
          title={
            selected ? t("courseSections", { code: selected.course_code }) : t("courseNotFound")
          }
          footer={
            selected && (
              <Button as={Link} variant="secondary" to={detailsUrl(courseId)}>
                {t("viewEvidence")}
              </Button>
            )
          }
        >
          {selected &&
            (selectedDetail.isPending || selectedDetail.isError ? (
              <ForecastState
                pending={selectedDetail.isPending}
                error={selectedDetail.error}
                retry={selectedDetail.refetch}
              />
            ) : (
              <>
                <SectionTable row={selectedDetail.data} />
                <Button
                  className="mt-3"
                  as={Link}
                  to={forecastUrl(paths.decisions, { termId, runId, courseId })}
                  icon="fact_check"
                >
                  {management("decisionTitle")}
                </Button>
              </>
            ))}
        </Dialog>
      )}
    </>
  );
}
