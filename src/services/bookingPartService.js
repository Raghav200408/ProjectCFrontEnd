import { apiRequest } from "./apiClient.js";

export async function getBookingPartOptions() {
  const options = await apiRequest("/api/bookingParts/options");
  if (!Array.isArray(options)) {
    throw new Error("The inspection items API returned an unexpected response.");
  }
  return options.map((option) => ({
    id: option.checklistItemId,
    name: option.name,
    checklistName: option.checklistName,
  }));
}

export async function getBookingParts(bookingId) {
  const parts = await apiRequest(`/api/bookingParts?bookingId=${encodeURIComponent(bookingId)}`);
  if (!Array.isArray(parts)) {
    throw new Error("The booking parts API returned an unexpected response.");
  }
  return parts;
}

export function addBookingParts(bookingId, parts) {
  return apiRequest("/api/bookingParts", {
    method: "POST",
    body: { bookingId, parts },
  });
}

export function markBookingWaitingForParts(bookingId) {
  return apiRequest(`/api/bookings/${bookingId}/status`, {
    method: "PUT",
    body: { status: "waiting_for_parts" },
  });
}
