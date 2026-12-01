import { env } from "@/config/env";
import { ApiError } from "./ApiError";

/**
 * Single HTTP entry point. Pages never call fetch directly: they call a function in
 * services/api/*, which calls http.get/post/... here.
 *
 * Every call goes to the real backend. There is no mock data in the app: tests fake this
 * module (src/test/setup.js).
 */

function buildQuery(query) {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.append(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

async function parseBody(response) {
  if (response.status === 204) return null;
  const type = response.headers.get("content-type") ?? "";
  return type.includes("application/json") ? response.json() : response.text();
}

// The API lists field problems as details: [{ path, message, code? }]. Forms read them as
// details.fields: { field: code }, so the list is turned into that map here (the list
// stays as details.issues). With one problem, its own message is the more useful text.
function fieldIssues(envelope) {
  if (!Array.isArray(envelope.details)) {
    return { details: envelope.details, message: envelope.message };
  }
  const issues = envelope.details;
  return {
    details: {
      issues,
      fields: Object.fromEntries(issues.map((issue) => [issue.path, issue.code ?? "invalid"])),
    },
    message: issues.length === 1 ? issues[0].message : envelope.message,
  };
}

async function networkRequest(method, path, { query, body, signal } = {}) {
  let response;
  try {
    response = await fetch(`${env.apiUrl}${path}${buildQuery(query)}`, {
      method,
      signal,
      credentials: "include", // session JWT lives in an httpOnly cookie
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError({ status: 0, code: "NETWORK_ERROR", message: error.message });
  }

  const data = await parseBody(response);
  if (!response.ok) {
    const envelope = data?.error ?? data ?? {};
    const { details, message } = fieldIssues(envelope);
    throw new ApiError({ status: response.status, code: envelope.code, message, details });
  }
  return data;
}

// Calls the backend does not serve yet (backend docs/frontend-api-inventory.md). They fail
// at once with NOT_WIRED, so the page says "not connected yet" instead of showing sample data.
// Remove a line here when its route is built.
const NOT_WIRED = [
  /^\/auth\/(forgot-password|reset-password|verify-reset-token)$/, // email delivery not decided
  /^\/help(\/|$)/,
  /^\/notifications(\/|$)/,
  /^\/profile$/, // the profile page uses /me and /me/onboarding
  /^\/courses\/[^/]+\/rules$/, // Backend B (Ayman)
  /^\/explanations$/, // waits for the FastAPI service
];

export const isNotWired = (path) => NOT_WIRED.some((pattern) => pattern.test(path));

async function request(method, path, options) {
  if (isNotWired(path)) {
    throw new ApiError({
      status: 501,
      code: "NOT_WIRED",
      message: "This part is not connected to the backend yet.",
    });
  }
  return networkRequest(method, path, options);
}

export const http = {
  get: (path, options) => request("GET", path, options),
  post: (path, body, options) => request("POST", path, { ...options, body }),
  put: (path, body, options) => request("PUT", path, { ...options, body }),
  patch: (path, body, options) => request("PATCH", path, { ...options, body }),
  delete: (path, options) => request("DELETE", path, options),
};
