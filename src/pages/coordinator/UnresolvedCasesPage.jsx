import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  Dialog,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/ui";
import { useListParams } from "@/hooks/useListParams";
import { listDataGaps } from "@/services/api/coordinator/dataGaps";
import { formatDate, formatNumber } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import { allPages } from "./forecastData";
import {
  InspectButton,
  ManagementFilter,
  ManagementSearch,
  RecordDetails,
} from "./ManagementControls";

export default function UnresolvedCasesPage() {
  const { t } = useTranslation("coordinatorManagement");
  const { t: label } = useTranslation("coordinatorForecasts");
  const { params, setParam, setPage, reset } = useListParams();
  const [selected, setSelected] = useState(null);
  const query = useQuery({
    queryKey: ["coordinator", "data-gaps"],
    queryFn: () => allPages(listDataGaps),
  });
  const rows = query.data ?? [];
  const { q, category, severity, status, page, page_size } = params;
  const field = (group, value) => (value ? t(`${group}.${value}`, { defaultValue: value }) : "—");
  const filtered = rows.filter(
    (row) =>
      (!status || row.status === status) &&
      (!category || row.category === category) &&
      (!severity || row.severity === severity) &&
      [
        row.description,
        row.notes,
        row.source_reference,
        field("entities", row.affected_entity),
        field("categories", row.category),
      ].some((value) => value?.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(filtered.length / page_size)));
  const filters = ["category", "severity", "status"].map((key) => ({
    key,
    options: [...new Set(rows.map((row) => row[key]).filter(Boolean))].map((value) => ({
      value,
      label: field(
        { category: "categories", severity: "severities", status: "gapStatuses" }[key],
        value,
      ),
    })),
  }));
  const columns = [
    {
      key: "case",
      header: t("case"),
      render: (row) => (
        <>
          <strong>{row.description ?? "—"}</strong>
          <small className="block text-on-surface-variant">
            {field("categories", row.category)}
          </small>
        </>
      ),
    },
    {
      key: "entity",
      header: t("affected"),
      render: (row) => field("entities", row.affected_entity),
    },
    {
      key: "severity",
      header: t("severity"),
      render: (row) => (
        <Badge
          tone={
            row.severity === "high" ? "danger" : row.severity === "medium" ? "warning" : "neutral"
          }
        >
          {field("severities", row.severity)}
        </Badge>
      ),
    },
    {
      key: "effect",
      header: t("forecastEffect"),
      render: (row) => <span className="line-clamp-2">{row.notes ?? "—"}</span>,
    },
    {
      key: "status",
      header: label("status"),
      render: (row) => (
        <Badge tone={row.status === "resolved" ? "success" : "neutral"}>
          {field("gapStatuses", row.status)}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: label("actions"),
      render: (row) => <InspectButton onClick={() => setSelected(row)} />,
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title={t("gapsTitle")} description={t("gapsIntro")} />
      {query.isPending || query.isError ? (
        <ForecastState pending={query.isPending} error={query.error} retry={query.refetch} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              icon="fact_check"
              label={t("recordedCases")}
              value={formatNumber(rows.length)}
            />
            <StatCard
              icon="flag"
              label={t("openCases")}
              value={formatNumber(rows.filter((row) => row.status === "open").length)}
            />
            <StatCard
              icon="verified"
              label={t("resolvedCases")}
              value={formatNumber(rows.filter((row) => row.status === "resolved").length)}
            />
          </div>
          <Card className="min-w-0">
            <CardHeader
              title={t("registry")}
              actions={
                <Button variant="ghost" onClick={reset}>
                  {t("clearFilters")}
                </Button>
              }
            />
            <div className="grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
              <ManagementSearch value={q} onChange={(value) => setParam("q", value)} />
              {filters.map(({ key, options }) => (
                <ManagementFilter
                  key={key}
                  label={key === "status" ? label("status") : t(key)}
                  value={params[key]}
                  all={label("all")}
                  options={options}
                  onChange={(value) => setParam(key, value)}
                />
              ))}
            </div>
            <DataTable
              columns={columns}
              rows={filtered.slice((current - 1) * page_size, current * page_size)}
              getRowId={(row) => row.id}
              minWidth={820}
              caption={t("registry")}
              empty={t("noCases")}
            />
            <Pagination
              page={current}
              pageSize={page_size}
              total={filtered.length}
              onPageChange={setPage}
            />
          </Card>
          <Alert tone="policy" title={t("readOnly")}>
            {t("gapPolicy")}
          </Alert>
        </>
      )}
      {selected && (
        <Dialog
          open
          size="lg"
          title={t("caseDetails", { id: formatNumber(selected.id) })}
          onClose={() => setSelected(null)}
        >
          <p className="mb-4 font-semibold">{selected.description ?? "—"}</p>
          <RecordDetails
            fields={[
              [t("category"), field("categories", selected.category)],
              [t("severity"), field("severities", selected.severity)],
              [label("status"), field("gapStatuses", selected.status)],
              [t("affected"), field("entities", selected.affected_entity)],
              [
                t("affectedRecord"),
                selected.affected_record_id ?? selected.affected_entity_id ?? selected.affected_id,
              ],
              [t("source"), selected.source_reference],
              [t("forecastEffect"), selected.notes],
              [t("timestamp"), formatDate(selected.updated_at ?? selected.created_at, "datetime")],
            ]}
          />
        </Dialog>
      )}
    </div>
  );
}
