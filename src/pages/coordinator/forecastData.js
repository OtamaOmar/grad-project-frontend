import { useQuery } from "@tanstack/react-query";
import { env } from "@/config/env";
import { useSearchParams } from "react-router";
import { listCoordinatorTerms } from "@/services/api/coordinator/terms";
import { listForecastRuns } from "@/services/api/coordinator/forecastRuns";

export const COMPONENTS = ["lecture", "tutorial", "lab"];

export function forecastUrl(path, { termId, runId, courseId } = {}) {
  const query = new URLSearchParams();
  if (termId) query.set("termId", termId);
  if (runId) query.set("runId", runId);
  if (courseId) query.set("courseId", courseId);
  return query.size ? `${path}?${query}` : path;
}

const unavailable = { code: "FORECAST_PROPOSAL_UNAVAILABLE" };

export function useForecastTerms(enabled) {
  return useQuery({ queryKey: ["coordinator", "terms"], queryFn: listCoordinatorTerms, enabled });
}

export async function allPages(fetchPage) {
  const first = await fetchPage({ page: 1, page_size: 100 });
  const items = [...first.items];
  const pageSize = first.page_size || 100;
  for (let page = 2; page <= Math.ceil(first.total / pageSize); page += 1) {
    const next = await fetchPage({ page, page_size: pageSize });
    items.push(...next.items);
  }
  return items;
}

export function useForecastRuns(termId, enabled) {
  return useQuery({
    queryKey: ["coordinator", "runs", termId],
    enabled: Boolean(termId && enabled),
    queryFn: async () => {
      const runs = await allPages((page) => listForecastRuns({ termId, ...page }));
      return runs.sort((a, b) => (b.started_at ?? "").localeCompare(a.started_at ?? ""));
    },
    refetchInterval: (query) =>
      query.state.data?.some(({ status }) => status === "running" || status === "pending")
        ? 5000
        : false,
  });
}

export function useForecastContext() {
  const [params, setParams] = useSearchParams();
  const enabled =
    env.useMocks &&
    !env.realApiPaths.some(
      (path) =>
        path === "/coordinator" ||
        path === "/coordinator/terms" ||
        path.startsWith("/coordinator/forecast-runs") ||
        path.startsWith("/forecast-runs"),
    );
  const terms = useForecastTerms(enabled);
  const termId = Number(params.get("termId")) || terms.data?.planning_term_id;
  const requestedRun = params.get("runId");
  const runs = useForecastRuns(termId, enabled);
  const run =
    runs.data?.find((row) => (row.id ?? row.forecast_run_id) === requestedRun) ??
    (!requestedRun ? runs.data?.find((row) => row.status === "completed") : undefined);
  // Older links contain just a run ID. Resolve them using term-scoped contract reads.
  const lookup = useQuery({
    queryKey: ["coordinator", "run-lookup", requestedRun, termId],
    enabled: Boolean(enabled && requestedRun && !run && runs.isSuccess && terms.isSuccess),
    queryFn: async () => {
      for (const term of terms.data.items) {
        if (term.id === termId || term.run_count === 0) continue;
        const rows = await allPages((page) => listForecastRuns({ termId: term.id, ...page }));
        const match = rows.find((row) => (row.id ?? row.forecast_run_id) === requestedRun);
        if (match) return match;
      }
      return null;
    },
  });
  const resolved = run ?? lookup.data;
  return {
    terms,
    runs,
    lookup,
    termId: resolved?.academic_term_id ?? termId,
    run: enabled ? resolved : undefined,
    runId: enabled ? (resolved?.id ?? resolved?.forecast_run_id) : undefined,
    requestedRun,
    courseId: params.get("courseId"),
    pending: enabled && (terms.isPending || runs.isLoading || (lookup.isFetching && !resolved)),
    error: enabled ? (terms.error ?? runs.error ?? lookup.error) : unavailable,
    retry: () => {
      if (terms.isError) terms.refetch();
      if (runs.isError) runs.refetch();
      if (lookup.isError) lookup.refetch();
    },
    setContext: (next) => setParams(next),
  };
}

export function downloadForecastCsv(name, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          const safe =
            typeof cell === "string" && /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function bylawTotals(rows) {
  const totals = new Map();
  for (const row of rows) {
    if (row.predicted_headcount == null) continue;
    const bylaw = row.bylaw_code ?? "unknown";
    totals.set(bylaw, (totals.get(bylaw) ?? 0) + Math.round(Number(row.predicted_headcount) * 100));
  }
  return [...totals].map(([bylaw, cents]) => ({ bylaw, headcount: cents / 100 }));
}

export const BYLAW_CODES = ["old_cs", "bylaw_2025"];
