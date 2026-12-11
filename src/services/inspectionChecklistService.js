import { apiRequest } from "./apiClient.js";

const STATUS_TO_RESULT = {
  Pass: "good",
  Fail: "critical",
  "Suggest Upgrade": "suggest_upgrade",
  "Urgent Upgrade": "urgent_upgrade",
  "Client Concern": "client_concern",
  "Not applicable": "not_applicable",
  // Service checklist statuses.
  Done: "done",
  Replaced: "replaced",
  "Not Applicable": "not_applicable",
};

// Saved result -> status label shown in each tab. Used to show saved answers again.
const RESULT_TO_STATUS = {
  inspection: {
    good: "Pass",
    critical: "Fail",
    attention_required: "Fail",
    suggest_upgrade: "Suggest Upgrade",
    urgent_upgrade: "Urgent Upgrade",
    client_concern: "Client Concern",
    not_applicable: "Not applicable",
  },
  service: {
    done: "Done",
    replaced: "Replaced",
    suggest_upgrade: "Suggest Upgrade",
    not_applicable: "Not Applicable",
  },
};

// Checklist kinds that a technician fills in from a job tab. Each kind keeps its own draft.
export const CHECKLIST_DRAFT_TYPES = ["inspection", "service"];

// Values a technician can record for each Job Completion item.
export const COMPLETION_RESULTS = [
  { value: "done", label: "Done" },
  { value: "not_applicable", label: "Not Applicable" },
];

export async function getInspectionTypes() {
  const inspections = await apiRequest("/api/inspections");
  if (!Array.isArray(inspections)) {
    throw new Error("The inspections API returned an unexpected response.");
  }
  return inspections;
}

// Rows from before inspections.type existed have no type: treat them as inspections.
export function inspectionTypeOf(inspection) {
  return inspection?.type ?? "inspection";
}

export async function getInspectionDefinition(inspectionId) {
  const definition = await apiRequest(`/api/inspections/${inspectionId}`);
  if (!definition || typeof definition !== "object" || Array.isArray(definition)) {
    throw new Error("The inspection checklist API returned an unexpected response.");
  }
  return definition;
}

export function technicianInspectionDraftKey(assignment, type = "inspection") {
  const parts = [
    "technician-inspection-draft",
    assignment?.bookingId ?? "booking",
    assignment?.assignmentId ?? "assignment",
    assignment?.technicianProfileId ?? "technician",
  ];
  // The inspection draft keeps its original key, so drafts saved before this change still load.
  if (type !== "inspection") parts.push(type);
  return parts.join(":");
}

