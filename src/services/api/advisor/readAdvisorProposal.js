import { env } from "@/config/env";
import { ApiError } from "@/services/ApiError";
import { http } from "@/services/http";

/** Advisor Phase 2 proposals are available only through the mock transport. */
export function readAdvisorProposal(path, options) {
  if (
    !env.useMocks ||
    env.realApiPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  ) {
    return Promise.reject(new ApiError({ status: 501, code: "ADVISOR_PROPOSAL_UNAVAILABLE" }));
  }
  return http.get(path, options);
}
