import { apiRequest } from "./apiClient.js";

export async function getInspectionChecklistsForAssignment(assignment) {
  const allChecklists = await apiRequest("/api/inspectionChecklists/checklist");
  if (!Array.isArray(allChecklists)) {
    throw new Error("The inspection checklist API returned an unexpected response.");
  }

  const activeChecklists = allChecklists.filter(({ checklist }) =>
    checklist?.status?.toLowerCase() === "active");
  // The current schema has no service/catalogue foreign key on checklists,
  // so return the active checklists without pretending they can be service-filtered.
  return activeChecklists;
}

export async function getTechnicianInspectionChecklists(assignment) {
  const templates = await getInspectionChecklistsForAssignment(assignment);
  const inspections = await loadAll(
    `/api/bookingInspections?bookingId=${encodeURIComponent(assignment.bookingId)}&technicianProfileId=${encodeURIComponent(assignment.technicianProfileId)}`,
  );
  const checklistIds = new Set(templates.map(({ checklist }) => checklist.id));
  const matchingInspections = inspections.filter((inspection) => checklistIds.has(inspection.checklistId));

  return templates.map((template) => {
    const checklistInspections = matchingInspections.filter(
      (record) => record.checklistId === template.checklist.id,
    );
    const itemInspections = checklistInspections.filter((record) => record.checklistItemId != null);
    const itemResults = itemInspections.map((inspection) => ({
      id: inspection.id,
      bookingInspectionId: inspection.bookingInspectionId ?? inspection.id,
      checklistItemId: inspection.checklistItemId,
      result: inspection.result,
      technicianNotes: inspection.technicianNotes,
      imageBase64: inspection.imageBase64,
      measurementValue: inspection.measurementValue,
      measurementUnit: inspection.measurementUnit,
      inspectionStatus: inspection.status,
    }));
    return {
      ...template,
      inspection: itemInspections[0] ?? checklistInspections[0] ?? null,
      results: itemResults,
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
  images,
}) {
  if (assignment?.bookingId == null || assignment.technicianProfileId == null) {
    throw new Error("Booking and technician IDs are required to save checklist progress.");
  }

  // Refresh existing item rows so repeated saves update the same BookingInspection.
  const savedChecklists = await getTechnicianInspectionChecklists(assignment);
  const savedByChecklist = new Map(savedChecklists.map((entry) => [entry.checklist.id, entry]));

  for (const entry of checklists) {
    const checklistId = entry.checklist.id;
    const current = savedByChecklist.get(checklistId) ?? entry;
    const inspectionByItem = new Map(
      (current.results ?? [])
        .filter((result) => result.bookingInspectionId != null)
        .map((result) => [result.checklistItemId, result]),
    );
    const writes = entry.items.map((item) => {
      const key = `${checklistId}:${item.id}`;
      const existing = inspectionByItem.get(item.id);
      const body = {
        bookingId: assignment.bookingId,
        checklistId,
        checklistItemId: item.id,
        technicianProfileId: assignment.technicianProfileId,
        status: existing?.inspectionStatus === "completed" ? "completed" : "in_progress",
        result: resultForStatus[statuses[key]] ?? "not_checked",
        technicianNotes: notes[key] ?? "",
        imageBase64: images[key] ?? null,
      };
      return existing
        ? apiRequest(`/api/bookingInspections/${existing.bookingInspectionId}`, { method: "PUT", body })
        : apiRequest("/api/bookingInspections", { method: "POST", body });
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
