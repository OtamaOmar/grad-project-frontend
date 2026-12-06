import { http } from "@/services/http";

/**
 * Advisor assignment (backend /api/advisor-assignments, coordinators and admins).
 * One advisor per student; assigning a student who has another advisor moves them.
 */
export const advisorAssignmentsApi = {
  /** @returns {Promise<{ items: Array<{ id, username, full_name, staff_code, student_count }>, unassigned_student_count: number }>} */
  advisors: () => http.get("/advisor-assignments/advisors"),
  /**
   * @param {{ q?: string, advisor_id?: number, unassigned?: "true", assigned?: "true", bylaw_code?: string,
   *   sort?: string, page?: number, page_size?: number }} [query]
   */
  students: (query) => http.get("/advisor-assignments/students", { query }),
  /** @returns {Promise<{ advisor_id, added, moved, unchanged }>} */
  assign: (advisorId, studentIds) =>
    http.put("/advisor-assignments", { advisor_id: advisorId, student_ids: studentIds }),
  /** @returns {Promise<{ removed, not_assigned }>} */
  unassign: (studentIds) => http.post("/advisor-assignments/unassign", { student_ids: studentIds }),
};
