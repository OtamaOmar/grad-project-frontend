/** Where the language and theme chosen in this browser are kept (shared by every page). */
export const LANGUAGE_KEY = "language";
export const THEME_KEY = "theme";

/** True when this browser already has a choice for `key` (set on any page, signed in or not). */
export function hasSavedChoice(key) {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}
