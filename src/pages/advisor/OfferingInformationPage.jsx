import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router";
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
import { advisorOfferingsApi } from "@/services/api/advisor/offerings";
import { formatDate, formatNumber } from "@/utils/format";
import { AdvisorFacts, AdvisorNotice, AdvisorState, AdvisorStatus } from "./AdvisorControls";
import { advisorUrl, codeLabel, COMPONENTS, paths, termLabel } from "./advisorData";

export default function OfferingInformationPage() {
  const { t } = useTranslation("advisor");
  const { courseId } = useParams();
  const [params] = useSearchParams();
  const requestedTerm = params.get("termId");
  const query = useQuery({
    queryKey: ["advisor", "offering", courseId, requestedTerm],
    queryFn: () =>
      advisorOfferingsApi.get(courseId, { academic_term_id: requestedTerm ?? undefined }),
  });
  const data = query.isError ? undefined : query.data;
  const term = data?.planning_term;
  const termId = term?.id ?? requestedTerm;
  const back = advisorUrl(paths.offerings, {
    termId: query.error?.status === 400 ? undefined : termId,
  });
  if (!data)
    return (
      <div className="space-y-4">
        <PageHeader title={t("offeringDetail")} />
        <AdvisorState query={query} back={back} />
      </div>
    );

  const { course, components, forecast, offering, decision, requisites } = data;
  const byType = (type) => components.find((row) => row.component_type === type);
  const [lecture, tutorial, lab] = COMPONENTS.map(byType);
  const hoursLabel = (row) =>
    t("weeklyHoursValue", {
      component: codeLabel(t, "components", row.component_type),
      count: formatNumber(row.weekly_contact_hours),
    });
  const componentColumns = [
    {
      key: "component",
      header: t("component"),
      render: (row) => (
        <>
          {codeLabel(t, "components", row.component_type)}
          {row.lab_kind && (
            <small className="block text-on-surface-variant">
              {codeLabel(t, "labKinds", row.lab_kind)}
            </small>
          )}
        </>
      ),
    },
    {
      key: "hours",
      header: t("weeklyHours"),
      render: (row) => formatNumber(row.weekly_contact_hours),
    },
    {
      key: "size",
      header: t("classSize"),
      render: (row) => formatNumber(forecast?.[`${row.component_type}_class_size`]),
    },
    {
      key: "implied",
      header: t("impliedSections"),
      render: (row) => formatNumber(offering[`implied_${row.component_type}_sections`]),
    },
    {
      key: "decision",
      header: t("offeringStatus"),
      render: (row) => {
        const flag = decision?.[`${row.component_type}_open`];
        return (
          <AdvisorStatus
            group="decision"
            value={flag == null ? "not_decided" : flag ? "open" : "not_open"}
          />
        );
      },
    },
  ];
  const rules = [
    { key: "rule", header: t("rule"), render: (row) => formatNumber(row.rule_number) },
    { key: "count", header: t("evidenceLines"), render: (row) => formatNumber(row.line_count) },
    {
      key: "trimmed",
      header: t("trimmed"),
      render: (row) => formatNumber(row.trimmed_by_cap_count),
    },
  ];
  const reasons = [
    {
      key: "reason",
      header: t("reason"),
      render: (row) => codeLabel(t, "reasons", row.unresolved_reason),
    },
    { key: "count", header: t("evidenceLines"), render: (row) => formatNumber(row.line_count) },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <Button as={Link} icon="arrow_back" variant="ghost" to={back}>
          {t("offerings")}
        </Button>
      </div>
      <PageHeader
        title={t("offeringDetailNamed", { code: course.code })}
        description={t("titleWithCredits", {
          title: course.title,
          count: formatNumber(course.credits),
        })}
        meta={
          <>
            <Badge tone="outline">{termLabel(t, term)}</Badge>
            <Badge>{codeLabel(t, "bylaws", course.bylaw_code)}</Badge>
            <Badge tone="outline">{t("readOnly")}</Badge>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon="co_present"
          label={t("instructionalFormat")}
          value={lecture ? hoursLabel(lecture) : "—"}
          hint={tutorial && hoursLabel(tutorial)}
        />
        <StatCard
          icon="science"
          label={t("labSession")}
          value={lab ? hoursLabel(lab) : t("none")}
          hint={lab?.lab_kind && codeLabel(t, "labKinds", lab.lab_kind)}
        />
        <StatCard icon="calendar_month" label={t("targetTerm")} value={termLabel(t, term)} />
        <StatCard
          icon="groups"
          label={t("headcount")}
          value={formatNumber(offering.predicted_headcount)}
          hint={codeLabel(t, "methods", offering.method)}
          badge={<AdvisorStatus group="decision" value={offering.decision_status} />}
          footer={
            <>
              <span className="text-on-surface-variant">{t("impliedSections")}</span>
              <strong>{formatNumber(offering.implied_sections_total)}</strong>
            </>
          }
        />
      </div>
      {!forecast && <Alert tone="info">{t("noCourseForecast")}</Alert>}
      <Card className="min-w-0">
        <CardHeader title={t("capacity")} subtitle={t("capacityHint")} />
        <DataTable
          columns={componentColumns}
          rows={components}
          getRowId={(row) => row.component_type}
          minWidth={630}
          caption={t("capacity")}
          empty={t("noComponents")}
        />
      </Card>
      <Card className="min-w-0">
        <CardHeader title={t("offeringDecision")} />
        <div className="p-4">
          {decision ? (
            <AdvisorFacts
              items={[
                [
                  t("offeringStatus"),
                  <AdvisorStatus group="decision" value={offering.decision_status} />,
                ],
                [t("approver"), decision.approved_by_name],
                [t("decisionDate"), formatDate(decision.approved_at, "datetime")],
                [t("decisionNotes"), decision.decision_notes],
                ...COMPONENTS.filter((type) => decision[`${type}_open`] != null).map((type) => [
                  codeLabel(t, "components", type),
                  <AdvisorStatus
                    group="decision"
                    value={decision[`${type}_open`] ? "open" : "not_open"}
                  />,
                ]),
              ]}
            />
          ) : (
            <p>{t("noDecision")}</p>
          )}
        </div>
      </Card>
      <div className="grid min-w-0 gap-5 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader title={t("ruleEvidence")} subtitle={forecast?.source_reference} />
          <DataTable
            columns={rules}
            rows={forecast?.evidence?.by_rule ?? []}
            getRowId={(row) => row.rule_number}
            minWidth={480}
            caption={t("ruleEvidence")}
            empty={t("noEvidence")}
          />
        </Card>
        <Card className="min-w-0">
          <CardHeader title={t("unresolvedReasons")} />
          <DataTable
            columns={reasons}
            rows={forecast?.evidence?.unresolved_reasons ?? []}
            getRowId={(row) => row.unresolved_reason}
            minWidth={420}
            caption={t("unresolvedReasons")}
            empty={t("noReasons")}
          />
        </Card>
      </div>
      {requisites.length > 0 && (
        <Card>
          <CardHeader title={t("requisites")} subtitle={t("requisiteLogic")} />
          <ul className="space-y-2 p-4">
            {requisites.map((row) => (
              <li key={row.requisite_id} className="flex flex-wrap items-center gap-2">
                <Badge tone="outline">
                  {t("group", { number: formatNumber(row.group_number) })}
                </Badge>
                <bdi>
                  {row.required_course_code ??
                    (row.placement_id
                      ? t("placement")
                      : codeLabel(t, "standing", row.standing_level))}
                </bdi>
                {row.standing_min_credits != null && (
                  <span>
                    {t("minimumStandingCredits", { count: formatNumber(row.standing_min_credits) })}
                  </span>
                )}
                {row.source_reference && (
                  <small className="text-on-surface-variant">{row.source_reference}</small>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <AdvisorNotice />
    </div>
  );
}
