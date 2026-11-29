import { BYLAW } from "./reference";

/** Deterministic demo aggregates. No 2025 baseline sheet is available. */
export function mockForecastAggregate(course, random) {
  const empty = { by_rule: [], unresolved_reasons: [] };
  if (course.bylaw_id !== BYLAW.OLD)
    return {
      method: "simple_count",
      headcount: 0,
      counts: [0, 0, 0, 0],
      evidence: empty,
    };

  // These are synthetic history sizes, not observed registration data.
  const priorAttempts = course.id % 3 === 0 ? 20 : 35;
  const rates = priorAttempts >= 30;
  const weights = rates
    ? [
        [1, 100],
        [2, 100],
        [3, 100],
        [4, 80],
        [5, 100],
        [6, 25],
      ]
    : [
        [1, 100],
        [2, 100],
        [3, 100],
        [5, 100],
      ];
  let remainingCents = 0;
  const by_rule = weights.map(([rule, weight]) => {
    const count = 1 + Math.floor(random() * 12);
    const trimmed = count > 3 && random() < 0.25 ? 1 : 0;
    remainingCents += (count - trimmed) * weight;
    return { rule_number: rule, line_count: count, trimmed_by_cap_count: trimmed };
  });
  const unresolved = random() < 0.3 ? 1 + Math.floor(random() * 3) : 0;
  const firstYear = random() < 0.25 ? 1 + Math.floor(random() * 3) : 0;
  const unknownCap = course.counts_toward_registration_cap === null ? 2 : 0;
  return {
    method: rates ? "rates" : "simple_count",
    headcount: remainingCents / 100,
    counts: [unresolved, 0, firstYear, unknownCap],
    evidence: {
      by_rule,
      unresolved_reasons: unresolved
        ? [{ unresolved_reason: "senior_standing_unscored", line_count: unresolved }]
        : [],
    },
  };
}
