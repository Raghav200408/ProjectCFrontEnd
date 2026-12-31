import { apiRequest } from "./apiClient.js";

export function createCustomerVehicle(customerId, fields) {
  return apiRequest("/api/vehicles", { method: "POST", body: { ...fields, customerId, status: "active" } });
}

export function updateCustomerVehicle(customerId, vehicleId, fields) {
  return apiRequest(`/api/vehicles/${vehicleId}`, { method: "PUT", body: { ...fields, customerId } });
}
export const deleteCustomerVehicle = (vehicleId) =>
  apiRequest(`/api/vehicles/${vehicleId}`, { method: "DELETE" });

export function updateCustomer(id, { firstName, lastName, email, phone }) {
  return apiRequest(`/api/users/customer/${id}`, {
    method: "PUT", body: { firstName, lastName, email, phone },
  });
}

async function loadAll(path) {
  const records = [];
  for (let page = 0; ; page++) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await apiRequest(`${path}${separator}page=${page}&size=100`);
    records.push(...result.content);
    if (page + 1 >= result.totalPages) return records;
  }
}

export async function listCustomers() {
  const [customers, vehicles, bookings] = await Promise.all([
    loadAll("/api/users?role=customer"),
    loadAll("/api/vehicles"),
    loadAll("/api/bookings"),
  ]);
  const vehiclesByCustomer = new Map();
  for (const vehicle of vehicles) {
    const list = vehiclesByCustomer.get(vehicle.customerId) ?? [];
    list.push(vehicle);
    vehiclesByCustomer.set(vehicle.customerId, list);
  }
  const bookingsByCustomer = new Map();
  for (const booking of bookings) {
    const list = bookingsByCustomer.get(booking.customerId) ?? [];
    list.push(booking);
    bookingsByCustomer.set(booking.customerId, list);
  }
  return customers.map((customer) => {
    const customerBookings = bookingsByCustomer.get(customer.id) ?? [];
    // Completed services are the only recorded visits; future appointments are not visits.
    const completed = customerBookings.filter((booking) => booking.status === "completed" && booking.completedAt);
    const lastVisit = completed.reduce((latest, booking) =>
      !latest || Date.parse(booking.completedAt) > Date.parse(latest) ? booking.completedAt : latest, null);
    return { ...customer, vehicles: vehiclesByCustomer.get(customer.id) ?? [],
      totalBookings: customerBookings.length, lastVisit };
  });
}

export async function getCustomerDetails(id) {
  const [customer, vehicles, bookings] = await Promise.all([
    apiRequest(`/api/users/${id}`), loadAll(`/api/vehicles?customerId=${id}`),
    loadAll(`/api/bookings?customerId=${id}`),
  ]);
  return { customer, vehicles, bookings };
}

export function customerCsv(customers) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return "\uFEFF" + [
    ["Name", "Phone", "Email", "Vehicles", "Total Bookings", "Last Visit"],
    ...customers.map((customer) => [
      [customer.firstName, customer.lastName].filter(Boolean).join(" "), customer.phone,
      customer.email, customer.vehicles.length, customer.totalBookings,
      customer.lastVisit ? new Date(customer.lastVisit).toLocaleDateString("en-IN") : "",
    ]),
  ].map((row) => row.map(cell).join(",")).join("\r\n");
}
