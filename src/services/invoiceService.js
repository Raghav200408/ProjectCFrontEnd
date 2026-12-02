import { apiRequest } from "./apiClient.js";

export const createOrLoadInvoice = (bookingId) =>
  apiRequest(`/api/invoices/booking/${bookingId}`, { method: "POST" });
export const saveInvoice = (id, document) =>
  apiRequest(`/api/invoices/${id}`, { method: "PUT", body: { document } });
export const finalizeInvoice = (id) =>
  apiRequest(`/api/invoices/${id}/finalize`, { method: "POST" });
export const listMyInvoices = () => apiRequest("/api/invoices/mine");
export const getInvoice = (id) => apiRequest(`/api/invoices/${id}`);
