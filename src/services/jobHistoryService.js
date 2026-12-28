import { apiRequest } from "./apiClient.js";

export async function getJobHistory({ technicianUserId, from, to, status, page = 0, size = 20 }) {
  if (technicianUserId == null) {
    throw new Error("Your technician account ID is missing. Please sign in again.");
  }

  const profile = await apiRequest(`/api/users/${encodeURIComponent(technicianUserId)}/technician-profile`);
  if (profile?.profileId == null) {
    throw new Error("No technician profile is linked to this account.");
  }

  const query = new URLSearchParams({ page: String(page), size: String(size) });
  query.set("technicianProfileId", String(profile.profileId));
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  if (status && status !== "All Status") query.set("status", status);

  const result = await apiRequest(`/api/bookingAssignments/history?${query.toString()}`);
  return { ...result, content: (result.content ?? []).map((job) => ({
    ...job,
    completedOn: job.date,
    status: job.status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
  })) };
}
