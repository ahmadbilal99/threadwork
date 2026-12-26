// One place that knows how to talk to the backend.
//
// In development, Vite proxies /api to the Express server (see vite.config.js),
// so the base URL is empty. In production the site and the API live on different
// domains, so the API address comes from VITE_API_URL (set at build time).
const API_BASE = import.meta.env.DEV ? "" : (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

// False when a production build has no API address: forms then run in demo mode.
export const API_CONFIGURED = import.meta.env.DEV || Boolean(API_BASE);

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status; // HTTP status, or 0 when the server was unreachable
    this.code = code;     // machine-readable reason such as SLOT_FULL
  }
}

export async function apiFetch(path, { method = "GET", body, token } = {}) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Could not reach the server. Please try again, or call us.", 0);
  }

  let data = null;
  try { data = await response.json(); } catch { /* empty or non-JSON body */ }

  if (!response.ok) {
    // Field-level problems ("Please enter a valid phone number.") are more useful than the summary.
    const detail = data?.fields ? Object.values(data.fields).join(" ") : "";
    throw new ApiError(detail || data?.error || "Something went wrong. Please try again.", response.status, data?.code);
  }
  return data;
}
