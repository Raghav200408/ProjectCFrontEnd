import { apiRequest } from "./apiClient.js";

/** Holidays between two "YYYY-MM-DD" dates (default: today to today + 365 on the server). */
export function listHolidays(from, to) {
  const query = new URLSearchParams();
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  const text = query.toString();
  return apiRequest(`/api/holidays${text ? `?${text}` : ""}`);
}

/** Returns { holiday, affectedBookings }. */
export function addHoliday({ date, name }) {
  return apiRequest("/api/holidays", { method: "POST", body: { date, name: name.trim() } });
}

export function deleteHoliday(id) {
  return apiRequest(`/api/holidays/${id}`, { method: "DELETE" });
}

export function getHolidayBookings(id) {
  return apiRequest(`/api/holidays/${id}/bookings`);
}
