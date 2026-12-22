import { apiRequest, setToken } from "./apiClient.js";
export const requestPasswordReset=(email)=>apiRequest("/api/auth/forgot-password",{method:"POST",body:{email}});
export const resetPassword=(token,newPassword)=>apiRequest("/api/auth/reset-password",{method:"POST",body:{token,newPassword}});
export const changePassword=(currentPassword,newPassword)=>apiRequest("/api/auth/change-password",{method:"POST",body:{currentPassword,newPassword}});

export async function login(email, password) {
  const user = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });

  setToken(user.token);
  sessionStorage.removeItem(`autocare-shown-notifications:${user.userId ?? user.id}`);
  return user;
}

export async function loginWithGoogle(credential) {
  const user = await apiRequest("/api/auth/google", { method: "POST", body: { credential } });
  setToken(user.token);
  sessionStorage.removeItem(`autocare-shown-notifications:${user.userId ?? user.id}`);
  return user;
}

// Rebuilds the logged-in user from the stored token (for example, after a page refresh).
export async function getCurrentUser() {
  const user = await apiRequest("/api/auth/me");

  // /me returns "id", but login returns "userId". Keep one shape for the app.
  return { ...user, userId: user.id };
}
