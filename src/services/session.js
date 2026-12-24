  import { useSyncExternalStore } from "react";
  import { clearToken } from "./apiClient.js";

  const ROLE_KEY = "role";
  const USER_KEY = "user";
  const SESSION_EVENT = "car-session-change";
  // Why this tab was signed out (shown once on the login page). sessionStorage: this tab only.
  const SIGNED_OUT_KEY = "signedOutMessage";

  let cachedUserJson;
  let cachedUser = null;

  function normalizeRole(role) {
    const normalized = String(role ?? "")
      .trim()
      .toLowerCase()
      .replace(/^role_/, "");
    return normalized === "user" ? "customer" : normalized;
  }

  function notifySessionChange() {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(SESSION_EVENT));
    }
  }

  export function setSessionUser(user) {
    if (!user) {
      clearSession();
      return null;
    }

    const role = normalizeRole(user.role);
    const id = user.id ?? user.userId;
    const firstName = user.firstName ?? "";
    const lastName = user.lastName ?? "";
    const name = user.name || [firstName, lastName].filter(Boolean).join(" ");
    const sessionUser = {
      id,
      userId: user.userId ?? id,
      name,
      firstName,
      lastName,
      email: user.email ?? "",
      phone: user.phone ?? "",
      role,
    };

    localStorage.setItem(ROLE_KEY, role);
    localStorage.setItem(USER_KEY, JSON.stringify(sessionUser));
    sessionStorage.removeItem(SIGNED_OUT_KEY);
    cachedUserJson = undefined;
    cachedUser = null;
    notifySessionChange();
    return sessionUser;
  }

  /** @param message optional reason to show on the login page, for example "Your session has ended." */
  export function clearSession(message = "") {
    if (message) sessionStorage.setItem(SIGNED_OUT_KEY, message);
    else sessionStorage.removeItem(SIGNED_OUT_KEY);
    clearToken();
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_KEY);
    cachedUserJson = undefined;
    cachedUser = null;
    notifySessionChange();
  }

  export function getSignedOutMessage() {
    return sessionStorage.getItem(SIGNED_OUT_KEY) ?? "";
  }

  export function getRole() {
    return normalizeRole(localStorage.getItem(ROLE_KEY));
  }

  export function getSessionUser() {
    const userJson = localStorage.getItem(USER_KEY);
    if (userJson === cachedUserJson) return cachedUser;

    cachedUserJson = userJson;
    try {
      cachedUser = userJson ? JSON.parse(userJson) : null;
    } catch {
      cachedUser = null;
    }
    return cachedUser;
  }

  function subscribe(callback) {
    if (typeof window === "undefined") return () => {};
    window.addEventListener(SESSION_EVENT, callback);
    window.addEventListener("storage", callback);
    return () => {
      window.removeEventListener(SESSION_EVENT, callback);
      window.removeEventListener("storage", callback);
    };
  }

  export function useSessionUser() {
    return useSyncExternalStore(subscribe, getSessionUser, () => null);
  }
