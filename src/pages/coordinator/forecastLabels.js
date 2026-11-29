import { formatNumber } from "@/utils/format";

export function termName(t, term) {
  return term
    ? t("termName", {
        season: t(`terms.${term.term_type}`, { defaultValue: "—" }),
        year: formatNumber(term.academic_year, { useGrouping: false }),
      })
    : "—";
}
