import { useContext, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useParams } from "react-router";
import { CoordinatorIcon as Icon } from "@/components/common/CoordinatorIcon";
import {
  Alert,
  Badge,
  Button,
  DataTable,
  Dialog,
  IconButton,
  Pagination,
  SearchInput,
  Select,
} from "@/components/ui";
import { ThemeContext } from "@/features/preferences/ThemeContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { gsap, MEDIA, useGSAP } from "@/motion/gsap";
import { PATHS } from "@/routes/paths";
import { listRunCourses } from "@/services/api/coordinator/forecastRuns";
import { formatDate, formatNumber, formatPercent } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import { formatTermDate, termName } from "./forecastLabels";
import {
  allPages,
  bylawTotals,
  COMPONENTS,
  downloadForecastCsv,
  forecastUrl,
  useForecastContext,
} from "./forecastData";
import "./coordinator-dashboard.css";
import "./forecast-runs.css";
import "./forecast-run-details.css";

const paths = PATHS.coordinator;

export default function ForecastRunDetailsPage() {
  const { t } = useTranslation("coordinatorForecasts");
  const { runId } = useParams();
  const context = useForecastContext(runId);
  const { run, termId } = context;
  useDocumentTitle(t("runDetails"));
  const query = useQuery({
    queryKey: ["coordinator", "courses", runId],
    enabled: run?.status === "completed",
    queryFn: () => allPages((page) => listRunCourses(runId, page)),
  });
  const back = forecastUrl(paths.forecastRuns, { termId });
  if (context.pending || context.error || !run)
    return (
      <div>
        <Button as={Link} to={back} variant="ghost" icon="arrow_back">
          {t("forecastRuns")}
        </Button>
        <ForecastState {...context} empty="runNotFound" />
      </div>
    );
  return (
    <div className="coordinator-dashboard forecast-run-details-page">
      <RunDetailsContent
        key={runId}
        run={run}
        query={query}
        termId={termId}
        runId={runId}
        terms={context.terms.data?.items ?? []}
        back={back}
      />
    </div>
  );
}

