import { formatDate, formatNumber } from "@/utils/format";

export function termName(t, term) {
  return term
    ? t("termName", {
        season: t(`terms.${term.term_type}`, { defaultValue: "—" }),
        year: formatNumber(term.academic_year, { useGrouping: false }),
      })
    : "—";
}

// Date-only fields are academic calendar dates, independent of time zone.
export function formatTermDate(value) {
  return formatDate(
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T00:00:00" : value,
  );
}
