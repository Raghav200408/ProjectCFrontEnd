import { apiRequest } from "./apiClient.js";
import {
  getInspectionDefinition,
  getInspectionTypes,
  inspectionTypeOf,
} from "./inspectionChecklistService.js";

export function rescheduleBooking(id, body) {
  return apiRequest(`/api/bookings/${id}/reschedule`, { method: "PUT", body });
}

export function createBooking(body) {
  return apiRequest("/api/bookings", { method: "POST", body }).then((result) =>
    Array.isArray(result) && result.length === 1 ? result[0] : result);
}

export async function addServiceToBooking(bookingId, selection) {
  const booking = await apiRequest(`/api/bookings/${bookingId}`);
  const fields = ["customerId", "vehicleId", "serviceCatalogId", "serviceId", "preferredDate", "preferredTime", "preferredContactMethod", "customerNotes", "managerNotes", "currency"];
  const body = Object.fromEntries(fields.map((field) => [field, booking[field]]));
  body.items = [...(booking.items ?? []).map((item) => ({ serviceCatalogId: item.serviceCatalogId, serviceId: item.serviceId })), selection];
  body.status = "confirmed";
  return apiRequest(`/api/bookings/${bookingId}`, { method: "PUT", body });
}

export async function loadAssignmentOptions(managerUserId) {
  const [manager, users] = await Promise.all([
    apiRequest(`/api/users/${managerUserId}/manager-profile`),
    loadBookingOptions("/api/users?role=technician&status=active"),
  ]);
  const profiles = await Promise.all(users.map((user) =>
    apiRequest(`/api/users/${user.id}/technician-profile`)));
  return { managerProfileId: manager.profileId,
    technicians: profiles.filter((profile) => profile.availabilityStatus === "available") };
}

export function assignTechnician(body) {
  return apiRequest("/api/bookingAssignments", { method: "POST", body });
}

export async function getBookingDetails(id) {
  const [booking, assignments] = await Promise.all([
    apiRequest(`/api/bookings/${id}`),
    loadBookingOptions(`/api/bookingAssignments?bookingId=${id}`),
  ]);
  const userIds = [...new Set(assignments.map((assignment) => assignment.technicianUserId))];
  const users = await Promise.allSettled(userIds.map((userId) => apiRequest(`/api/users/${userId}`)));
  const technicians = Object.fromEntries(userIds.map((userId, index) => [userId,
    users[index].status === "fulfilled" ? users[index].value : null]));
  const selectionPaths = (booking.items ?? []).map((item) => item.serviceCatalogId != null
    ? `/api/serviceCatalogs/${item.serviceCatalogId}` : `/api/services/${item.serviceId}`);
  const servicePath = booking.serviceCatalogId != null
    ? `/api/serviceCatalogs/${booking.serviceCatalogId}` : `/api/services/${booking.serviceId}`;
  const [service, vehicle, customer, ...services] = await Promise.all([
    apiRequest(servicePath).catch(() => null),
    apiRequest(`/api/vehicles/${booking.vehicleId}`).catch(() => null),
    apiRequest(`/api/users/${booking.customerId}`).catch(() => null),
    ...selectionPaths.map((path) => apiRequest(path).catch(() => null)),
  ]);
  return { booking, service, services: services.filter(Boolean), vehicle, customer, assignments: assignments.map((assignment) => ({ ...assignment,
    technician: technicians[assignment.technicianUserId] })) };
}

export function getBookingJobDetails(id, assignmentId) {
  const query = assignmentId == null
    ? ""
    : `?assignmentId=${encodeURIComponent(assignmentId)}`;
  return apiRequest(`/api/bookings/${id}/details${query}`);
}

export async function confirmBooking(id) {
  const ids = Array.isArray(id) ? id : [id];
  return Promise.all(ids.map((bookingId) => updateBookingStatus(bookingId, "confirmed")));
}

