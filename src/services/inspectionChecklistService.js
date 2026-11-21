import { apiRequest } from "./apiClient.js";

export async function getInspectionChecklistsForAssignment(assignment) {
  const allChecklists = await apiRequest("/api/inspectionChecklists/checklist");
  if (!Array.isArray(allChecklists)) {
    throw new Error("The inspection checklist API returned an unexpected response.");
  }

  const activeChecklists = allChecklists.filter(({ checklist }) =>
    checklist?.status?.toLowerCase() === "active");
  const serviceId = assignment?.serviceId;
  const catalogueId = assignment?.catalogueId
    ?? assignment?.serviceCatalogId
    ?? assignment?.serviceCatalogueId;
  const serviceName = assignment?.service ?? assignment?.jobServiceType;
  const catalogueName = assignment?.catalogue ?? assignment?.serviceCatalogName;
  const sameId = (left, right) => left != null && right != null && String(left) === String(right);
  const sameName = (left, right) => left && right
    && left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();

  // A booking uses a service from its catalogue, so include every active
  // checklist in that catalogue instead of stopping at one service-specific
  // checklist. This keeps the other inspection tests for the same booking visible.
  const byCatalogue = activeChecklists.filter(({ checklist }) =>
    sameId(checklist.serviceCatalogId, catalogueId));
  if (byCatalogue.length) return byCatalogue;

  // Fall back to the direct service association when assignment details do not
  // include the service's catalogue ID.
  if (serviceId != null) {
    const byService = activeChecklists.filter(({ checklist }) => sameId(checklist.serviceId, serviceId));
    if (byService.length) return byService;
  }

  const byName = activeChecklists.filter(({ checklist }) =>
    sameName(checklist.serviceName, serviceName)
      || sameName(checklist.serviceCatalogName, catalogueName));
  if (byName.length) return byName;

  if (serviceId == null && catalogueId == null && activeChecklists.length === 1) {
    return activeChecklists;
  }
  return [];
}

export async function getTechnicianInspectionChecklists(assignment) {
  const templates = await getInspectionChecklistsForAssignment(assignment);
  const inspections = await loadAll(
    `/api/bookingInspections?bookingId=${encodeURIComponent(assignment.bookingId)}&technicianProfileId=${encodeURIComponent(assignment.technicianProfileId)}`,
  );
  const checklistIds = new Set(templates.map(({ checklist }) => checklist.id));
  const matchingInspections = inspections.filter((inspection) => checklistIds.has(inspection.checklistId));
  const legacyInspections = matchingInspections.filter((inspection) => inspection.checklistItemId == null);
  const legacyResultsByInspection = Object.fromEntries(await Promise.all(
    legacyInspections.map(async (inspection) => [
      inspection.id,
      await loadAll(`/api/bookingInspectionResults?bookingInspectionId=${encodeURIComponent(inspection.id)}`),
    ]),
  ));

  return templates.map((template) => {
    const checklistInspections = matchingInspections.filter(
      (record) => record.checklistId === template.checklist.id,
    );
    const itemInspections = checklistInspections.filter((record) => record.checklistItemId != null);
    const legacyInspection = checklistInspections.find((record) => record.checklistItemId == null) ?? null;
    const itemResults = itemInspections.map((inspection) => ({
      id: inspection.id,
      bookingInspectionId: inspection.id,
      checklistItemId: inspection.checklistItemId,
      result: inspection.result,
      technicianNotes: inspection.technicianNotes,
      imageBase64: inspection.imageBase64,
      inspectionStatus: inspection.status,
    }));
    const legacyResults = legacyInspection
      ? (legacyResultsByInspection[legacyInspection.id] ?? []).map((result) => ({
          ...result,
          bookingInspectionId: null,
          inspectionStatus: legacyInspection.status,
        }))
      : [];
    return {
      ...template,
      inspection: itemInspections[0] ?? legacyInspection,
      results: [...legacyResults, ...itemResults],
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
