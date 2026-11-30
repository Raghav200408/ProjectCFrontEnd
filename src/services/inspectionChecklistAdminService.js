import { apiRequest } from "./apiClient.js";

async function loadAll(path) {
  const records = [];
  for (let page = 0; ; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await apiRequest(`${path}${separator}page=${page}&size=100`);
    records.push(...(result.content ?? []));
    if (page + 1 >= (result.totalPages ?? 1)) return records;
  }
}

export function getInspectionTypes() {
  return apiRequest("/api/inspections");
}

export function getInspectionChecklists(inspectionId, status) {
  const params = new URLSearchParams({ inspectionId, page: "0", size: "100" });
  if (status && status !== "all") params.set("status", status);
  return loadAll(`/api/inspectionChecklists?${params}`);
}

export function getChecklistItems(checklistId, status) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  const query = params.toString();
  const suffix = query ? `?${query}` : "";
  return apiRequest(`/api/inspectionChecklists/${checklistId}/items${suffix}`);
}

export function createInspectionChecklist(body) {
  return apiRequest("/api/inspectionChecklists", { method: "POST", body });
}

export function updateInspectionChecklist(id, body) {
  return apiRequest(`/api/inspectionChecklists/${id}`, { method: "PUT", body });
}

export function deactivateInspectionChecklist(id) {
  return apiRequest(`/api/inspectionChecklists/${id}`, { method: "DELETE" });
}

export function createChecklistItem(body) {
  return apiRequest("/api/inspectionChecklistItems", { method: "POST", body });
}

export function updateChecklistItem(id, body) {
  return apiRequest(`/api/inspectionChecklistItems/${id}`, {
    method: "PUT",
    body,
  });
}

export function deactivateChecklistItem(id) {
  return apiRequest(`/api/inspectionChecklistItems/${id}`, {
    method: "DELETE",
  });
}
