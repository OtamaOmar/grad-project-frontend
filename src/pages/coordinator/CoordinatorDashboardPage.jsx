import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useSearchParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  DataTable,
  Dialog,
  Field,
  Icon,
  PageHeader,
  Pagination,
  ProgressBar,
  SearchInput,
  Select,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { getCoordinatorDashboard } from "@/services/api/coordinator/dashboard";
import { formatNumber } from "@/utils/format";
import {
  COMPONENTS,
  BYLAW_CODES,
  downloadForecastCsv,
  forecastUrl,
  useForecastTerms,
} from "./forecastData";
import { ForecastState, TermField } from "./ForecastControls";
import { termName } from "./forecastLabels";

const paths = PATHS.coordinator;
const fte = (value) => formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CoordinatorDashboardPage() {
  const terms = useForecastTerms();
  const [params, setParams] = useSearchParams();
  const termId = Number(params.get("termId")) || terms.data?.planning_term_id;
  const query = useQuery({
    queryKey: ["coordinator", "dashboard", termId],
    enabled: Boolean(termId),
    queryFn: () => getCoordinatorDashboard({ termId }),
  });
  if (terms.isPending || query.isLoading || terms.isError || query.isError) {
    return (
      <ForecastState
        pending={terms.isPending || query.isLoading}
        error={terms.error ?? query.error}
        retry={terms.isError ? terms.refetch : query.refetch}
      />
    );
  }
  if (!query.data) return <ForecastState />;
  return (
    <DashboardContent
      key={query.data.run?.id ?? termId}
      data={query.data}
      terms={terms.data.items}
      onTerm={(id) => setParams({ termId: id })}
    />
  );
}

