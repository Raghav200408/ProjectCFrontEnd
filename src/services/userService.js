import { apiRequest } from "./apiClient.js";

export function registerCustomer({ firstName, lastName, email, phone, password }) {
  return apiRequest("/api/users/register/customer", {
    method: "POST",
    body: { firstName, lastName, email, phone, password },
  });
}