export async function cancelBooking(id, reason) {
  const ids = Array.isArray(id) ? id : [id];
  return Promise.all(ids.map((bookingId) => apiRequest(`/api/bookings/${bookingId}/status`, {
    method: "PUT", body: { status: "cancelled", reason },
  })));
}

export function markBookingReadyForPickup(id) {
  return apiRequest(`/api/bookings/${id}/status`, {
    method: "PUT", body: { status: "ready_for_pickup" },
  });
}

async function updateBookingStatus(id, status) {
  // Read the current values so the PUT does not clear notes or scheduling fields.
  const booking = await apiRequest(`/api/bookings/${id}`);
  if (status === "confirmed" && booking.status !== "requested") {
    throw new Error("Only pending bookings can be confirmed. Refresh the list and try again.");
  }
  if (status === "cancelled" && ["completed", "ready_for_pickup", "cancelled", "rejected"].includes(booking.status)) {
    throw new Error("This booking can no longer be cancelled. Refresh the list and try again.");
  }
  const fields = ["customerId", "vehicleId", "serviceCatalogId", "serviceId",
    "preferredDate", "preferredTime", "scheduledAt", "preferredContactMethod",
    "customerNotes", "managerNotes", "bookingPrice", "currency"];
  const body = Object.fromEntries(fields.map((field) => [field, booking[field]]));
  return apiRequest(`/api/bookings/${id}`, {
    method: "PUT", body: { ...body, status },
  });
}

// Dropdowns must include records beyond the first API page.
export async function loadBookingOptions(path) {
  const records = [];
  for (let page = 0; ; page++) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await apiRequest(`${path}${separator}page=${page}&size=100`);
    records.push(...result.content);
    if (page + 1 >= result.totalPages) return records;
  }
}

export async function listBookings({ status, customerId, page = 0, size = 20 } = {}) {
  const params = new URLSearchParams({ page, size });
  if (status) params.set("status", status);
  if (customerId) params.set("customerId", customerId);
  const result = await apiRequest(`/api/bookings?${params}`);
  const assignmentResults = await Promise.allSettled(result.content.map((booking) =>
    loadBookingOptions(`/api/bookingAssignments?bookingId=${booking.id}`)));
  const assignments = assignmentResults.map((entry) => entry.status === "fulfilled"
    ? entry.value.filter((assignment) => !["cancelled", "rejected"].includes(assignment.status))
    : null);

  // The booking API returns IDs. Resolve each unique related record once per page.
  const paths = [...new Set([...result.content.flatMap((booking) => [
    `/api/users/${booking.customerId}`,
    `/api/vehicles/${booking.vehicleId}`,
    booking.serviceCatalogId != null
      ? `/api/serviceCatalogs/${booking.serviceCatalogId}`
      : `/api/services/${booking.serviceId}`,
    ...(booking.items ?? []).map((item) => item.serviceCatalogId != null
      ? `/api/serviceCatalogs/${item.serviceCatalogId}`
      : `/api/services/${item.serviceId}`),
  ]), ...assignments.flatMap((items) => (items ?? []).map((assignment) =>
    `/api/users/${assignment.technicianUserId}`))])];
  const records = await Promise.allSettled(paths.map((path) => apiRequest(path)));
  const details = Object.fromEntries(paths.map((path, index) => [
    path, records[index].status === "fulfilled" ? records[index].value : null,
  ]));

  const enriched = result.content.map((booking, index) => ({
      ...booking,
      completedTechnicianProfileIds: assignments[index] === null
        ? []
        : [...new Set(assignments[index]
            .filter((assignment) => assignment.status === "completed"
              || ["completed", "ready_for_pickup", "waiting_for_parts"].includes(booking.status))
            .map((assignment) => assignment.technicianProfileId))],
      currentTechnicians: assignments[index] === null ? [] : assignments[index]
        .filter((assignment) => ["assigned", "accepted", "in_progress", "paused"].includes(assignment.status))
        .map((assignment) => {
          const technician = details[`/api/users/${assignment.technicianUserId}`];
          const name = technician && [technician.firstName, technician.lastName].filter(Boolean).join(" ");
          return {
            profileId: assignment.technicianProfileId,
            userId: assignment.technicianUserId,
            name: name || assignment.technicianEmployeeCode || `Technician #${assignment.technicianUserId}`,
          };
        }),
      technicians: assignments[index] === null ? null : [...new Map(assignments[index].map((assignment) => {
        const technician = details[`/api/users/${assignment.technicianUserId}`];
        const name = technician && [technician.firstName, technician.lastName].filter(Boolean).join(" ");
        return [assignment.technicianUserId, name || assignment.technicianEmployeeCode || `Technician #${assignment.technicianUserId}`];
      })).values()],
      customer: details[`/api/users/${booking.customerId}`],
      vehicle: details[`/api/vehicles/${booking.vehicleId}`],
      service: details[booking.serviceCatalogId != null
        ? `/api/serviceCatalogs/${booking.serviceCatalogId}`
        : `/api/services/${booking.serviceId}`],
      services: (booking.items ?? []).map((item) => details[item.serviceCatalogId != null
        ? `/api/serviceCatalogs/${item.serviceCatalogId}`
        : `/api/services/${item.serviceId}`]).filter(Boolean),
    }));
  const content = enriched.map((booking) => ({
    ...booking,
    bookingIds: [booking.id],
    groupItems: [booking],
    services: booking.services?.length
      ? booking.services : [booking.service].filter(Boolean),
  }));
  return {
    ...result,
    content,
    totalElements: result.totalElements,
  };
}

