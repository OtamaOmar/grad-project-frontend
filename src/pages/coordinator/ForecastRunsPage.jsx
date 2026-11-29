import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { generatePath, Link, useSearchParams } from "react-router";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  Field,
  Icon,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatCard,
} from "@/components/ui";
import { PATHS } from "@/routes/paths";
import { createForecastRun } from "@/services/api/coordinator/forecastRuns";
import { forecastCutoffTerms } from "@/utils/forecastCutoff";
import { formatDate, formatNumber } from "@/utils/format";
import { useToast } from "@/hooks/useToast";
import { downloadForecastCsv, forecastUrl, RUN_STATUSES, useForecastContext } from "./forecastData";
import { ForecastState, TermField } from "./ForecastControls";
import { formatTermDate, termName } from "./forecastLabels";

const PAGE_SIZE = 5;

export default function ForecastRunsPage() {
  const { t } = useTranslation("coordinatorForecastRuns");
  const { t: label } = useTranslation("coordinatorForecasts");
  const toast = useToast();
  const client = useQueryClient();
  const context = useForecastContext();
  const { termId } = context;
  const terms = context.terms.data?.items ?? [];
  const [params, setParams] = useSearchParams();
  const [newRunOpen, setNewRunOpen] = useState(params.get("start") === "1");
  const [target, setTarget] = useState("");
  const [cutoff, setCutoff] = useState(params.get("cutoffTermId"));
  const [formError, setFormError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const targetTerm = terms.find((term) => term.id === Number(target || termId));
  const cutoffOptions = forecastCutoffTerms(terms, targetTerm);
  const cutoffTerm = cutoffOptions.find(
    (term) => term.id === Number(cutoff ?? context.terms.data?.default_cutoff_term_id),
  );
  const mutation = useMutation({
    mutationFn: createForecastRun,
    onSuccess: async (result) => {
      await client.invalidateQueries({ queryKey: ["coordinator"] });
      setParams({ termId: result.academic_term_id });
      clearFilters();
      toast.success(t("toast.added", { id: result.forecast_run_id }));
      setNewRunOpen(false);
    },
    onError: () => setFormError(t("dialog.createError")),
  });

  function clearFilters() {
    setSearch("");
    setStatus("");
    setPage(1);
  }

  function openDialog() {
    setTarget("");
    setCutoff(null);
    setFormError("");
    setNewRunOpen(true);
  }

  function closeDialog() {
    if (mutation.isPending) return;
    setNewRunOpen(false);
    if (params.has("start")) setParams({ termId });
  }

  function submit(event) {
    event.preventDefault();
    if (!targetTerm || !cutoffTerm) {
      setFormError(t("dialog.cutoffError"));
      return;
    }
    mutation.mutate({ targetTermId: targetTerm.id, informationCutoffTermId: cutoffTerm.id });
  }

  if (context.pending || context.error) return <ForecastState {...context} />;

  const runs = (context.runs.data ?? []).map((run) => ({
    ...run,
    id: run.id ?? run.forecast_run_id,
    term: termName(label, terms.find((term) => term.id === run.academic_term_id) ?? run),
    cutoff:
      terms.find((term) => term.id === run.information_cutoff_term_id)?.ends_on ??
      run.cutoff_ends_on,
  }));
  const latest = runs.find((run) => run.status === "completed");
  const active = runs.filter((run) => ["pending", "running"].includes(run.status)).length;
  const matching = runs.filter(
    (run) =>
      (!status || status === run.status) &&
      `${run.term} ${run.id} ${run.cutoff ?? ""} ${formatTermDate(run.cutoff)}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(matching.length / PAGE_SIZE)));
  const statusName = (value) => t(`status.${value}`, { defaultValue: label("unknown") });
  const runPath = (run) =>
    forecastUrl(generatePath(PATHS.coordinator.forecastRunDetails, { runId: run.id }), {
      termId: run.academic_term_id,
    });
  const columns = [
    {
      key: "term",
      header: t("log.term"),
      render: (run) => (
        <div className="flex items-center gap-3">
          <Badge tone={run.status === "completed" ? "success" : "info"} dot>
            <span className="sr-only">{statusName(run.status)}</span>
          </Badge>
          <div>
            <Link className="font-semibold text-primary hover:underline" to={runPath(run)}>
              {run.term}
            </Link>
            <code className="block break-all text-label-sm text-on-surface-variant">
              {t("log.runId", { id: run.id })}
            </code>
          </div>
        </div>
      ),
    },
    { key: "cutoff", header: t("log.cutoff"), render: (run) => formatTermDate(run.cutoff) },
    {
      key: "status",
      header: t("log.status"),
      render: (run) => (
        <Badge
          tone={
            run.status === "completed" ? "success" : run.status === "failed" ? "danger" : "info"
          }
          dot
        >
          {statusName(run.status)}
        </Badge>
      ),
    },
    {
      key: "created",
      header: t("log.created"),
      render: (run) => (
        <>
          {formatDate(run.started_at)}
          <small className="block">{t("log.by", { name: run.started_by_name ?? "—" })}</small>
        </>
      ),
    },
    {
      key: "actions",
      header: t("log.actions"),
      align: "end",
      render: (run) => (
        <Button as={Link} to={runPath(run)} variant="ghost" size="sm" iconEnd="arrow_forward">
          {t("log.details")}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Alert tone="info" title={t("notice.title")}>
        {t("notice.body")}
      </Alert>
      <PageHeader
        className="max-xl:flex-col max-xl:items-start"
        title={t("title")}
        description={t("description")}
        meta={<Badge tone="outline">{t("engine")}</Badge>}
        actions={
          <>
            <SearchInput
              aria-label={t("search")}
              placeholder={t("search")}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <TermField
              terms={terms}
              termId={termId}
              onChange={(id) => {
                setParams({ termId: id });
                clearFilters();
              }}
            />
            <Button icon="add" onClick={openDialog}>
              {t("newRun")}
            </Button>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("stats.active")}
          icon="sync"
          value={formatNumber(active)}
          hint={t("stats.activeHint")}
        />
        <StatCard
          label={t("stats.latest")}
          icon="verified"
          value={latest?.term ?? "—"}
          hint={t("stats.latestFooter", { date: formatTermDate(latest?.cutoff) })}
        />
        <StatCard
          label={t("stats.cohort")}
          icon="groups"
          value={formatNumber(latest?.course_count)}
        />
        <StatCard
          label={t("stats.accuracy")}
          icon="trending_up"
          value={formatNumber(latest?.incomplete_course_count)}
        />
      </div>
      <Card className="min-w-0">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {t("log.title")}
              <Badge>{t("log.total", { count: formatNumber(runs.length) })}</Badge>
            </span>
          }
          actions={
            <>
              <Select
                aria-label={t("log.statusLabel")}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: t("log.allStatuses") },
                  ...RUN_STATUSES.map((value) => ({ value, label: statusName(value) })),
                ]}
              />
              <Button
                icon="download"
                variant="secondary"
                disabled={!matching.length}
                onClick={() =>
                  downloadForecastCsv("forecast-runs", [
                    [
                      label("run"),
                      t("log.term"),
                      t("log.cutoff"),
                      t("log.status"),
                      t("log.created"),
                    ],
                    ...matching.map((run) => [
                      run.id,
                      run.term,
                      run.cutoff,
                      statusName(run.status),
                      run.started_at,
                    ]),
                  ])
                }
              >
                {label("export")}
              </Button>
            </>
          }
        />
        <DataTable
          columns={columns}
          rows={matching.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)}
          getRowId={(run) => run.id}
          minWidth={760}
          caption={t("log.caption")}
          empty={t("log.emptyTitle")}
        />
        <Pagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={matching.length}
          onPageChange={setPage}
        />
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          ["engine", "account_tree"],
          ["capacity", "tune"],
          ["audit", "description"],
        ].map(([key, icon]) => (
          <Card className="p-5" key={key}>
            <h2 className="flex items-center gap-2 font-serif text-headline-sm font-semibold">
              <Icon name={icon} className="text-primary" />
              {t(`info.${key}Title`)}
            </h2>
            <p className="mt-2 text-body-sm text-on-surface-variant">{t(`info.${key}Body`)}</p>
          </Card>
        ))}
      </div>
      <Dialog
        open={newRunOpen}
        onClose={closeDialog}
        title={t("dialog.title")}
        description={t("dialog.description")}
        footer={
          <>
            <Button variant="secondary" disabled={mutation.isPending} onClick={closeDialog}>
              {t("dialog.cancel")}
            </Button>
            <Button type="submit" form="fr-new-run" icon="add" loading={mutation.isPending}>
              {t("dialog.submit")}
            </Button>
          </>
        }
      >
        <form id="fr-new-run" onSubmit={submit} className="flex flex-col gap-4">
          <TermField
            terms={terms}
            termId={target || termId}
            onChange={(value) => {
              setTarget(value);
              setCutoff(null);
              setFormError("");
            }}
          />
          <Field label={t("dialog.cutoff")} required>
            {(props) => (
              <Select
                {...props}
                required
                value={cutoffTerm?.id ?? ""}
                onChange={(event) => {
                  setCutoff(event.target.value);
                  setFormError("");
                }}
                options={[
                  { value: "", label: t("dialog.selectCutoff") },
                  ...cutoffOptions.map((term) => ({
                    value: term.id,
                    label: termName(label, term),
                  })),
                ]}
              />
            )}
          </Field>
          <Alert tone="info">{t("dialog.note")}</Alert>
          {formError && <Alert tone="danger">{formError}</Alert>}
        </form>
      </Dialog>
    </div>
  );
}
