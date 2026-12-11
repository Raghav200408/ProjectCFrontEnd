import { apiRequest } from "./apiClient.js";

export function technicianCsv(technicians) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^\s*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return (
    "\uFEFF" +
    [
      [
        "Name",
        "Employee Code",
        "Phone",
        "Email",
        "Skills",
        "Experience (Years)",
        "Active Jobs",
        "Availability",
        "Account Status",
        "Joining Date",
      ],
      ...technicians.map((technician) => [
        [technician.firstName, technician.lastName].filter(Boolean).join(" "),
        technician.employeeCode,
        technician.phone,
        technician.email,
        technician.specialization,
        technician.experienceYears,
        technician.activeJobs,
        technician.availabilityStatus?.replaceAll("_", " "),
        technician.status,
        technician.joiningDate,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}

export async function getTechnicianDetails(id) {
  const technician = await apiRequest(`/api/users/${id}/technician-profile`);
  const assignments = await loadAll(
    `/api/bookingAssignments?technicianProfileId=${technician.profileId}`,
  );
  return { technician, assignments };
}

export async function getTechnicianDashboardAssignments(userId) {
  if (userId == null) {
    throw new Error("Your account ID is missing. Please sign in again.");
  }

  const profile = await apiRequest(`/api/users/${userId}/technician-profile`);
  if (profile.profileId == null) {
    throw new Error("No technician profile is linked to this account.");
  }
  const assignments = await apiRequest(
    `/api/bookingAssignments/technician/${profile.profileId}`,
  );
  return assignments.map((assignment) => ({
    ...assignment,
    service: assignment.service ?? assignment.catalogue,
    serviceSelectionType:
      assignment.serviceId != null ? "service" : "catalogue",
  }));
}

export function updateTechnicianAssignmentStatus(assignment, status, pauseReason) {
  if (
    assignment?.assignmentId == null ||
    assignment.bookingId == null ||
    assignment.technicianProfileId == null ||
    assignment.assignedByManagerId == null
  ) {
    throw new Error(
      "This job is missing assignment information. Refresh your jobs and try again.",
    );
  }

  return apiRequest(`/api/bookingAssignments/${assignment.assignmentId}`, {
    method: "PUT",
    body: {
      bookingId: assignment.bookingId,
      technicianProfileId: assignment.technicianProfileId,
      assignedByManagerId: assignment.assignedByManagerId,
      status,
      ...(status === "paused" ? { pauseReason } : {}),
      notes: assignment.notes ?? null,
    },
  });
}

export function updateTechnicianBookingStatus(assignment, status, pauseReason) {
  return updateTechnicianAssignmentStatus(assignment, status, pauseReason);
}
export function saveTechnician(id, fields) {
  const body = {
    firstName: fields.firstName.trim(),
    lastName: fields.lastName.trim(),
    email: fields.email.trim(),
    phone: fields.phone.trim(),
    employeeCode: fields.employeeCode.trim(),
    joiningDate: fields.joiningDate || null,
    specialization: fields.specialization.trim(),
    experienceYears:
      fields.experienceYears === "" ? null : Number(fields.experienceYears),
  };
  if (id != null) body.availabilityStatus = fields.availabilityStatus;
  else body.password = fields.password;
  return apiRequest(
    id != null
      ? `/api/users/${id}/technician-profile`
      : "/api/users/register/technician",
    {
      method: id != null ? "PUT" : "POST",
      body,
    },
  );
}

async function loadAll(path) {
  const records = [];
  for (let page = 0; ; page++) {
    const result = await apiRequest(
      `${path}${path.includes("?") ? "&" : "?"}page=${page}&size=100`,
    );
    records.push(...result.content);
    if (page + 1 >= result.totalPages) return records;
  }
}

export async function listTechnicians() {
  const [users, assignments, bookings] = await Promise.all([
    loadAll("/api/users?role=technician"),
    loadAll("/api/bookingAssignments"),
    loadAll("/api/bookings"),
  ]);
  const profiles = await Promise.all(
    users.map((user) => apiRequest(`/api/users/${user.id}/technician-profile`)),
  );
  const openBookings = new Set(
    bookings
      .filter(
        (booking) =>
          !["completed", "cancelled", "rejected"].includes(booking.status),
      )
      .map((booking) => booking.id),
  );
  const activeJobs = new Map();
  for (const assignment of assignments) {
    if (
      !["assigned", "accepted", "in_progress"].includes(assignment.status) ||
      !openBookings.has(assignment.bookingId)
    )
      continue;
    const jobs = activeJobs.get(assignment.technicianUserId) ?? new Set();
    jobs.add(assignment.bookingId);
    activeJobs.set(assignment.technicianUserId, jobs);
  }
  return profiles.map((profile) => ({
    ...profile,
    activeJobs: activeJobs.get(profile.id)?.size ?? 0,
  }));
}
