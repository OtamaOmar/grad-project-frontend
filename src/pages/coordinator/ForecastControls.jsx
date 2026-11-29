import { useTranslation } from "react-i18next";
import { Button, EmptyState, Field, Select } from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { formatDate } from "@/utils/format";
import { termName } from "./forecastLabels";

export function ForecastState({ pending, error, retry, empty = "noRun" }) {
  const { t } = useTranslation("coordinatorForecasts");
  if (pending) return <PageLoader />;
  return (
    <EmptyState
      icon={error ? "error" : "search_off"}
      title={t(
        error?.code === "FORECAST_PROPOSAL_UNAVAILABLE"
          ? "proposalUnavailable"
          : error
            ? "loadError"
            : empty,
      )}
      action={
        error &&
        error.code !== "FORECAST_PROPOSAL_UNAVAILABLE" && (
          <Button variant="secondary" onClick={retry}>
            {t("retry")}
          </Button>
        )
      }
    />
  );
}

export function TermField({ terms, termId, onChange }) {
  const { t } = useTranslation("coordinatorForecasts");
  return (
    <Field label={t("term")}>
      {(props) => (
        <Select
          {...props}
          value={termId ?? ""}
          onChange={(event) => onChange(event.target.value)}
          options={terms.map((term) => ({ value: term.id, label: termName(t, term) }))}
        />
      )}
    </Field>
  );
}

export function RunFields({ context }) {
  const { t } = useTranslation("coordinatorForecasts");
  const { terms, runs, termId, runId, requestedRun, setContext } = context;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TermField
        terms={terms.data?.items ?? []}
        termId={termId}
        onChange={(value) => setContext({ termId: value })}
      />
      <Field label={t("run")}>
        {(props) => (
          <Select
            {...props}
            value={runId ?? requestedRun ?? ""}
            onChange={(event) =>
              setContext(event.target.value ? { termId, runId: event.target.value } : { termId })
            }
            options={[
              { value: "", label: t("latestRun") },
              ...(runs.data ?? [])
                .filter((run) => run.academic_term_id === termId)
                .map((run) => ({
                  value: run.id ?? run.forecast_run_id,
                  label: `${formatDate(run.started_at, "datetime")} · ${t(`statuses.${run.status}`, { defaultValue: t("unknown") })}`,
                })),
              ...(context.run &&
              !runs.data?.some((run) => (run.id ?? run.forecast_run_id) === runId)
                ? [{ value: runId, label: formatDate(context.run.started_at, "datetime") }]
                : []),
            ]}
          />
        )}
      </Field>
    </div>
  );
}
