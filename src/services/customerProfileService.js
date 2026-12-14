import { useMemo, useSyncExternalStore } from "react";

const changeEvent = "customer-profile-preferences-changed";
const defaults = {
  bookingAlerts: true,
  pickupAlerts: true,
  preferredPaymentMethod: "UPI",
  savedAddresses: [],
  supportDrafts: [],
  profilePhoto: "",
};

const settingsKey = (customerId) => `autocare:customer-profile:${customerId}`;

function read(customerId) {
  if (customerId == null) return "";
  try {
    return localStorage.getItem(settingsKey(customerId)) ?? "";
  } catch {
    return "";
  }
}

function parse(raw) {
  try {
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

function subscribe(notify) {
  window.addEventListener("storage", notify);
  window.addEventListener(changeEvent, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(changeEvent, notify);
  };
}

export function useCustomerProfilePreferences(customerId) {
  const raw = useSyncExternalStore(subscribe, () => read(customerId), () => "");
  return useMemo(() => parse(raw), [raw]);
}

export function saveCustomerProfilePreferences(customerId, changes) {
  if (customerId == null) throw new Error("Sign in to save your profile preferences.");
  const settings = { ...parse(read(customerId)), ...changes };
  try {
    localStorage.setItem(settingsKey(customerId), JSON.stringify(settings));
  } catch {
    throw new Error("This browser could not save your preferences. Check its storage settings and try again.");
  }
  window.dispatchEvent(new Event(changeEvent));
}
