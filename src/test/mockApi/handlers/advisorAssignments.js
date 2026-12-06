import { advisorAssignments, appUsers, students } from "../data/people";
import { BYLAW } from "../data/reference";
import { mockError } from "../errors";
import { requireRole } from "../session";
import { listResponse, now } from "../utils";

/** Mirrors /api/advisor-assignments (coordinators and admins). Edits the shared mock map. */

const assignedAt = {};
const advisorOf = (studentId) =>
  Number(Object.entries(advisorAssignments).find(([, ids]) => ids.includes(studentId))?.[0]) ||
  null;
const removeStudent = (studentId) => {
  for (const ids of Object.values(advisorAssignments)) {
    const at = ids.indexOf(studentId);
    if (at >= 0) ids.splice(at, 1);
  }
};
const activeAdvisors = () => appUsers.filter((u) => u.role === "advisor" && u.is_active);

export default [
  {
    method: "GET",
    path: "/advisor-assignments/advisors",
    handler: () => {
      requireRole("coordinator", "admin");
      return {
        items: activeAdvisors().map((u) => ({
          id: u.id,
          username: u.username,
          full_name: u.full_name,
          staff_code: u.staff_code,
          student_count: (advisorAssignments[u.id] ?? []).length,
        })),
        unassigned_student_count: students.filter((s) => !advisorOf(s.id)).length,
      };
    },
  },
  {
    method: "GET",
    path: "/advisor-assignments/students",
    handler: ({ query }) => {
      requireRole("coordinator", "admin");
      const rows = students
        .map((s) => {
          const advisorId = advisorOf(s.id);
          const advisor = appUsers.find((u) => u.id === advisorId);
          return {
            student_id: s.id,
            university_id: s.university_id,
            student_name: appUsers.find((u) => u.student_id === s.id)?.full_name ?? null,
            cohort_year: s.cohort_year,
            bylaw_code: s.bylaw_id === BYLAW.NEW ? "bylaw_2025" : "old_cs",
            track_code: null,
            advisor_id: advisorId,
            advisor_username: advisor?.username ?? null,
            advisor_name: advisor?.full_name ?? null,
            assigned_at: advisorId ? (assignedAt[s.id] ?? "2026-09-01T09:00:00Z") : null,
          };
        })
        .filter(
          (row) =>
            (!query?.advisor_id || row.advisor_id === Number(query.advisor_id)) &&
            (query?.unassigned !== "true" || row.advisor_id === null) &&
            (query?.assigned !== "true" || row.advisor_id !== null),
        );
      return listResponse(rows, query, {
        searchFields: ["university_id", "student_name"],
        filters: ["bylaw_code"],
        defaultSort: "university_id",
      });
    },
  },
  {
    method: "PUT",
    path: "/advisor-assignments",
    handler: ({ body }) => {
      requireRole("coordinator", "admin");
      const advisor = activeAdvisors().find((u) => u.id === Number(body?.advisor_id));
      if (!advisor) {
        throw mockError(400, "VALIDATION_FAILED", "This is not an active advisor account.", {
          fields: { advisor_id: "invalid" },
        });
      }
      const ids = [...new Set(body?.student_ids ?? [])].map(Number);
      let added = 0;
      let moved = 0;
      for (const id of ids) {
        const current = advisorOf(id);
        if (current === advisor.id) continue;
        if (current) moved += 1;
        else added += 1;
        removeStudent(id);
        (advisorAssignments[advisor.id] ??= []).push(id);
        assignedAt[id] = now();
      }
      return { advisor_id: advisor.id, added, moved, unchanged: ids.length - added - moved };
    },
  },
  {
    method: "POST",
    path: "/advisor-assignments/unassign",
    handler: ({ body }) => {
      requireRole("coordinator", "admin");
      const ids = [...new Set(body?.student_ids ?? [])].map(Number);
      const removed = ids.filter((id) => advisorOf(id)).length;
      ids.forEach(removeStudent);
      return { removed, not_assigned: ids.length - removed };
    },
  },
];