export function readTechnicianInspectionDraft(assignment, type = "inspection") {
  try {
    const saved = sessionStorage.getItem(technicianInspectionDraftKey(assignment, type));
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
  for (const type of CHECKLIST_DRAFT_TYPES) {
    try {
      sessionStorage.removeItem(technicianInspectionDraftKey(assignment, type));
    } catch {
      // The backend save remains authoritative if browser storage is unavailable.
    }
  }
}

// The selected options and the typed notes of one entry, as one text for technicianNotes.
function entryNotes(entry) {
  const selectedOptions = Array.isArray(entry.selectedOptions) ? entry.selectedOptions : [];
  return [
    selectedOptions.length
      ? `Selected: ${selectedOptions.map((option) => typeof option === "string" ? option : option.reason).join(", ")}`
      : "",
    typeof entry.notes === "string" ? entry.notes.trim() : "",
  ].filter(Boolean).join("\n");
}

function touchedDraftEntries(assignment) {
  return CHECKLIST_DRAFT_TYPES.flatMap((type) =>
    Object.values(readTechnicianInspectionDraft(assignment, type).entries)
      .filter((entry) => entry?.touched));
}

export async function getTechnicianCompletionReviewItems(assignment) {
  const inspections = (await getInspectionTypes())
    .filter((inspection) => CHECKLIST_DRAFT_TYPES.includes(inspectionTypeOf(inspection)));
  const definitions = await Promise.all(inspections.map((inspection) => getInspectionDefinition(inspection.id)));
  return inspections.map((inspection, index) => ({
    key: `inspection:${inspection.id}`,
    name: inspection.name,
    checklistId: Object.values(definitions[index]).flatMap((items) => Object.values(items ?? {}))[0]?.checklistId,
  }));
}

const completionReviewMarker = (key) => `Checklist completion review: ${key}`;

export async function loadSavedChecklistCompletionAnswers(assignment, items) {
  requireAssignmentIds(assignment);
  const rows = await loadSavedRows(assignment);
  return Object.fromEntries(items.flatMap((item) => {
    const row = rows.find((saved) => saved.checklistItemId == null
      && saved.technicianNotes === completionReviewMarker(item.key));
    return row && ["done", "not_applicable"].includes(row.result)
      ? [[item.key, row.result]] : [];
  }));
}

export async function saveChecklistCompletionAnswers(assignment, items, answers) {
  requireAssignmentIds(assignment);
  const rows = await loadSavedRows(assignment);
  for (const item of items) {
    if (!item.checklistId) throw new Error(`${item.name} has no checklist to save its completion result.`);
    const result = answers[item.key];
    if (!COMPLETION_RESULTS.some((option) => option.value === result))
      throw new Error(`Select Done or Not Applicable for ${item.name}.`);
    const marker = completionReviewMarker(item.key);
    const existing = rows.find((saved) => saved.checklistItemId == null
      && saved.technicianNotes === marker);
    const body = {
      bookingId: assignment.bookingId,
      checklistId: item.checklistId,
      checklistItemId: null,
      technicianProfileId: assignment.technicianProfileId,
      status: "completed",
      result,
      technicianNotes: marker,
      imageBase64: "",
      measurements: [],
    };
    await apiRequest(existing ? `/api/bookingInspections/${existing.id}` : "/api/bookingInspections", {
      method: existing ? "PUT" : "POST", body,
    });
  }
}

// Returns the items of the shared Job Completion checklist, or [] if none is set up.
export async function getJobCompletionChecklist() {
  const inspections = await getInspectionTypes();
  const completion = inspections.find((inspection) => inspectionTypeOf(inspection) === "completion");
  if (!completion) return [];
  const definition = await getInspectionDefinition(completion.id);
  return Object.entries(definition).flatMap(([checklistName, items]) =>
    Object.entries(items ?? {}).map(([itemName, item]) => ({
      key: `${item.checklistId}:${item.checklistItemId}`,
      checklistId: item.checklistId,
      checklistItemId: item.checklistItemId,
      checklistName,
      itemName,
    })));
}

function requireAssignmentIds(assignment) {
  if (assignment?.bookingId == null || assignment?.technicianProfileId == null) {
    throw new Error("Booking and technician IDs are required to save checklist results.");
  }
}

function loadSavedRows(assignment) {
  return loadAll(
    `/api/bookingInspections?bookingId=${encodeURIComponent(assignment.bookingId)}&technicianProfileId=${encodeURIComponent(assignment.technicianProfileId)}`,
  );
}

function writeDraft(assignment, type, draft) {
  const key = technicianInspectionDraftKey(assignment, type);
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Too large for this tab (photos): keep the answers, leave the photos on the server.
    const entries = Object.fromEntries(Object.entries(draft.entries)
      .map(([entryKey, entry]) => [entryKey, { ...entry, photo: "" }]));
    try {
      sessionStorage.setItem(key, JSON.stringify({ ...draft, entries }));
    } catch {
      // Storage is unavailable: the panel starts empty, the server keeps the data.
    }
  }
}

// Splits saved technician notes back into the selected options and the typed notes.
// This is the opposite of entryNotes().
function parseTechnicianNotes(text, options) {
  const lines = String(text ?? "").split("\n");
  let selectedOptions = [];
  if (lines[0]?.startsWith("Selected: ")) {
    selectedOptions = lines.shift().slice("Selected: ".length).split(", ")
      .map((reason) => reason.trim())
      .filter(Boolean)
      .map((reason) => ({
        checklistItemReasonId: options.find((option) => option.reason === reason)?.checklistItemReasonId ?? null,
        reason,
      }));
  }
  return { selectedOptions, notes: lines.join("\n").trim() };
}

