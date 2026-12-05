import { apiRequest } from "./apiClient.js";

export async function getJobHistory({ technicianUserId, from, to, status }) {
  if (technicianUserId == null) {
    throw new Error("Your technician account ID is missing. Please sign in again.");
  }

  const profile = await apiRequest(`/api/users/${encodeURIComponent(technicianUserId)}/technician-profile`);
  if (profile?.profileId == null) {
    throw new Error("No technician profile is linked to this account.");
  }

  const query = new URLSearchParams({ size: "100" });
  query.set("technicianProfileId", String(profile.profileId));
  if (from) query.set("from", from);
  if (to) query.set("to", to);
  if (status && status !== "All Status") query.set("status", status);

  const jobs = [];
  for (let pageNumber = 0; ; pageNumber += 1) {
    query.set("page", String(pageNumber));
    const page = await apiRequest(`/api/bookingAssignments/history?${query.toString()}`);
    jobs.push(...(page.content ?? []));
    if (pageNumber + 1 >= page.totalPages) break;
  }

  return jobs.map((job) => ({
    ...job,
    completedOn: job.date,
    status: job.status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
  }));
}
