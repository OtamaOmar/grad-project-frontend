import { generatePath } from "react-router";
import { PATHS } from "@/routes/paths";
import { formatNumber } from "@/utils/format";

export const BYLAWS = ["old_cs", "bylaw_2025"];
export const STANDING = ["freshman", "sophomore", "junior", "senior", "not_scored"];
export const FLAGS = [
  "low_cgpa",
  "unresolved_attempt",
  "failed_outstanding",
  "no_template",
  "null_credit_cap",
];
export const DECISIONS = ["open", "not_open", "not_decided", "not_forecast"];
export const ELIGIBILITY = ["eligible", "not_eligible", "unresolved"];
export const PROJECTIONS = ["expected", "unresolved", "later"];
export const COMPONENTS = ["lecture", "tutorial", "lab"];
export const paths = PATHS.advisor;

export function advisorUrl(path, { studentId, courseId, termId, ...filters } = {}) {
  const pathname = generatePath(path, { studentId, courseId });
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return params.size ? `${pathname}?${params}` : pathname;
}

export function termLabel(t, term) {
  if (!term?.term_type || term.academic_year == null) return t("unknown");
  return t("termLabel", {
    season: codeLabel(t, "terms", term.term_type),
    year: formatNumber(term.academic_year, { useGrouping: false }),
  });
}

export function codeLabel(t, group, value) {
  return value == null || value === ""
    ? t("unknown")
    : t(`${group}.${value}`, { defaultValue: t("unknown") });
}

export const optionsFor = (t, group, codes) =>
  codes.map((value) => ({ value, label: codeLabel(t, group, value) }));
export const pageNumber = (value) =>
  Number.isSafeInteger(Number(value)) ? Math.max(1, Number(value)) : 1;