function RunDetailsContent({ run, query, termId, runId, terms, back }) {
  const { t } = useTranslation("coordinatorForecasts");
  const { resolvedTheme, toggleTheme } = useContext(ThemeContext);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [compact, setCompact] = useState(false);
  const [dialog, setDialog] = useState("");
  const workspace = useRef(null);
  const rows = query.data ?? [];
  const ready = run.status === "completed";
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(MEDIA.motionOk, () => {
        if (!workspace.current?.querySelector(".fdr-distribution i")) return;
        gsap.from(".fdr-distribution i", {
          scaleY: 0,
          transformOrigin: "bottom",
          duration: 0.8,
          stagger: 0.07,
          clearProps: "transform",
        });
      });
      return () => media.revert();
    },
    { scope: workspace, dependencies: [query.isSuccess], revertOnUpdate: true },
  );

  const term = termName(t, terms.find((item) => item.id === termId) ?? run);
  const cutoff = terms.find((item) => item.id === run.information_cutoff_term_id);
  const incomplete = run.incomplete_course_count ?? rows.filter((row) => row.is_incomplete).length;
  const unresolved = rows.reduce((sum, row) => sum + (row.unresolved_pair_count ?? 0), 0);
  const ratio = run.course_count ? incomplete / run.course_count : 0;
  const totals = bylawTotals(rows);
  const peak = Math.max(1, ...totals.map((item) => item.headcount));
  const matching = rows.filter(
    (row) =>
      `${row.course_code} ${row.course_title}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (filter !== "incomplete" || row.is_incomplete) &&
      (filter !== "unresolved" || row.unresolved_pair_count > 0),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(matching.length / pageSize)));
  const courseContext = { termId, runId };
  const sectionLink = (id) => forecastUrl(paths.sections, { ...courseContext, courseId: id });
  const courseLink = (id) =>
    forecastUrl(generatePath(paths.courseForecastDetails, { courseId: id }), courseContext);
  const bylawName = (code) => t(`bylaws.${code}`, { defaultValue: t("unknown") });
  const status = t(`statuses.${run.status}`, { defaultValue: t("unknown") });
  const resultHeading = [
    t("course"),
    t("bylaw"),
    t("headcount"),
    t("unresolved"),
    t("status"),
    ...COMPONENTS.map((type) => t(`components.${type}`)),
  ];
  const exportResults = () =>
    downloadForecastCsv(`forecast-${runId}`, [
      resultHeading,
      ...matching.map((row) => [
        row.course_code,
        bylawName(row.bylaw_code),
        row.predicted_headcount,
        row.unresolved_pair_count,
        t(row.is_incomplete ? "incomplete" : "complete"),
        ...COMPONENTS.map((type) => row[`implied_${type}_sections`]),
      ]),
    ]);
  const columns = [
    {
      key: "course",
      header: t("course"),
      render: (row) => (
        <div className="fdr-course">
          <i className={row.is_incomplete ? "fdr-incomplete" : ""} />
          <div>
            <div>
              <Link to={courseLink(row.course_id)}>
                <code>
                  <bdi>{row.course_code}</bdi>
                </code>
              </Link>
              <small>{bylawName(row.bylaw_code)}</small>
            </div>
            <span>{row.course_title}</span>
          </div>
        </div>
      ),
    },
    {
      key: "headcount",
      header: t("headcount"),
      render: (row) => (
        <>
          <strong className="fdr-headcount">{formatNumber(row.predicted_headcount)}</strong>
          <small>
            {COMPONENTS.flatMap((type) =>
              row[`implied_${type}_sections`] == null
                ? []
                : [
                    t("componentCount", {
                      count: formatNumber(row[`implied_${type}_sections`]),
                      component: t(`components.${type}`),
                    }),
                  ],
            ).join(" · ") || t("unavailable")}
          </small>
        </>
      ),
    },
    {
      key: "unresolved",
      header: t("unresolved"),
      render: (row) => (
        <span className={`fdr-conflicts ${row.unresolved_pair_count ? "fdr-has-conflicts" : ""}`}>
          {formatNumber(row.unresolved_pair_count)}
        </span>
      ),
    },
    {
      key: "status",
      header: t("status"),
      render: (row) => (
        <Badge tone={row.is_incomplete ? "warning" : "success"}>
          {t(row.is_incomplete ? "incomplete" : "complete")}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: t("actions"),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          <Button as={Link} to={courseLink(row.course_id)} variant="ghost" size="sm">
            {t("viewEvidence")}
          </Button>
          <Button as={Link} to={sectionLink(row.course_id)} variant="ghost" size="sm">
            {t("sections")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div ref={workspace} className="fdr-content flex min-w-0 flex-col">
      <div className="fdr-meta">
        <nav aria-label={t("navigation")}>
          <Link to={back}>
            <Icon name="file" />
            {t("forecastRuns")}
          </Link>
          <span>/</span>
          <span>{term}</span>
        </nav>
        <div>
          <span className={`fr-status ${ready ? "fr-ready" : "fr-running"}`}>
            <i />
            {status}
          </span>
          <code>
            <bdi>{runId}</bdi>
          </code>
          <span>
            {t("cutoff")} <b>{formatTermDate(cutoff?.ends_on ?? run.cutoff_ends_on)}</b> ·{" "}
            {t("created")} <b>{formatDate(run.started_at)}</b>
          </span>
        </div>
      </div>
      <header className="cd-card fdr-run-header flex-wrap">
        <div>
          <div className="fdr-header-badges">
            <span className="cd-badge cd-audit">{t("baseline")}</span>
          </div>
          <h1>{t("runDetailsTerm", { term })}</h1>
          <p>{t("runIntro")}</p>
        </div>
        <div className="cd-actions flex-wrap">
          <Button variant="secondary" icon="tune" onClick={() => setDialog("parameters")}>
            {t("parameters")}
          </Button>
          <Button
            variant="secondary"
            icon="download"
            disabled={!matching.length}
            onClick={exportResults}
          >
            {t("export")}
          </Button>
          <Button
            as={Link}
            icon="play_arrow"
            to={forecastUrl(paths.forecastRuns, {
              termId,
              start: true,
              cutoffTermId: run.information_cutoff_term_id,
            })}
          >
            {t("rerun")}
          </Button>
          <IconButton
            icon={resolvedTheme === "dark" ? "light_mode" : "dark_mode"}
            label={t("switchTheme")}
            onClick={toggleTheme}
          />
        </div>
      </header>
      <dl className="fdr-summary grid gap-3 md:grid-cols-3">
        <div className="cd-card">
          <dt>
            {t("catalog")}
            <Icon name="book" />
          </dt>
          <dd>
            <div>
              <strong>{formatNumber(run.course_count)}</strong>
              <small>{t("coursesInRun")}</small>
            </div>
          </dd>
        </div>
        <div className="cd-card">
          <dt>
            {t("prerequisites")}
            <Icon name="pairs" />
          </dt>
          <dd>
            <div>
              <strong>{formatNumber(query.isSuccess ? unresolved : null)}</strong>
              <small>{t("unresolved")}</small>
            </div>
          </dd>
          <footer>
            <Button variant="ghost" size="sm" onClick={() => setDialog("audit")}>
              {t("audit")}
            </Button>
          </footer>
        </div>
        <div className="cd-card">
          <dt>
            {t("validation")}
            <Icon name="warning" />
          </dt>
          <dd>
            <div>
              <strong className="fdr-amber">{formatNumber(incomplete)}</strong>
              <small>{t("incompleteCourses")}</small>
            </div>
            {ready && run.course_count > 0 && (
              <div className="fdr-donut" style={{ "--fdr-percent": `${ratio * 100}%` }}>
                <span>{formatPercent(ratio)}</span>
              </div>
            )}
          </dd>
        </div>
      </dl>
      {!ready ? (
        <Alert tone={run.status === "failed" ? "danger" : "info"} title={status}>
          {t(run.status === "failed" ? "runFailed" : "resultsPending")}
        </Alert>
      ) : query.isPending || query.isError ? (
        <ForecastState pending={query.isPending} error={query.isError} retry={query.refetch} />
      ) : (
        <section className={`cd-card fdr-matrix min-w-0 ${compact ? "fdr-compact" : ""}`}>
          <div className="fdr-matrix-controls flex-wrap">
            <SearchInput
              aria-label={t("search")}
              placeholder={t("search")}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <div className="fdr-filters">
              {["all", "incomplete", "unresolved"].map((value) => (
                <button
                  key={value}
                  aria-pressed={filter === value}
                  onClick={() => {
                    setFilter(value);
                    setPage(1);
                  }}
                >
                  {t(value)}
                </button>
              ))}
            </div>
            <IconButton
              icon="density_small"
              label={t("compact")}
              aria-pressed={compact}
              onClick={() => setCompact(!compact)}
            />
          </div>
          <DataTable
            columns={columns}
            rows={matching.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
            getRowId={(row) => row.course_id}
            minWidth={720}
            caption={t("forecastMatrix")}
            empty={t(rows.length ? "noMatching" : "noResults")}
          />
          <div className="fdr-pagination flex-wrap">
            <Select
              aria-label={t("rowsPerPage")}
              value={pageSize}
              options={[5, 10, 25].map((value) => ({ value, label: formatNumber(value) }))}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            />
            <Pagination
              page={currentPage}
              pageSize={pageSize}
              total={matching.length}
              onPageChange={setPage}
            />
          </div>
        </section>
      )}
      {totals.length > 0 && (
        <div className="fdr-bottom grid gap-4 md:grid-cols-2">
          <section className="cd-card">
            <header>
              <h2>{t("demandByBylaw")}</h2>
            </header>
            <div className="fdr-distribution">
              {totals.map(({ bylaw, headcount }) => (
                <div key={bylaw}>
                  <div aria-hidden="true">
                    <i style={{ height: `${(headcount / peak) * 100}%` }} />
                  </div>
                  <span>{bylawName(bylaw)}</span>
                  <small>{formatNumber(headcount)}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="cd-card">
            <header>
              <h2>{t("calculationPolicy")}</h2>
            </header>
            <p>{t("calculationNote")}</p>
            <div className="fdr-action-footer flex-wrap">
              <Button
                as={Link}
                to={forecastUrl(paths.courseForecasts, courseContext)}
                variant="secondary"
              >
                {t("courseForecasts")}
              </Button>
              <Button as={Link} to={sectionLink()} variant="secondary">
                {t("sections")}
              </Button>
            </div>
          </section>
        </div>
      )}
      <Dialog
        open={Boolean(dialog)}
        onClose={() => setDialog("")}
        title={t(dialog === "audit" ? "audit" : "parameters")}
      >
        <dl className="grid gap-3 sm:grid-cols-2">
          {(dialog === "audit"
            ? [
                ["unresolved", formatNumber(query.isSuccess ? unresolved : null)],
                ["incompleteCourses", formatNumber(incomplete)],
                ["missingTemplates", formatNumber(run.students_without_template)],
              ]
            : [
                ["term", term],
                ["cutoff", cutoff ? termName(t, cutoff) : formatTermDate(run.cutoff_ends_on)],
                ["created", formatDate(run.started_at, "datetime")],
                ["startedBy", run.started_by_name ?? "—"],
                ["method", run.method_label ?? "—"],
                ["status", status],
              ]
          ).map(([key, value]) => (
            <div key={key} className="rounded-lg bg-surface-container-low p-3">
              <dt className="text-on-surface-variant">{t(key)}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </div>
  );
}