// Copies the answers saved on the server into this tab's drafts, so a technician
// sees previous answers when the job is opened again. Answers already in this tab win.
export async function restoreSavedChecklistDrafts(assignment) {
  requireAssignmentIds(assignment);
  const [rows, inspections] = await Promise.all([loadSavedRows(assignment), getInspectionTypes()]);
  const itemRows = rows.filter((row) => row.checklistItemId != null);
  if (itemRows.length === 0) return;

  const tabInspections = inspections.filter((inspection) =>
    CHECKLIST_DRAFT_TYPES.includes(inspectionTypeOf(inspection)));
  const definitions = await Promise.all(
    tabInspections.map((inspection) => getInspectionDefinition(inspection.id)),
  );
  const itemInfo = new Map();
  tabInspections.forEach((inspection, index) => {
    Object.entries(definitions[index]).forEach(([checklistName, items]) => {
      Object.entries(items ?? {}).forEach(([itemName, item]) => {
        itemInfo.set(`${item.checklistId}:${item.checklistItemId}`, {
          type: inspectionTypeOf(inspection),
          inspectionId: inspection.id,
          checklistName,
          itemName,
          options: item.options ?? [],
          measurable: item.measurable ?? [],
        });
      });
    });
  });

  for (const type of CHECKLIST_DRAFT_TYPES) {
    const draft = readTechnicianInspectionDraft(assignment, type);
    let changed = false;
    for (const row of itemRows) {
      const key = `${row.checklistId}:${row.checklistItemId}`;
      const info = itemInfo.get(key);
      if (!info || info.type !== type || draft.entries[key]) continue;
      const { selectedOptions, notes } = parseTechnicianNotes(row.technicianNotes, info.options);
      draft.entries[key] = {
        inspectionId: info.inspectionId,
        checklistId: row.checklistId,
        checklistName: info.checklistName,
        checklistItemId: row.checklistItemId,
        itemName: info.itemName,
        status: RESULT_TO_STATUS[type][row.result] ?? "",
        selectedOptions,
        notes,
        photo: row.imageBase64 || "",
        measurements: info.measurable.map((measurement) => {
          const saved = (row.measurements ?? []).find((value) =>
            String(value.checklistItemReasonId) === String(measurement.checklistItemReasonId));
          return {
            checklistItemReasonId: measurement.checklistItemReasonId,
            reason: measurement.reason,
            value: saved ? String(Number(saved.measurementValue)) : "",
            unit: saved?.measurementUnit ?? measurement.unit ?? "",
          };
        }),
        touched: true,
      };
      if (draft.selectedInspectionId == null) draft.selectedInspectionId = info.inspectionId;
      changed = true;
    }
    if (changed) writeDraft(assignment, type, draft);
  }
}

// Returns the saved Job Completion answers as { itemKey: "done" | "not_applicable" }.
export async function loadSavedCompletionAnswers(assignment, items) {
  requireAssignmentIds(assignment);
  if (items.length === 0) return {};
  const keys = new Set(items.map((item) => item.key));
  const allowed = new Set(COMPLETION_RESULTS.map((option) => option.value));
  const rows = await loadSavedRows(assignment);
  return Object.fromEntries(rows
    .map((row) => [`${row.checklistId}:${row.checklistItemId}`, row.result])
    .filter(([key, result]) => keys.has(key) && allowed.has(result)));
}

// Creates or updates one booking inspection row for each body, matched by checklist item.
async function upsertBookingInspections(assignment, bodies) {
  if (bodies.length === 0) return;
  const existingRows = await loadSavedRows(assignment);
  const existingByItem = new Map(
    existingRows
      .filter((row) => row.checklistItemId != null)
      .map((row) => [`${row.checklistId}:${row.checklistItemId}`, row]),
  );

  for (const body of bodies) {
    const key = `${body.checklistId}:${body.checklistItemId}`;
    const existing = existingByItem.get(key);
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
}

export async function saveTechnicianInspectionProgress(
  assignment,
  { inspectionStatus = "in_progress", checklistId = null, checklistItemId = null } = {},
) {
  requireAssignmentIds(assignment);

  const entries = touchedDraftEntries(assignment).filter((entry) =>
    checklistId == null || (String(entry.checklistId) === String(checklistId)
      && String(entry.checklistItemId) === String(checklistItemId)));
  // null means there was nothing to save.
  if (entries.length === 0) return null;

  const bodies = entries.map((entry) => {
    if (entry.checklistId == null || entry.checklistItemId == null) {
      throw new Error(`Checklist item identifiers are missing for ${entry.itemName || "an item"}.`);
    }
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
    const technicianNotes = entryNotes(entry);

    return {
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
  });

  await upsertBookingInspections(assignment, bodies);
  return checklistId == null ? getTechnicianCompletionReviewItems(assignment) : true;
}

// Saves the Job Completion answers. `answers` maps item key to "done" or "not_applicable".
export async function saveJobCompletionResults(assignment, items, answers) {
  requireAssignmentIds(assignment);
  const allowed = new Set(COMPLETION_RESULTS.map((option) => option.value));
  const bodies = items.map((item) => {
    const result = answers[item.key];
    if (!allowed.has(result)) {
      throw new Error(`Select Done or Not Applicable for ${item.itemName}.`);
    }
    return {
      bookingId: assignment.bookingId,
      checklistId: item.checklistId,
      checklistItemId: item.checklistItemId,
      technicianProfileId: assignment.technicianProfileId,
      status: "completed",
      result,
      technicianNotes: "",
      imageBase64: "",
      measurements: [],
    };
  });
  await upsertBookingInspections(assignment, bodies);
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
