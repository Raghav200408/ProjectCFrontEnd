import { apiRequest } from "./apiClient.js";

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
export const softDeleteService = (id) => apiRequest(`/api/services/${id}`, { method: "DELETE" });
export const getManagedCatalogs = () => all("/api/serviceCatalogs/management");
export const getManagedServices = () => all("/api/services/management");
export const restoreService = (id) => apiRequest(`/api/services/${id}/restore`, { method: "PUT" });

export async function loadCustomerPortal(customerId, role = "customer") {
  const vehiclePath = role === "manager" ? "/api/vehicles" : `/api/vehicles?customerId=${customerId}`;
  const bookingPath = role === "manager" ? "/api/bookings" : `/api/bookings?customerId=${customerId}`;
  const [vehicles, bookings, catalogs, services] = await Promise.all([
    all(vehiclePath),
    all(bookingPath),
    getCatalogs(),
    getServices(),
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
    bookings: bookings.map((booking) => ({
      ...booking,
      vehicle: vehicleMap[booking.vehicleId],
      service: booking.serviceCatalogId
        ? catalogMap[booking.serviceCatalogId]
        : serviceMap[booking.serviceId],
    })),
  };
}
