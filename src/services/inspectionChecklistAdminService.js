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

export function createChecklistItem(body) {
  return apiRequest("/api/inspectionChecklistItems", { method: "POST", body });
}

export function updateChecklistItem(id, body) {
  return apiRequest(`/api/inspectionChecklistItems/${id}`, {
    method: "PUT",
    body,
  });
}

export function getServiceChecklists(status) {
  const params = new URLSearchParams({ page: "0", size: "100" });
  if (status && status !== "all") params.set("status", status);
  return loadAll(`/api/serviceChecklists?${params}`);
}

export function getServiceChecklistItems(checklistId, status) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  const query = params.toString();
  return apiRequest(
    `/api/serviceChecklists/${checklistId}/items${query ? `?${query}` : ""}`,
  );
}

export function createServiceChecklist(body) {
  return apiRequest("/api/serviceChecklists", { method: "POST", body });
}

export function updateServiceChecklist(id, body) {
  return apiRequest(`/api/serviceChecklists/${id}`, { method: "PUT", body });
}

export function createServiceChecklistItem(body) {
  return apiRequest("/api/serviceChecklistItems", { method: "POST", body });
}

export function updateServiceChecklistItem(id, body) {
  return apiRequest(`/api/serviceChecklistItems/${id}`, {
    method: "PUT",
    body,
  });
}
