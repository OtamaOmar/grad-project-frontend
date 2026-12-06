import { PATHS } from "@/routes/paths";

const paths = PATHS.coordinator;
export const FORECAST_TABS = [
  { to: paths.forecastRuns, label: "forecastRuns" },
  { to: paths.courseForecasts, label: "courseForecasts" },
];
export const DECISION_TABS = [
  { to: paths.decisions, label: "decisions" },
  { to: paths.decisionHistory, label: "history" },
];
