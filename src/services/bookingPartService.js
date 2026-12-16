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

export function updateBookingPartStatus(partId, status) {
  return apiRequest(`/api/bookingParts/${partId}/status`, {
    method: "PUT",
    body: { status },
  });
}

export function decideBookingPartApproval(partId, decision) {
  return apiRequest(`/api/bookingParts/${partId}/approval`, {
    method: "PUT",
    body: { decision },
  });
}

export function updateBookingPartWorkStatus(partId, status, technicianNotes, imageBase64) {
  return apiRequest(`/api/bookingParts/${partId}/work-status`, {
    method: "PUT",
    body: { status, technicianNotes, imageBase64 },
  });
}

export function markBookingWaitingForParts(bookingId) {
  return apiRequest(`/api/bookings/${bookingId}/status`, {
    method: "PUT",
    body: { status: "waiting_for_parts" },
  });
}
