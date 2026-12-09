import { apiRequest, setToken } from "./apiClient.js";

export async function login(email, password) {
  const user = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });

  setToken(user.token);
  return user;
}

/** Ends this device's session on the server. The caller clears local data even if this fails. */
export function logout() {
  return apiRequest("/api/auth/logout", { method: "POST" });
}

// Rebuilds the logged-in user from the stored token (for example, after a page refresh).
export async function getCurrentUser() {
  const user = await apiRequest("/api/auth/me");

  // /me returns "id", but login returns "userId". Keep one shape for the app.
  return { ...user, userId: user.id };
}
