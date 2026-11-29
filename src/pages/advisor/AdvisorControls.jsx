import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  ProgressBar,
  SearchInput,
  Select,
} from "@/components/ui";
import { PageLoader } from "@/components/common/PageLoader";
import { env } from "@/config/env";
import { usesRealApi } from "@/services/http";
import { formatNumber, formatPercent } from "@/utils/format";
import { codeLabel, termLabel } from "./advisorData";

// True while the advisor pages read the mock data (so the "Mock data" label shows).
const advisorOnMocks = () => env.useMocks && !usesRealApi("/advisor/dashboard");

/** The "Mock data" chip, shown only while the advisor pages use mocks. */
export function MockDataBadge() {
  const { t } = useTranslation("advisor");
  return advisorOnMocks() ? <Badge tone="outline">{t("mockData")}</Badge> : null;
}

export function AdvisorNotice() {
  const { t } = useTranslation("advisor");
  return (
    <Alert tone="warning" title={t("viewOnly")}>
      {advisorOnMocks() && `${t("mockData")}. `}
      {t("forecastNote")}
    </Alert>
  );
}

export function AdvisorState({ query, empty = "noRecords", back }) {
  const { t } = useTranslation("advisor");
  if (query?.isPending) return <PageLoader />;
  const { error } = query ?? {};
  const title =
    error?.status === 403
      ? "forbidden"
      : error?.status === 404
        ? "notFound"
        : error?.details?.fields?.academic_term_id
          ? "invalidTerm"
          : error
            ? "loadError"
            : empty;
  const retry = error && title === "loadError";
  return (
    <EmptyState
      icon={error ? "error" : "info"}
      title={t(title)}
      action={
        retry ? (
          <Button variant="secondary" onClick={() => query.refetch()}>
            {t("retry")}
          </Button>
        ) : (
          back && (
            <Button as={Link} variant="secondary" to={back}>
              {t("back")}
            </Button>
          )
        )
      }
    />
  );
}

export function AdvisorFilter({ label, value, onChange, options, all }) {
  return (
    <Field label={label}>
      {(props) => (
        <Select
          {...props}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          options={all ? [{ value: "", label: all }, ...options] : options}
        />
      )}
    </Field>
  );
}

export function AdvisorTermFilter({ terms, term, value, onChange }) {
  const { t } = useTranslation("advisor");
  const options = terms?.length ? terms : term ? [term] : [];
  return (
    <AdvisorFilter
      label={t("term")}
      value={value || term?.id}
      onChange={onChange}
      options={options.map((item) => ({ value: item.id, label: termLabel(t, item) }))}
    />
  );
}

export function AdvisorSearch({ value, onChange }) {
  const { t } = useTranslation("advisor");
  return (
    <SearchInput
      aria-label={t("search")}
      placeholder={t("search")}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

const tones = {
  open: "success",
  not_open: "danger",
  not_decided: "warning",
  not_forecast: "neutral",
  eligible: "success",
  not_eligible: "danger",
  unresolved: "warning",
  expected: "success",
  later: "neutral",
  passed: "success",
  failed: "danger",
  withdrawn: "neutral",
  in_progress: "info",
  active: "info",
  not_scored: "warning",
  senior: "info",
  met: "success",
  unmet: "danger",
};

export function AdvisorStatus({ group, value }) {
  const { t } = useTranslation("advisor");
  return (
    <Badge dot tone={tones[value] ?? "neutral"}>
      {codeLabel(t, group, value)}
    </Badge>
  );
}

export function DegreeProgress({ row, compact = false }) {
  const { t } = useTranslation("advisor");
  const percent = Number(row.progress_percent);
  const available = row.progress_percent != null && Number.isFinite(percent);
  return (
    <div className={compact ? "min-w-32 space-y-1" : "space-y-2"}>
      <div className="flex flex-wrap justify-between gap-x-3 text-body-sm">
        <span>
          {formatNumber(row.credits_passed)} / {formatNumber(row.graduation_credits)} {t("credits")}
        </span>
        <strong>{available ? formatPercent(percent / 100, 1) : "—"}</strong>
      </div>
      {available && (
        <ProgressBar
          value={Math.max(0, Math.min(100, percent))}
          label={t("degreeProgress")}
          className={compact ? "h-1.5" : "h-2.5"}
        />
      )}
    </div>
  );
}

export function AdvisorFacts({ items, className = "" }) {
  return (
    <dl className={`grid gap-3 sm:grid-cols-2 ${className}`}>
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-lg bg-surface-container-low p-3">
          <dt className="text-body-sm text-on-surface-variant">{label}</dt>
          <dd className="mt-1 font-medium [overflow-wrap:anywhere]">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
