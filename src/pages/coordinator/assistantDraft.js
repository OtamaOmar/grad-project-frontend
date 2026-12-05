const positiveId = (value) =>
  /^[1-9]\d*$/.test(value ?? "") && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;

const FLAG_KEYS = ["lecture_open", "tutorial_open", "lab_open"];

// An offering-decision draft from the AI assistant (contracts/ai-assistant.md, Drafts),
// passed in router state. Only known fields pass; anything else drops the whole draft.
// It only prefills the editor: nothing is saved until the coordinator presses Save.
export function readAssistantDraft(state) {
  const draft = state?.assistantDraft;
  if (draft?.kind !== "offering_decision" || !draft.values || typeof draft.values !== "object")
    return null;
  const { course_id, academic_term_id, decision_notes, ...flags } = draft.values;
  const courseId = positiveId(course_id);
  const termId = positiveId(academic_term_id);
  if (!courseId || !termId) return null;
  if (Object.keys(flags).some((key) => !FLAG_KEYS.includes(key))) return null;
  if (Object.values(flags).some((value) => ![true, false, null].includes(value))) return null;
  if (decision_notes != null && typeof decision_notes !== "string") return null;
  return { courseId, termId, flags, notes: decision_notes?.slice(0, 2000) ?? null };
}
