/** Forecast I/O excludes the immediately preceding fall's grades for a spring run. */
export function forecastCutoffTerms(terms, target) {
  if (!target?.starts_on) return [];
  let boundary = target.starts_on;
  if (target.term_type === "spring") {
    const precedingFall = terms.reduce(
      (latest, term) =>
        term.term_type === "fall" && term.starts_on < target.starts_on && term.starts_on > latest
          ? term.starts_on
          : latest,
      "",
    );
    if (precedingFall) boundary = precedingFall;
  }
  return terms.filter((term) => term.starts_on && term.starts_on < boundary);
}
