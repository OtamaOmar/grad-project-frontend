import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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
import { useListParams } from "@/hooks/useListParams";
import { getBylawReference, getCourseRules } from "@/services/api/coordinator/rules";
import { formatNumber } from "@/utils/format";
import { ForecastState } from "./ForecastControls";
import { BYLAW_CODES } from "./forecastData";
import { ManagementFilter } from "./ManagementControls";

const categories = ["creditLimits", "standing", "grades"];

function range(row, name, inclusive = false) {
  const min = row[`min_${name}`];
  const max = row[`max_${name}`];
  if (min == null && max == null) return "—";
  const lower =
    min == null
      ? ""
      : `${inclusive && !row[`min_${name}_inclusive`] ? ">" : "≥"} ${formatNumber(min)}`;
  const upper =
    max == null
      ? ""
      : `${inclusive && !row[`max_${name}_inclusive`] ? "<" : "≤"} ${formatNumber(max)}`;
  return <bdi>{[lower, upper].filter(Boolean).join(" · ")}</bdi>;
}

export default function RuleReferencePage() {
  const { t } = useTranslation("coordinatorManagement");
  const { t: label } = useTranslation("coordinatorForecasts");
  const { params, setParam } = useListParams({ category: "creditLimits" });
  const { bylaw, category, courseId } = params;
  const query = useQuery({
    queryKey: ["coordinator", "bylaw-reference"],
    queryFn: getBylawReference,
  });
  const rules = useQuery({
    queryKey: ["coordinator", "course-rules", courseId],
    enabled: /^[1-9]\d*$/.test(courseId ?? ""),
    queryFn: () => getCourseRules(Number(courseId)),
  });
  const norm = (value) =>
    value == null
      ? "—"
      : typeof value === "boolean"
        ? t(value ? "yes" : "no")
        : formatNumber(value);
  const source = {
    key: "source",
    header: t("source"),
    render: (row) => row.source_reference ?? "—",
  };
  const numberColumn = (key, title = key) => ({
    key,
    header: t(title),
    render: (row) => norm(row[key]),
  });
  const columns = {
    creditLimits: [
      numberColumn("priority"),
      {
        key: "term",
        header: label("term"),
        render: (row) => t(`termTypes.${row.term_type}`, { defaultValue: row.term_type }),
      },
      {
        key: "population",
        header: t("population"),
        render: (row) => t(`populations.${row.population}`, { defaultValue: row.population }),
      },
      { key: "cgpa", header: t("cgpa"), render: (row) => range(row, "cgpa", true) },
      numberColumn("min_credits", "minCredits"),
      numberColumn("max_credits", "maxCredits"),
      source,
    ],
    standing: [
      {
        key: "level",
        header: t("standing"),
        render: (row) => t(`levels.${row.level}`, { defaultValue: row.level }),
      },
      { key: "credits", header: t("earnedCredits"), render: (row) => range(row, "credits_passed") },
      source,
    ],
    grades: [
      { key: "letter", header: t("grade"), render: (row) => row.letter },
      numberColumn("grade_points", "points"),
      {
        key: "percentage",
        header: t("percentage"),
        render: (row) => range(row, "percentage", true),
      },
      source,
    ],
  };
  const chosen = categories.includes(category) ? category : categories[0];
  const comparison = [
    {
      key: "parameter",
      header: t("parameter"),
      render: (row) => t(`parameters.${row.parameter}`, { defaultValue: row.parameter }),
    },
    ...BYLAW_CODES.map((code) => ({
      key: code,
      header: label(`bylaws.${code}`),
      render: (row) => (
        <>
          {norm(row[code])}
          {row[`${code}_source`] && (
            <small className="block text-on-surface-variant">{row[`${code}_source`]}</small>
          )}
        </>
      ),
    })),
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title={t("rulesTitle")}
        description={t("rulesIntro")}
        meta={<Badge>{t("readOnly")}</Badge>}
      />
      {courseId && (
        <Card className="p-4">
          <h2 className="mb-3 font-semibold">{t("requisites")}</h2>
          {!rules.data ? (
            <ForecastState
              pending={rules.isLoading}
              error={rules.error?.status !== 404 && rules.error}
              empty="courseNotFound"
              retry={rules.refetch}
            />
          ) : (
            <div className="space-y-3">
              <p>
                {rules.data.course.code} · {rules.data.course.title}
              </p>
              <p className="text-body-sm text-on-surface-variant">{t("requisiteLogic")}</p>
              {rules.data.groups.length === 0 && <p>{t("noRules")}</p>}
              {rules.data.groups.map((group) => (
                <section
                  key={group.group_number}
                  className="rounded-lg bg-surface-container-low p-3"
                >
                  <h3 className="font-semibold">
                    {t("group", { group: formatNumber(group.group_number) })}
                  </h3>
                  <ul className="space-y-1">
                    {group.requisites.map((row) => (
                      <li key={row.id}>
                        <Badge>
                          {t(`requisiteTypes.${row.requisite_type}`, {
                            defaultValue: row.requisite_type,
                          })}
                        </Badge>{" "}
                        {row.required_course?.code ??
                          row.placement?.name ??
                          (row.standing_band &&
                            t(`levels.${row.standing_band.level}`, {
                              defaultValue: row.standing_band.level,
                            })) ??
                          "—"}
                        {row.standing_band && (
                          <span className="ms-2">{range(row.standing_band, "credits_passed")}</span>
                        )}
                        {row.source_reference && (
                          <small className="ms-2 text-on-surface-variant">
                            {row.source_reference}
                          </small>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </Card>
      )}
      {query.isPending || query.isError ? (
        <ForecastState pending={query.isPending} error={query.error} retry={query.refetch} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {query.data.bylaws.map((row) => (
              <StatCard
                key={row.code}
                icon="gavel"
                label={label(`bylaws.${row.code}`)}
                value={formatNumber(row.rule_count)}
                hint={t("registeredRules")}
              />
            ))}
          </div>
          <Card className="min-w-0">
            <CardHeader title={t("comparison")} />
            <DataTable
              columns={comparison}
              rows={query.data.comparison}
              getRowId={(row) => row.parameter}
              minWidth={630}
              caption={t("comparison")}
              empty={t("noRules")}
            />
          </Card>
          <Card className="grid items-end gap-3 p-4 sm:grid-cols-2">
            <ManagementFilter
              label={label("bylaw")}
              all={label("allBylaws")}
              value={bylaw}
              onChange={(value) => setParam("bylaw", value)}
              options={BYLAW_CODES.map((value) => ({ value, label: label(`bylaws.${value}`) }))}
            />
            <ManagementFilter
              label={t("category")}
              value={chosen}
              onChange={(value) => setParam("category", value)}
              options={categories.map((value) => ({ value, label: t(value) }))}
            />
          </Card>
          {query.data.bylaws
            .filter((row) => !bylaw || row.code === bylaw)
            .map((row) => {
              const rows =
                {
                  creditLimits: row.credit_limits,
                  standing: row.standing_bands,
                  grades: row.grade_scale?.entries,
                }[chosen] ?? [];
              const title = `${label(`bylaws.${row.code}`)} · ${t(chosen)}`;
              return (
                <Card className="min-w-0" key={row.code}>
                  <CardHeader title={title} subtitle={row.source_reference} />
                  <DataTable
                    columns={columns[chosen]}
                    rows={rows}
                    getRowId={(rule) => rule.id}
                    minWidth={560}
                    caption={title}
                    empty={t("noRules")}
                  />
                </Card>
              );
            })}
          {bylaw && !query.data.bylaws.some((row) => row.code === bylaw) && (
            <Alert
              tone="info"
              actions={
                <Button variant="ghost" onClick={() => setParam("bylaw", "")}>
                  {t("clearFilters")}
                </Button>
              }
            >
              {t("noRules")}
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