export async function searchBookings({ query, status, customerId, page = 0, size = 20 }) {
  const term = (query ?? "").trim().toLowerCase();
    const dashboardFilters = new Set(["today", "active", "overdue", "upcoming"]);
    const statuses = status === "in_progress" ? ["in_progress", "paused"]
      : status === "waiting_for_parts" ? ["waiting_for_parts", "all_parts_arrived"]
        : dashboardFilters.has(status) ? [""] : [status];
    if (!term && statuses.length === 1 && !dashboardFilters.has(status)) return listBookings({ status, customerId, page, size });
  const rows = [];
  for (const groupedStatus of statuses) {
    for (let index = 0; ; index++) {
      const batch = await listBookings({ status: groupedStatus, customerId, page: index, size: 100 });
      rows.push(...batch.content);
      if (index + 1 >= batch.totalPages) break;
    }
  }
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const activeStatuses = new Set(["assigned", "in_progress", "paused", "waiting_for_parts", "all_parts_arrived"]);
    const matches = rows.filter((booking) => {
      if (status === "today" && (booking.preferredDate !== todayKey || ["cancelled", "rejected"].includes(booking.status))) return false;
      if (status === "active" && !activeStatuses.has(booking.status)) return false;
      if (status === "overdue" && (!activeStatuses.has(booking.status) || booking.preferredDate >= todayKey)) return false;
      if (status === "upcoming" && (!["confirmed", ...activeStatuses].includes(booking.status) || booking.preferredDate < todayKey)) return false;
      return [
      booking.id, booking.bookingReference,
    booking.customer?.firstName, booking.customer?.lastName, booking.customer?.phone,
    booking.vehicle?.make, booking.vehicle?.model, booking.vehicle?.registrationNumber,
    booking.service?.name, ...(booking.services ?? []).map((service) => service.name),
      ].some((value) => String(value ?? "").toLowerCase().includes(term));
    });
  return { content: matches.slice(page * size, (page + 1) * size), totalElements: matches.length,
    totalPages: Math.max(1, Math.ceil(matches.length / size)) };
}

export function updateBookingInspectionResult(id, result) {
  return apiRequest(`/api/bookingInspections/${id}/result`, { method: "PATCH", body: { result } });
}

