/** Maps the API user (snake_case, from GET /me) to the shape the UI uses. */
export function toSessionUser(apiUser) {
  if (!apiUser) return null;
  return {
    id: apiUser.id,
    role: apiUser.role,
    username: apiUser.username,
    displayName: apiUser.full_name || apiUser.username,
    studentId: apiUser.student_id ?? null,
    staffCode: apiUser.staff_code ?? null,
    phone: apiUser.phone ?? null,
    officeHours: apiUser.office_hours ?? null,
    // Null when the account has never saved one: nothing to apply then.
    preferredLanguage: apiUser.preferred_language ?? null,
    preferredTheme: apiUser.preferred_theme ?? null,
    onboarded: Boolean(apiUser.onboarded_at),
  };
}

export const SESSION_QUERY_KEY = ["session"];

const SIGNED_OUT_KEY = "acops_signed_out";

export function markSignedOut() {
  try {
    sessionStorage.setItem(SIGNED_OUT_KEY, "true");
  } catch {
    // Storage can be blocked; the auth guard still prevents access to protected routes.
  }
}

export function clearSignedOut() {
  try {
    sessionStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    // Storage can be blocked; login still establishes a fresh session.
  }
}

export function wasSignedOut() {
  try {
    return sessionStorage.getItem(SIGNED_OUT_KEY) === "true";
  } catch {
    return false;
  }
}
