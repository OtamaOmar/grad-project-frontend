import {
  requireStudent,
  studentContext,
  studentProfile,
  transcriptByTerm,
} from "../../data/student/derive";

/**
 * Mirrors GET /student/academic-data. The student comes from the session; the transcript
 * is their own enrollment rows only.
 *
 * Response: { profile, summary, terms[], in_progress[] }. `in_progress` contains unresolved
 * attempts, not active enrollments. The real endpoint does not return credit caps or areas.
 */
export default [
  {
    method: "GET",
    path: "/student/academic-data",
    handler: () => {
      const { user, student } = requireStudent();
      const context = studentContext(student);
      const terms = transcriptByTerm(student);
      const sourceProfile = studentProfile(user, student);
      return {
        profile: {
          university_id: sourceProfile.university_id,
          cohort_year: sourceProfile.cohort_year,
          bylaw_code: sourceProfile.bylaw_code,
          program_code: sourceProfile.program_code,
          program_name: sourceProfile.program_name,
          track_code: sourceProfile.track_code,
          track_name: sourceProfile.track_name,
          english_path: sourceProfile.english_path,
          math_path: sourceProfile.math_path,
        },
        summary: context.summary,
        terms,
        in_progress: terms.flatMap((term) =>
          term.courses
            .filter((row) => row.attempt_state === "unresolved")
            .map((row) => ({ ...row, term: term.term })),
        ),
      };
    },
  },
];
