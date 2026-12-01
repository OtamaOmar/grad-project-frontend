const NOTIFICATION_KEY_MAP = {
  "Import finished with warnings": "import_finished_warnings",
  "Open data gap: 2025 credit cap for CGPA 3.0–3.3": "open_data_gap_credit_cap",
  "Account deactivated: h.salem": "account_deactivated_salem",
  "Grade scale updated": "grade_scale_updated",
  "Forecast for Fall 2026 is ready": "forecast_fall_2026_ready",
  "Opening decision saved for CSC 302": "opening_decision_csc_302",
  "Forecast run failed": "forecast_run_failed",
  "Old-bylaw senior standing has no credit threshold": "old_bylaw_senior_standing",
  "Fall 2026 offering information updated": "fall_2026_offering_updated",
  "Opening decision saved for CSC 202": "opening_decision_csc_202",
  "Advising workflow arrives in Phase 2": "advising_workflow_phase_2",
  "Expected offerings for Fall 2026 are updated": "expected_offerings_updated",
  "Courses on your plan are expected in Fall 2026": "courses_on_plan_expected",
  "CSC 302 Database Systems: no separate lab this term": "csc_302_no_separate_lab",
  "Import finished": "import_finished",
};
const PRIVATE_PARAMS = new Set([
  "academic_year",
  "action",
  "audience",
  "lab_open",
  "lecture_open",
  "run_id",
  "student_id",
  "term_type",
  "tutorial_open",
]);
const PARAM_LABELS = {
  advisor_name: "advisor",
  batch: "batch",
  course_code: "course",
  student_count: "studentCount",
  student_name: "student",
  term: "term",
  university_id: "universityId",
  unmapped: "unmapped",
  role: "role",
};

function localizedEvent(item, t) {
  const { audience } = item.params ?? {};
  let key;

  if (item.type === "advisor_assignment") {
    if (audience === "student") {
      key = item.params.action === "transferred" ? "student_transferred" : "student_assigned";
    } else if (audience === "previous_advisor") {
      key = "student_transferred_out";
    } else if (audience === "advisor") {
      key =
        item.params.action === "transferred"
          ? "student_transferred_in"
          : "student_assigned_to_caseload";
    }
  } else if (item.type === "forecast_ready" && item.params.run_id) {
    key = "completed";
  } else if (item.type === "offering_decision") {
    key = audience;
  }

  if (!key) return null;
  const prefix = `notifications:events.${item.type}.${key}`;
  const params = { ...item.params };
  if (item.type === "forecast_ready" && params.term_type) {
    params.term_type = t(`notifications:termTypes.${params.term_type}`, {
      defaultValue: params.term_type,
    });
  }
  return {
    title: t(`${prefix}.title`, { ...params, defaultValue: item.title }),
    body: t(`${prefix}.body`, { ...params, defaultValue: item.body }),
  };
}

export function getLocalizedNotification(item, t) {
  if (!item) return { title: "", body: "" };

  const event = localizedEvent(item, t);
  if (event) return event;

  let slug = NOTIFICATION_KEY_MAP[item.title];
  if (!slug && item.title === "Welcome to the CS planning system") {
    slug = item.body?.includes("Help") ? "welcome_cs_planning_help" : "welcome_cs_planning_account";
  }
  if (slug) {
    const locTitle = t(`notifications:items.${slug}.title`, {
      defaultValue: item.title,
    });
    const locBody = t(`notifications:items.${slug}.body`, {
      defaultValue: item.body,
    });
    return { title: locTitle, body: locBody };
  }
  return { title: item.title, body: item.body };
}

export function getVisibleNotificationParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([key]) => !PRIVATE_PARAMS.has(key)));
}

export function getNotificationParamLabel(key, t) {
  const label = PARAM_LABELS[key];
  return label ? t(`notifications:meta.${label}`) : key;
}
