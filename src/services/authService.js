import { apiRequest, setToken } from "./apiClient.js";

export async function login(email, password) {
  const user = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });

  setToken(user.token);
  return user;
}

export async function loginWithGoogle(credential) {
  const user = await apiRequest("/api/auth/google", { method: "POST", body: { credential } });
  setToken(user.token);
  return user;
}

// Rebuilds the logged-in user from the stored token (for example, after a page refresh).
export async function getCurrentUser() {
  const user = await apiRequest("/api/auth/me");

  // /me returns "id", but login returns "userId". Keep one shape for the app.
  return { ...user, userId: user.id };
}
