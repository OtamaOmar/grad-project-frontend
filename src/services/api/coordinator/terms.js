import { http } from "@/services/http";

/**
 * GET /coordinator/terms (backend #52). Term picker options, newest first.
 * @returns {Promise<{ items: Array<{ id: number, academic_year: number, term_type: string, is_finalised: boolean,
 *   status: string, starts_on: string, ends_on: string, registration_locked: boolean,
 *   is_planning_term: boolean, run_count: number, latest_completed_run_id: string|null,
 *   decision_count: number }>, total: number, planning_term_id: number,
 *   default_cutoff_term_id: number }>}
 */
export function listCoordinatorTerms() {
  return http.get("/coordinator/terms");
}

/**
 * PUT /coordinator/planning-term (backend #75). The coordinator picks the planning term; one term
 * holds the flag. Audited. The same term again changes nothing.
 * @param {number} termId
 * @returns {Promise<{ planning_term_id: number, unchanged: boolean }>}
 */
export function setPlanningTerm(termId) {
  return http.put("/coordinator/planning-term", { term_id: termId });
}
