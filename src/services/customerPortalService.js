import { apiRequest } from "./apiClient.js";
import { listMyInvoices } from "./invoiceService.js";

async function all(path) {
  const rows = [];
  for (let page = 0; ; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const result = await apiRequest(`${path}${separator}page=${page}&size=100`);
    rows.push(...result.content);
    if (page + 1 >= result.totalPages) return rows;
  }
}

export const getCustomerVehicles = (customerId) =>
  all(`/api/vehicles?customerId=${customerId}`);
export const getCustomerBookings = (customerId) =>
  all(`/api/bookings?customerId=${customerId}`);
export const getCatalogs = () => all("/api/serviceCatalogs?status=active");
export const getServices = () => all("/api/services?status=active");
export const getCustomer = (id) => apiRequest(`/api/users/${id}`);
export const createService = (body) => apiRequest("/api/services", { method: "POST", body });
export const updateCatalog = (id, body) => apiRequest(`/api/serviceCatalogs/${id}`, { method: "PUT", body });
export const updateService = (id, body) => apiRequest(`/api/services/${id}`, { method: "PUT", body });
export const getManagedCatalogs = () => all("/api/serviceCatalogs/management");
export const getManagedServices = () => all("/api/services/management");

export async function loadCustomerPortal(customerId, role = "customer", resources = ["vehicles", "bookings", "catalogs", "services"]) {
  const needed = new Set(resources);
  const vehiclePath = role === "manager" ? "/api/vehicles" : `/api/vehicles?customerId=${customerId}`;
  const bookingPath = role === "manager" ? "/api/bookings" : `/api/bookings?customerId=${customerId}`;
  const [vehicles, bookings, catalogs, services, invoices] = await Promise.all([
    needed.has("vehicles") ? all(vehiclePath) : [],
    needed.has("bookings") ? all(bookingPath) : [],
    needed.has("catalogs") ? getCatalogs() : [],
    needed.has("services") ? getServices() : [],
    needed.has("invoices") ? listMyInvoices() : [],
  ]);
  const catalogMap = Object.fromEntries(
    catalogs.map((item) => [item.id, item]),
  );
  const serviceMap = Object.fromEntries(
    services.map((item) => [item.id, item]),
  );
  const vehicleMap = Object.fromEntries(
    vehicles.map((item) => [item.id, item]),
  );
  return {
    vehicles,
    catalogs,
    services,
    invoices,
    bookings: bookings.map((booking) => ({
      ...booking,
      vehicle: vehicleMap[booking.vehicleId] ?? booking.vehicle,
      service: booking.serviceCatalogId
        ? catalogMap[booking.serviceCatalogId] ?? { name: booking.serviceName }
        : serviceMap[booking.serviceId] ?? { name: booking.serviceName },
    })),
  };
}
