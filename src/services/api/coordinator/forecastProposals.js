import { env } from "@/config/env";
import { ApiError } from "@/services/ApiError";
import { http } from "@/services/http";

/** Keep proposed reads on the mock transport until a backend contract is checked in. */
export function readForecastProposal(path, options) {
  if (
    !env.useMocks ||
    env.realApiPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  ) {
    return Promise.reject(new ApiError({ status: 501, code: "FORECAST_PROPOSAL_UNAVAILABLE" }));
  }
  return http.get(path, options);
}
