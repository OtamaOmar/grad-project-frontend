import {
  electivePoolCourses,
  electivePools,
  planSlots,
  planTemplates,
} from "../../data/admin/study-plans";
import { findCourse } from "../../data/courses";
import { bylaws, dataGaps, programs, tracks } from "../../data/reference";
import { requireRole } from "../../session";
import { findOr404 } from "../../utils";

/** Backend draft PR #39: database-derived sheet fields; coverage fields stay null. */
function courseFields(id) {
  const course = findCourse(id);
  return course ? { code: course.code, title: course.title, credits: course.credits } : null;
}

function toSlot(slot) {
  const { id, study_year, term_type, position, course_id, elective_pool_id, source_reference } =
    slot;
  const pool = electivePools.find((item) => item.id === elective_pool_id);
  return {
    id,
    study_year,
    term_type,
    position,
    course_id,
    elective_pool_id,
    source_reference,
    course: courseFields(course_id),
    elective_pool: pool
      ? {
          name: pool.name,
          choose_count: pool.choose_count,
          courses: electivePoolCourses
            .filter((row) => row.elective_pool_id === pool.id)
            .map((row) => courseFields(row.course_id))
            .filter(Boolean),
        }
      : null,
  };
}

function slotCredits(slot) {
  if (slot.course_id != null) return slot.course?.credits ?? null;
  const pool = slot.elective_pool;
  const sizes = new Set(pool?.courses.map((course) => course.credits));
  if (sizes.size !== 1 || sizes.has(null) || sizes.has(undefined) || pool.choose_count == null)
    return null;
  return [...sizes][0] * pool.choose_count;
}

function baselineGaps() {
  return dataGaps
    .filter((gap) => gap.status === "open" && /plan_slot|plan_template/i.test(gap.affected_entity))
    .map((gap) => {
      // Mock workbook labels differ from the backend imports. Link named sheets to their bylaw.
      const bylawIds = planTemplates
        .filter((template) => gap.source_reference?.includes(template.source_sheet))
        .map((template) => template.bylaw_id);
      const scope =
        gap.bylaw_scope ??
        bylaws.filter((bylaw) => bylawIds.includes(bylaw.id)).map((bylaw) => bylaw.code);
      return { ...gap, bylaw_scope: scope };
    });
}

function toTemplateRow(template, gaps) {
  const slots = planSlots.filter((slot) => slot.plan_template_id === template.id).map(toSlot);
  const track = tracks.find((item) => item.id === template.track_id);
  const bylawCode = bylaws.find((item) => item.id === template.bylaw_id)?.code ?? null;
  const credits = slots.map(slotCredits);
  return {
    ...template,
    bylaw_code: bylawCode,
    program_code: programs.find((program) => program.id === template.program_id)?.code ?? null,
    track_code: track?.code ?? null,
    track_name: track?.name ?? null,
    slot_count: slots.length,
    elective_slot_count: slots.filter((slot) => slot.elective_pool_id != null).length,
    total_credits: credits.some((value) => value == null)
      ? null
      : credits.reduce((sum, value) => sum + value, 0),
    term_types_used: [...new Set(slots.map((slot) => slot.term_type))],
    matched_student_count: null,
    unreadable_regions: [],
    status: gaps.some((gap) => gap.bylaw_scope.includes(bylawCode)) ? "partial" : "complete",
  };
}

export default [
  {
    method: "GET",
    path: "/coordinator/study-plan-baseline",
    handler: () => {
      requireRole("coordinator");
      const gaps = baselineGaps();
      const items = planTemplates.map((template) => toTemplateRow(template, gaps));
      return {
        items,
        total: items.length,
        templates_2025: items.filter((template) => template.bylaw_code === "bylaw_2025"),
        students_without_template: null,
        students_2025_without_sheet: null,
        data_gaps: gaps.filter((gap) =>
          items.some((template) => gap.bylaw_scope.includes(template.bylaw_code)),
        ),
      };
    },
  },
  {
    method: "GET",
    path: "/coordinator/study-plan-baseline/:templateId",
    handler: ({ params }) => {
      requireRole("coordinator");
      const template = findOr404(planTemplates, params.templateId, "Plan template");
      const slots = planSlots
        .filter((slot) => slot.plan_template_id === template.id)
        .sort(
          (a, b) =>
            a.study_year - b.study_year ||
            a.term_type.localeCompare(b.term_type) ||
            a.position - b.position,
        )
        .map(toSlot);
      return { ...toTemplateRow(template, baselineGaps()), slots };
    },
  },
];
