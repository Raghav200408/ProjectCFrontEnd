const bookingLabels = {
  requested: "Awaiting confirmation",
  confirmed: "Confirmed",
  assigned: "Technician assigned",
  in_progress: "Service in progress",
  paused: "Service paused",
  waiting_for_parts: "Awaiting parts",
  all_parts_arrived: "Parts received",
  completed: "Service completed",
  ready_for_pickup: "Ready for pickup",
  cancelled: "Cancelled",
  rejected: "Declined",
  rescheduled: "Rescheduled",
};

export function bookingStatusLabel(status) {
  if (!status) return "Status unavailable";
  return bookingLabels[status] ?? String(status).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function customerBookingStatusLabel(status) {
  return status === "completed" ? "Final review in progress" : bookingStatusLabel(status);
}

export const bookingStatusTabs = [
  ...[
    "requested", "confirmed", "in_progress",
    "waiting_for_parts", "completed", "ready_for_pickup",
    "cancelled",
  ].map((status) => ({ label: bookingStatusLabel(status), status })),
  { label: "Rescheduled appointments", status: "rescheduled" },
];