function DashboardContent({ data, terms, onTerm }) {
  const { t } = useTranslation("coordinatorDashboard");
  const { t: label } = useTranslation("coordinatorForecasts");
  const [search, setSearch] = useState("");
  const [bylaw, setBylaw] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const context = { termId: data.term.id, runId: data.run?.id ?? data.run?.forecast_run_id };
  const details = (course) =>
    forecastUrl(generatePath(paths.courseForecastDetails, { courseId: course.course_id }), context);
  const bylawName = (code) => label(`bylaws.${code}`, { defaultValue: label("unknown") });
  const sections = (row) =>
    COMPONENTS.flatMap((type) => {
      const count = row[`implied_${type}_sections`];
      return count == null
        ? []
        : [
            label("componentCount", {
              count: formatNumber(count),
              component: label(`components.${type}`),
            }),
          ];
    });
  const filtered = data.needs_review.filter(
    (row) =>
      `${row.course_code} ${row.course_title}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (!bylaw || row.bylaw_code === bylaw),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 5)));
  const visible = filtered.slice((currentPage - 1) * 5, currentPage * 5);
  const chartRows = data.top_courses.slice(0, 2);
  const chartMax = Math.max(1, ...chartRows.map((row) => Number(row.predicted_headcount)));
  const columns = [
    {
      key: "course",
      header: t("table.course"),
      render: (row) => (
        <div className="flex flex-col">
          <bdi className="w-fit font-semibold">{row.course_code}</bdi>
          <span className="text-body-sm text-on-surface-variant">{row.course_title}</span>
        </div>
      ),
    },
    {
      key: "bylaw",
      header: t("table.bylaw"),
      render: (row) => (
        <Badge tone={row.bylaw_code === "old_cs" ? "warning" : "neutral"}>
          {bylawName(row.bylaw_code)}
        </Badge>
      ),
    },
    {
      key: "headcount",
      header: t("table.headcount"),
      align: "end",
      render: (row) => fte(row.predicted_headcount),
    },
    {
      key: "sections",
      header: t("table.sections"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {sections(row).map((section) => (
            <Badge tone="outline" key={section}>
              {section}
            </Badge>
          ))}
          {!sections(row).length && "—"}
        </div>
      ),
    },
    {
      key: "status",
      header: t("table.status"),
      render: () => (
        <Badge tone="warning" icon="schedule">
          {t("table.needsDecision")}
        </Badge>
      ),
    },
    {
      key: "action",
      header: t("table.action"),
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("actions.reviewCourse", { code: row.course_code })}
          onClick={() => setSelected(row)}
        >
          {t("actions.review")}
        </Button>
      ),
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {data.synthetic_data && (
        <Alert
          tone="warning"
          title={t("simulation.title")}
          actions={
            context.runId && (
              <Badge tone="outline" className="font-mono">
                <bdi>{context.runId}</bdi>
              </Badge>
            )
          }
        >
          {t("simulation.body")}
        </Alert>
      )}
      <PageHeader
        className="max-xl:flex-col max-xl:items-start"
        eyebrow={t("eyebrow", { returnObjects: true })}
        title={t("title")}
        description={t("description")}
        meta={
          <Badge tone="primary" dot>
            {termName(label, data.term)}
          </Badge>
        }
        actions={
          <>
            <TermField terms={terms} termId={context.termId} onChange={onTerm} />
            <Button
              variant="secondary"
              icon="tune"
              onClick={() => setFiltersOpen(!filtersOpen)}
              aria-expanded={filtersOpen}
              aria-controls="cd-filters"
            >
              {t("actions.filterScenarios")}
            </Button>
            <Button
              variant="secondary"
              icon="download"
              disabled={!filtered.length}
              onClick={() =>
                downloadForecastCsv("coordinator-review-matrix", [
                  [t("table.course"), t("table.bylaw"), t("table.headcount"), t("table.sections")],
                  ...filtered.map((row) => [
                    row.course_code,
                    bylawName(row.bylaw_code),
                    row.predicted_headcount,
                    sections(row).join(" / "),
                  ]),
                ])
              }
            >
              {t("actions.export")}
            </Button>
            <Button
              as={Link}
              icon="play_arrow"
              to={forecastUrl(paths.forecastRuns, { termId: context.termId, start: true })}
            >
              {t("actions.rerun")}
            </Button>
          </>
        }
      />
      {filtersOpen && (
        <Card id="cd-filters" className="flex flex-wrap items-end gap-4 p-4">
          <Field label={t("filters.bylaw")} className="w-56">
            {(props) => (
              <Select
                {...props}
                value={bylaw}
                options={[
                  { value: "", label: t("filters.all") },
                  ...BYLAW_CODES.map((value) => ({ value, label: bylawName(value) })),
                ]}
                onChange={(event) => {
                  setBylaw(event.target.value);
                  setPage(1);
                }}
              />
            )}
          </Field>
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setBylaw("");
              setPage(1);
            }}
          >
            {t("actions.clearFilters")}
          </Button>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["courses", data.course_count, "layers", null],
          ["review", data.needs_review.length, "info", "warning"],
          ["decisions", data.decided_count, "check", "success"],
          ["unresolved", data.unresolved_pair_total, "schedule", "warning"],
        ].map(([key, count, icon, tone]) => (
          <StatCard
            key={key}
            label={t(`stats.${key}`)}
            icon={tone ? undefined : icon}
            badge={
              tone && (
                <Badge tone={tone} icon={icon}>
                  {t(`stats.${key}Badge`)}
                </Badge>
              )
            }
            value={
              <>
                {formatNumber(count)}
                <span className="ms-1.5 font-sans text-body-md font-normal text-on-surface-variant">
                  {t(`stats.${key}Unit`)}
                </span>
              </>
            }
            hint={t(`stats.${key}Hint`)}
          />
        ))}
      </div>
      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <CardHeader
            title={t("chart.title")}
            subtitle={t("chart.subtitle")}
            actions={
              <span className="grid size-9 place-items-center rounded-lg bg-surface-container-low text-primary">
                <Icon name="bar_chart" size={20} />
              </span>
            }
          />
          <CardBody className="flex flex-col gap-5">
            {!chartRows.length && <p>{label("noRun")}</p>}
            {chartRows.map((row) => (
              <div key={row.course_id} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span>
                    <bdi className="font-semibold">{row.course_code}</bdi>{" "}
                    <span className="text-body-sm text-on-surface-variant">{row.course_title}</span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {t("chart.fte", { value: fte(row.predicted_headcount) })}
                  </span>
                </div>
                <ProgressBar
                  value={Number(row.predicted_headcount)}
                  max={chartMax}
                  tone={row.is_incomplete ? "warning" : "primary"}
                  label={t("chart.meterLabel", { code: row.course_code })}
                  className="h-3"
                />
                <span className="text-body-sm text-on-surface-variant">
                  {bylawName(row.bylaw_code)}
                </span>
              </div>
            ))}
            {chartRows.length > 0 && (
              <div
                className="flex justify-between border-t border-outline-variant/60 pt-2 font-mono text-label-sm text-on-surface-variant"
                aria-hidden="true"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
                  <span key={fraction}>{fte(chartMax * fraction)}</span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {data.headcount_by_bylaw.map((row) => (
                <Badge key={row.bylaw_code} tone="outline">
                  {bylawName(row.bylaw_code)} ·{" "}
                  {t("chart.fte", { value: fte(row.predicted_headcount) })}
                </Badge>
              ))}
            </div>
          </CardBody>
        </Card>
        <Card className="min-w-0">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                {t("table.title")}{" "}
                <Badge tone="warning">
                  {t("table.pending", { count: formatNumber(data.needs_review.length) })}
                </Badge>
              </span>
            }
            actions={
              <>
                <SearchInput
                  aria-label={t("filters.searchLabel")}
                  placeholder={t("filters.search")}
                  value={search}
                  className="w-52"
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
                <Button
                  variant="secondary"
                  icon="filter_list"
                  aria-expanded={filtersOpen}
                  aria-controls="cd-filters"
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  {t("actions.filter")}
                </Button>
              </>
            }
          />
          <DataTable
            columns={columns}
            rows={visible}
            getRowId={(row) => row.course_id}
            minWidth={680}
            caption={t("table.title")}
            empty={t("table.empty")}
          />
          <CardFooter>
            <span>
              {t("table.showing", {
                shown: formatNumber(visible.length),
                total: formatNumber(filtered.length),
              })}
            </span>
            {context.runId && (
              <Button
                as={Link}
                variant="ghost"
                size="sm"
                to={forecastUrl(paths.courseForecasts, context)}
              >
                {label("courseForecasts")}
              </Button>
            )}
          </CardFooter>
          <Pagination
            page={currentPage}
            pageSize={5}
            total={filtered.length}
            onPageChange={setPage}
          />
        </Card>
      </div>
      <Alert tone="policy" title={t("policy.title")}>
        {t("policy.body")}
      </Alert>
      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.course_code} · ${selected.course_title}` : ""}
        description={t("dialog.description")}
        footer={
          selected && (
            <Button as={Link} iconEnd="arrow_forward" to={details(selected)}>
              {label("viewEvidence")}
            </Button>
          )
        }
      >
        {selected && (
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              [t("dialog.headcount"), fte(selected.predicted_headcount)],
              [t("dialog.bylaw"), bylawName(selected.bylaw_code)],
              [t("dialog.sections"), sections(selected).join(" / ") || label("unavailable")],
            ].map(([key, value]) => (
              <div className="rounded-lg bg-surface-container-low p-3" key={key}>
                <dt>{key}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Dialog>
    </div>
  );
}