export async function getBookingInspectionResults(bookingId, technicianProfileIds = []) {
  const completedTechnicians = new Set(technicianProfileIds.map(String));
  const [inspections, inspectionTypes] = await Promise.all([
    loadBookingOptions(`/api/bookingInspections?bookingId=${encodeURIComponent(bookingId)}`),
    getInspectionTypes(),
  ]);
  const relevantInspections = inspections.filter((inspection) =>
    completedTechnicians.size === 0
      || completedTechnicians.has(String(inspection.technicianProfileId)));
  const definitions = await Promise.all(
    inspectionTypes.map((inspection) => getInspectionDefinition(inspection.id)),
  );
  const itemDetails = new Map();
  definitions.forEach((definition, index) => {
    const inspectionType = inspectionTypeOf(inspectionTypes[index]);
    const inspectionName = inspectionTypes[index]?.name || (inspectionType === "service" ? "Service checklist" : "Inspection checklist");
    Object.entries(definition).forEach(([checklistName, items]) => {
      Object.entries(items ?? {}).forEach(([checkName, item]) => {
        itemDetails.set(item.checklistItemId, {
          inspectionType,
          inspectionName,
          area: checklistName,
          checkName,
          checklistName,
        });
      });
    });
  });
  const completionReviews = relevantInspections.filter((inspection) => inspection.checklistItemId == null
    && inspection.technicianNotes?.startsWith("Checklist completion review: inspection:"))
    .map((inspection) => {
      const inspectionId = Number(inspection.technicianNotes.split(":").at(-1));
      return {
        id: inspection.id,
        inspectionType: "completion",
        checkName: inspectionTypes.find((type) => type.id === inspectionId)?.name ?? "Checklist",
        checklistName: "Job Completion",
        result: inspection.result,
        technicianProfileId: inspection.technicianProfileId,
        technicianEmployeeCode: inspection.technicianEmployeeCode,
      };
    });
  const legacyInspections = relevantInspections.filter((inspection) => inspection.checklistItemId == null
    && !inspection.technicianNotes?.startsWith("Checklist completion review: inspection:"));
  const legacyResults = await Promise.all(legacyInspections.map(async (inspection) => {
    const results = await loadBookingOptions(
      `/api/bookingInspectionResults?bookingInspectionId=${encodeURIComponent(inspection.id)}`,
    );
    return results.map((result) => ({
      ...result,
      editable: false,
      inspectionType: "inspection",
      inspectionName: inspectionTypes.find((type) => type.id === inspection.inspectionId)?.name || "Inspection checklist",
      checklistName: inspection.checklistName,
      technicianProfileId: inspection.technicianProfileId,
      technicianEmployeeCode: inspection.technicianEmployeeCode,
      imageBase64: inspection.imageBase64,
      measurements: inspection.measurements ?? [],
    }));
  }));
  const itemResults = relevantInspections
    .filter((inspection) => inspection.checklistItemId != null)
    .map((inspection) => ({
      ...itemDetails.get(inspection.checklistItemId),
      id: inspection.id,
      checklistName: inspection.checklistName,
      checklistItemId: inspection.checklistItemId,
      result: inspection.result,
      technicianNotes: inspection.technicianNotes,
      imageBase64: inspection.imageBase64,
      measurements: inspection.measurements ?? [],
      technicianProfileId: inspection.technicianProfileId,
      technicianEmployeeCode: inspection.technicianEmployeeCode,
      measurementValue: inspection.measurementValue,
      measurementUnit: inspection.measurementUnit,
    }));

  // "not_checked" rows are kept: the technician can attach a photo, notes or a video before
  // choosing a result. The results modal shows such a row only when it has one of these.
  return [...legacyResults.flat(), ...itemResults, ...completionReviews]
    .filter((row) => [
      "not_checked",
      "good",
      "attention_required",
      "critical",
      "suggest_upgrade",
      "urgent_upgrade",
      "client_concern",
      "not_applicable",
      "done",
      "replaced",
    ].includes(row.result))
    .sort((left, right) => (left.checklistName ?? "").localeCompare(right.checklistName ?? "")
      || (left.checkName ?? "").localeCompare(right.checkName ?? ""));
}
