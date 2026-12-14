import { apiRequest } from "./apiClient.js";

// Technician attendance (manager only). See AttendanceService.java.

export const ATTENDANCE_LABELS = { present: "Present", absent: "Absent", half_day: "Half day" };
/** half = the half of the day the technician is OFF. */
export const HALF_LABELS = { first_half: "Morning off", second_half: "Afternoon off" };

/** "Absent", "Half day · Morning", … */
export function attendanceLabel(record) {
  if (!record) return "Not marked";
  const base = ATTENDANCE_LABELS[record.status] ?? record.status;
  return record.status === "half_day" && record.half ? `${base} · ${HALF_LABELS[record.half]}` : base;
}

/** { from, to, today, closedDays, technicians, records } for "YYYY-MM-DD" dates (max 62 days). */
export function getAttendanceSheet(from, to) {
  return apiRequest(`/api/attendance?from=${from}&to=${to}`);
}

/** Returns { record, jobs }. jobs are the technician's open jobs that day (absent and half day only). */
export function markAttendance(technicianProfileId, date, { status, half = null, note = "" }) {
  return apiRequest(`/api/attendance/${technicianProfileId}/${date}`, {
    method: "PUT",
    body: { status, half: status === "half_day" ? half : null, note: note?.trim() || null },
  });
}

export function clearAttendance(technicianProfileId, date) {
  return apiRequest(`/api/attendance/${technicianProfileId}/${date}`, { method: "DELETE" });
}

export function getAttendanceJobs(technicianProfileId, date) {
  return apiRequest(`/api/attendance/${technicianProfileId}/${date}/jobs`);
}

/** Returns { marked }: the number of technicians that had no mark. */
export function markAllPresent(date) {
  return apiRequest("/api/attendance/mark-all-present", { method: "POST", body: { date } });
}

/** Map "profileId|YYYY-MM-DD" → record. */
export function attendanceIndex(records = []) {
  return new Map(records.map((record) => [`${record.technicianProfileId}|${record.date}`, record]));
}

/** Totals per technician for a period: { from, to, countedTo, workingDays, technicians }. Max 400 days. */
export function getAttendanceSummary(from, to) {
  return apiRequest(`/api/attendance/summary?from=${from}&to=${to}`);
}
