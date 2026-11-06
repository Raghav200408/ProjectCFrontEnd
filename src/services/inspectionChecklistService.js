import { apiRequest } from "./apiClient.js";

export function getInspectionChecklistsForAssignment(assignment) {
  if (assignment?.serviceId != null) {
    return apiRequest(
      `/api/inspectionChecklists/by-service/${encodeURIComponent(assignment.serviceId)}/with-items`,
    );
  }

  if (assignment?.catalogueId != null) {
    return apiRequest(
      `/api/inspectionChecklists/by-service-catalog/${encodeURIComponent(assignment.catalogueId)}/with-items`,
    );
  }

  throw new Error("This booking has no service or service catalogue for an inspection checklist.");
}

export async function getTechnicianInspectionChecklists(assignment) {
  const templates = await getInspectionChecklistsForAssignment(assignment);
  const inspections = await loadAll(
    `/api/bookingInspections?bookingId=${encodeURIComponent(assignment.bookingId)}&technicianProfileId=${encodeURIComponent(assignment.technicianProfileId)}`,
  );
  const checklistIds = new Set(templates.map(({ checklist }) => checklist.id));
  const matchingInspections = inspections.filter((inspection) => checklistIds.has(inspection.checklistId));
  const resultsByInspection = Object.fromEntries(await Promise.all(
    matchingInspections.map(async (inspection) => [
      inspection.id,
      await loadAll(`/api/bookingInspectionResults?bookingInspectionId=${encodeURIComponent(inspection.id)}`),
    ]),
  ));

  return templates.map((template) => {
    const inspection = matchingInspections.find((record) => record.checklistId === template.checklist.id) ?? null;
    return {
      ...template,
      inspection,
      results: inspection ? resultsByInspection[inspection.id] ?? [] : [],
    };
  });
}

const resultForStatus = {
  Pass: "good",
  Attention: "attention_required",
  Fail: "critical",
  "N/A": "not_applicable",
};

export async function saveTechnicianInspectionProgress({
  assignment,
  checklists,
  statuses,
  notes,
}) {
  if (assignment?.bookingId == null || assignment.technicianProfileId == null) {
    throw new Error("Booking and technician IDs are required to save checklist progress.");
  }

  // Refresh the inspection IDs before writing so repeated saves update existing records.
  const savedChecklists = await getTechnicianInspectionChecklists(assignment);
  const savedByChecklist = new Map(savedChecklists.map((entry) => [entry.checklist.id, entry]));

  for (const entry of checklists) {
    const checklistId = entry.checklist.id;
    const current = savedByChecklist.get(checklistId) ?? entry;
    const inspectionBody = {
      bookingId: assignment.bookingId,
      checklistId,
      technicianProfileId: assignment.technicianProfileId,
      status: current.inspection?.status === "completed" ? "completed" : "in_progress",
      overallNotes: current.inspection?.overallNotes ?? null,
    };
    const inspection = current.inspection
      ? await apiRequest(`/api/bookingInspections/${current.inspection.id}`, {
          method: "PUT",
          body: inspectionBody,
        })
      : await apiRequest("/api/bookingInspections", {
          method: "POST",
          body: inspectionBody,
        });

    const resultByItem = new Map((current.results ?? []).map((result) => [result.checklistItemId, result]));
    const writes = entry.items.map((item) => {
      const key = `${checklistId}:${item.id}`;
      const body = {
        bookingInspectionId: inspection.id,
        checklistItemId: item.id,
        result: resultForStatus[statuses[key]] ?? "not_checked",
        technicianNotes: notes[key] ?? "",
      };
      const existing = resultByItem.get(item.id);
      return existing
        ? apiRequest(`/api/bookingInspectionResults/${existing.id}`, { method: "PUT", body })
        : apiRequest("/api/bookingInspectionResults", { method: "POST", body });
    });
    await Promise.all(writes);
  }

  return getTechnicianInspectionChecklists(assignment);
}

async function loadAll(path) {
  const records = [];
  for (let page = 0; ; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await apiRequest(`${path}${separator}page=${page}&size=100`);
    records.push(...result.content);
    if (page + 1 >= result.totalPages) return records;
  }
}
