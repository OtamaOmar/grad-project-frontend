import { dataGaps } from "../../data/reference";
import { mockError } from "../../errors";
import { requireRole } from "../../session";
import { listResponse } from "../../utils";

/**
 * GET /data-gaps is a CONTRACT endpoint (docs/api-contract.md): recorded holes in the
 * source data. status is `open` or `resolved`. Coordinator only; a student gets 403.
 *
 * Mirrors the coordinator register and its unfiltered totals.
 */

const SORTS = [
  "id",
  "gap_code",
  "category",
  "status",
  "affected_entity",
  "created_at",
  "updated_at",
];

export default [
  {
    method: "GET",
    path: "/data-gaps",
    handler: ({ query }) => {
      requireRole("coordinator");
      const sort = query.sort || "id";
      if (!SORTS.includes(sort.replace(/^-/, "")))
        throw mockError(400, "VALIDATION_ERROR", "Unknown sort.");
      const rows = dataGaps.map((gap) => ({
        ...gap,
        gap_code: "GAP-" + String(gap.id).padStart(3, "0"),
      }));
      const list = listResponse(
        rows,
        { ...query, sort: sort.replace("gap_code", "id") },
        {
          searchFields: [
            "gap_code",
            "description",
            "source_reference",
            "notes",
            "category",
            "affected_entity",
          ],
          filters: ["status", "category", "severity", "affected_entity"],
          defaultSort: "id",
        },
      );
      return {
        ...list,
        open_count: dataGaps.filter((gap) => gap.status === "open").length,
        resolved_count: dataGaps.filter((gap) => gap.status === "resolved").length,
      };
    },
  },
];
