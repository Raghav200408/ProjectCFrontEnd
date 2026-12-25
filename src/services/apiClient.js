const TOKEN_KEY = "authTokenCar";
// Set per environment in .env.production and .env.staging. Empty in development: Vite proxies /api.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

// Called when the server refuses the token (401 on a request that sent one), for example when it expired.
// App.jsx registers it: it clears the local session and opens the login page with a message.
let sessionLostHandler = null;
export function onSessionLost(handler) {
  sessionLostHandler = handler;
  return () => { if (sessionLostHandler === handler) sessionLostHandler = null; };
}
// A 401 from login is a wrong password, not a lost session.
const NO_SESSION_PATHS = ["/api/auth/login"];

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);

export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export async function apiRequest(path, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  const token = getToken();

  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    // Status 0 means the request never reached the server.
    throw new ApiError(0, "Cannot reach the server. Please try again.");
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    // The backend sends { message, errors: { field: text } }.
    const error = new ApiError(
      response.status,
      typeof data === "string" ? data : data?.message ?? "Request failed.",
      typeof data === "string" ? {} : data?.errors ?? {},
    );
    // Only when the token we sent is still the current one: an old request that finishes after
    // a new login in this tab must not sign the new login out.
    if (response.status === 401 && token && token === getToken() && !NO_SESSION_PATHS.includes(path)) {
      sessionLostHandler?.(error);
    }
    throw error;
  }

  return data;
}
