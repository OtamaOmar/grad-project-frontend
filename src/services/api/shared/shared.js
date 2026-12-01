import { http } from "@/services/http";

/**
 * Shared page APIs. User-specific operations act on the session user only.
 */
export const notificationsApi = {
  /**
   * GET /notifications — newest first.
   * @param {{q?: string, type?: string, severity?: string,
   *   is_read?: boolean, page?: number, page_size?: number}} [query]
   * @returns {Promise<{items: Array<{id: number, user_id: number, type: string, severity: string,
   *   title: string, body: string, link: string|null, params: object, is_read: boolean,
   *   read_at: string|null, created_at: string}>, total: number, page: number, page_size: number,
   *   unread_count: number, action_required_count: number, conflict_count: number,
   *   counts_by_type: Record<string, number>, types: string[]}>}
   */
  list: (query) => http.get("/notifications", { query }),

  /**
   * POST /notifications/:id/read (idempotent; 404 for another user's notification)
   * @param {number|string} id
   * @returns {Promise<object>} the updated notification
   */
  markRead: (id) => http.post(`/notifications/${id}/read`),

  /**
   * POST /notifications/read-all
   * @returns {Promise<{updated: number, unread_count: number}>}
   */
  markAllRead: () => http.post("/notifications/read-all"),

  /**
   * POST /notifications/:id/dismiss — hides only the session user's notification.
   * @param {number|string} id
   */
  dismiss: (id) => http.post(`/notifications/${id}/dismiss`),
};

export const profileApi = {
  /**
   * GET /profile
   * @returns {Promise<{profile: {id: number, role: string, username: string, full_name: string|null,
   *   display_id: string|null, auth_provider: string, preferred_language: "en"|"ar",
   *   preferred_theme: "light"|"dark", onboarded_at: string|null, last_login_at: string|null,
   *   created_at: string, updated_at: string, student: object|null}}>}
   */
  get: () => http.get("/profile"),

  /**
   * PATCH /profile — role, username and the student link are read-only (400 if sent).
   * @param {{full_name?: string, preferred_language?: "en"|"ar", preferred_theme?: "light"|"dark"}} changes
   * @returns {Promise<{profile: object}>} same shape as get()
   */
  update: (changes) => http.patch("/profile", changes),
};
