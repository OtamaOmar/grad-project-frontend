import { http } from "@/services/http";

/**
 * GET /data-gaps (CONTRACT). Recorded holes in the source data; status is open|resolved.
 * @param {{ status?: "open"|"resolved", category?: string, severity?: string,
 *   affected_entity?: string, q?: string, sort?: string, page?: number,
 *   page_size?: number }} [query] The live coordinator register uses the same list query as the admin read.
 * @returns {Promise<{ items: Array<{ id: number, gap_code: string, category: string, severity: string|null,
 *   affected_entity: string, status: "open"|"resolved", description: string,
 *   source_reference: string, notes: string|null, created_at: string,
 *   updated_at: string }>, total: number, page: number, page_size: number,
 *   open_count: number, resolved_count: number }>}
 */
export function listDataGaps(query) {
  return http.get("/data-gaps", { query });
}
