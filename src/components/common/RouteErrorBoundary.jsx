import { useEffect } from "react";
import { useRouteError } from "react-router";
import { errorKindOf } from "@/components/ui";
import { logger } from "@/services/logger";
import { StatusPage } from "./StatusPage";

/**
 * errorElement for the router. It replaces the whole tree (no shell, no session), so the
 * page is standalone. The status of the error picks the page: 404, 403, 500, offline...
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const kind = errorKindOf(error);
  useEffect(() => {
    // API failures were already reported by http.js; a crash is a bug in a page.
    if (kind === "crash") logger.error("crash", error?.message ?? String(error), { stack: error?.stack });
  }, [error, kind]);

  return <StatusPage kind={kind} standalone />;
}
