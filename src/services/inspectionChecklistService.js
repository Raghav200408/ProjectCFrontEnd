import { apiRequest } from "./apiClient.js";

const STATUS_TO_RESULT = {
  Pass: "good",
  Fail: "critical",
  "Suggest Upgrade": "suggest_upgrade",
  "Urgent Upgrade": "urgent_upgrade",
  "Client Concern": "client_concern",
  "Not applicable": "not_applicable",
};

export async function getInspectionTypes() {
  const inspections = await apiRequest("/api/inspections");
  if (!Array.isArray(inspections)) {
    throw new Error("The inspections API returned an unexpected response.");
  }
  return inspections;
}

export async function getInspectionDefinition(inspectionId) {
  const definition = await apiRequest(`/api/inspections/${inspectionId}`);
  if (!definition || typeof definition !== "object" || Array.isArray(definition)) {
    throw new Error("The inspection checklist API returned an unexpected response.");
  }
  return definition;
}

export function technicianInspectionDraftKey(assignment) {
  return [
    "technician-inspection-draft",
    assignment?.bookingId ?? "booking",
    assignment?.assignmentId ?? "assignment",
    assignment?.technicianProfileId ?? "technician",
  ].join(":");
}

export function readTechnicianInspectionDraft(assignment) {
  try {
    const saved = sessionStorage.getItem(technicianInspectionDraftKey(assignment));
    if (!saved) return { selectedInspectionId: null, selectedChecklistName: null, entries: {} };
    const draft = JSON.parse(saved);
    return {
      selectedInspectionId: draft.selectedInspectionId ?? null,
      selectedChecklistName: draft.selectedChecklistName ?? null,
      entries: draft.entries && typeof draft.entries === "object" ? draft.entries : {},
    };
  } catch {
    return { selectedInspectionId: null, selectedChecklistName: null, entries: {} };
  }
}

export function clearTechnicianInspectionDraft(assignment) {
  try {
    sessionStorage.removeItem(technicianInspectionDraftKey(assignment));
  } catch {
    // The backend save remains authoritative if browser storage is unavailable.
  }
}

export function getTechnicianCompletionReviewItems(assignment) {
  const draft = readTechnicianInspectionDraft(assignment);
  return Object.values(draft.entries)
    .filter((entry) => entry?.touched
      && ["Fail", "Suggest Upgrade", "Urgent Upgrade"].includes(entry.status))
    .map((entry) => ({
      key: `${entry.checklistId}:${entry.checklistItemId}`,
      area: entry.checklistName || "Inspection",
      name: entry.itemName || "Checklist item",
      status: entry.status,
      notes: Array.isArray(entry.selectedOptions) && entry.selectedOptions.length
        ? `Selected: ${entry.selectedOptions.map((option) => typeof option === "string" ? option : option.reason).join(", ")}`
        : "",
    }));
}

export async function saveTechnicianInspectionProgress(
  assignment,
  { inspectionStatus = "in_progress" } = {},
) {
  if (assignment?.bookingId == null || assignment?.technicianProfileId == null) {
    throw new Error("Booking and technician IDs are required to save checklist results.");
  }

  const draft = readTechnicianInspectionDraft(assignment);
  const entries = Object.values(draft.entries).filter((entry) => entry?.touched);
  if (entries.length === 0) return [];

  const existingRows = await loadAll(
    `/api/bookingInspections?bookingId=${encodeURIComponent(assignment.bookingId)}&technicianProfileId=${encodeURIComponent(assignment.technicianProfileId)}`,
  );
  const existingByItem = new Map(
    existingRows
      .filter((row) => row.checklistItemId != null)
      .map((row) => [`${row.checklistId}:${row.checklistItemId}`, row]),
  );

  for (const entry of entries) {
    if (entry.checklistId == null || entry.checklistItemId == null) {
      throw new Error(`Checklist item identifiers are missing for ${entry.itemName || "an item"}.`);
    }
    const key = `${entry.checklistId}:${entry.checklistItemId}`;
    const existing = existingByItem.get(key);
    const measurements = (Array.isArray(entry.measurements) ? entry.measurements : [])
      .filter((measurement) => measurement.value !== "" && measurement.value != null)
      .map((measurement) => {
        if (measurement.checklistItemReasonId == null) {
          throw new Error(`Measurement reason is missing for ${measurement.reason || entry.itemName}.`);
        }
        if (!measurement.unit?.trim()) {
          throw new Error(`Enter a unit for ${measurement.reason || entry.itemName}.`);
        }
        const value = Number(measurement.value);
        if (!Number.isFinite(value)) {
          throw new Error(`Enter a valid number for ${measurement.reason || entry.itemName}.`);
        }
        return {
          checklistItemReasonId: measurement.checklistItemReasonId,
          measurementValue: value,
          measurementUnit: measurement.unit.trim(),
        };
      });
    const selectedOptions = Array.isArray(entry.selectedOptions)
      ? entry.selectedOptions
      : [];
    const technicianNotes = [
      selectedOptions.length
        ? `Selected: ${selectedOptions.map((option) => typeof option === "string" ? option : option.reason).join(", ")}`
        : "",
    ].filter(Boolean).join("\n");

    const body = {
      bookingId: assignment.bookingId,
      checklistId: entry.checklistId,
      checklistItemId: entry.checklistItemId,
      technicianProfileId: assignment.technicianProfileId,
      status: inspectionStatus,
      result: STATUS_TO_RESULT[entry.status] ?? "not_checked",
      technicianNotes,
      imageBase64: entry.photo || "",
      measurements,
    };

    if (existing) {
      await apiRequest(`/api/bookingInspections/${existing.id}`, {
        method: "PUT",
        body,
      });
    } else {
      const created = await apiRequest("/api/bookingInspections", {
        method: "POST",
        body,
      });
      existingByItem.set(key, created);
    }
  }

  return getTechnicianCompletionReviewItems(assignment);
}

async function loadAll(path) {
  const records = [];
  for (let page = 0; ; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await apiRequest(`${path}${separator}page=${page}&size=100`);
    records.push(...(result.content ?? []));
    if (page + 1 >= (result.totalPages ?? 1)) return records;
  }
}
