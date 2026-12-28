import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LuX } from "react-icons/lu";
import { Empty, PageHeader } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { date, name, statusLabel } from "../components/portal/portalFormat.js";
import PortalSearch from "../components/portal/PortalSearch.jsx";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import { getCustomer } from "../services/customerPortalService.js";
import { loadBookingOptions } from "../services/bookingService.js";
import "../styles/Customers.css";
import "../styles/CustomerVehicles.css";
import "../styles/ManagerVehicles.css";

const BookingInspectionResultsModal = lazy(() => import("../components/BookingInspectionResultsModal.jsx"));

function VehicleDetails({ vehicle, bookings, onClose, onViewReport }) {
  const dialogRef = useRef(null);
  const [customer, setCustomer] = useState(null);
  const [customerError, setCustomerError] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      trigger?.focus();
    };
  }, []);

  useEffect(() => {
    if (!vehicle.customerId) return undefined;
    let active = true;
    getCustomer(vehicle.customerId)
      .then((record) => { if (active) setCustomer(record); })
      .catch(() => { if (active) setCustomerError(true); });
    return () => { active = false; };
  }, [vehicle.customerId]);

  const fields = [
    ["Registration", vehicle.registrationNumber],
    ["Year", vehicle.manufacturingYear],
    ["Series", vehicle.series],
    ["Variant", vehicle.variant],
    ["Colour", vehicle.colour],
    ["Fuel", vehicle.fuel && statusLabel(vehicle.fuel)],
    ["Drive type", vehicle.driveType && statusLabel(vehicle.driveType)],
    ["Transmission", vehicle.transmission],
    ["Body type", vehicle.body && statusLabel(vehicle.body)],
    ["Engine capacity", vehicle.capacityCC && `${vehicle.capacityCC} cc`],
  ];

  return (
    <dialog
      ref={dialogRef}
      className="my-vehicle-details manager-vehicle-details"
      aria-labelledby="manager-vehicle-details-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <header>
        <h2 id="manager-vehicle-details-title">{vehicle.make} {vehicle.model}</h2>
        <button type="button" aria-label="Close vehicle details" onClick={onClose}><LuX /></button>
      </header>
      <p className="manager-vehicle-customer">
        <strong>Customer</strong>
        <span>{customer
          ? [customer.firstName, customer.lastName].filter(Boolean).join(" ")
          : customerError ? `Customer #${vehicle.customerId}` : "Loading customer…"}</span>
      </p>
      <dl>
        {fields.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <section className="manager-vehicle-history">
        <h3>Booking history</h3>
        {bookings.length ? (
          <div className="manager-vehicle-history-scroll">
            <table>
              <thead><tr><th>Booking</th><th>Date</th><th>Service</th><th>Status</th><th>Report</th></tr></thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>{booking.bookingReference || `#${booking.id}`}</td>
                    <td>{date(booking.completedAt || booking.preferredDate)}</td>
                    <td>{booking.service ? name(booking.service) : "Workshop service"}</td>
                    <td>{statusLabel(booking.status)}</td>
                    <td>
                      {booking.status === "completed" ? (
                        <button type="button" className="manager-vehicle-report-button" onClick={() => onViewReport(booking)}>
                          View report
                        </button>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p>No bookings for this vehicle yet.</p>}
      </section>
    </dialog>
  );
}

export default function ManagerVehicles() {
  const portal = usePortalData({ resources: ["vehicles", "bookings"] });
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [reportBooking, setReportBooking] = useState(null);
  const [customers, setCustomers] = useState([]);

  useEffect(() => {
    let active = true;
    loadBookingOptions("/api/users?role=customer")
      .then((records) => { if (active) setCustomers(records); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const customerNames = new Map(customers.map((customer) => [
    String(customer.id),
    [customer.firstName, customer.lastName].filter(Boolean).join(" "),
  ]));
  const lastServices = new Map();
  for (const booking of portal.data.bookings) {
    if (booking.status !== "completed") continue;
    const serviceDate = booking.completedAt || booking.preferredDate;
    if (!serviceDate) continue;
    const vehicleId = String(booking.vehicleId);
    const previous = lastServices.get(vehicleId);
    if (!previous || serviceDate > previous) lastServices.set(vehicleId, serviceDate);
  }
  const query = search.trim().toLowerCase();
  const vehicles = portal.data.vehicles.filter((vehicle) =>
    [vehicle.make, vehicle.model, vehicle.registrationNumber, vehicle.manufacturingYear, customerNames.get(String(vehicle.customerId))]
      .join(" ").toLowerCase().includes(query));
  return (
    <PortalPageState {...portal}>
      <div className="customer-portal">
        <PageHeader
          title="Vehicles"
          subtitle="View vehicles registered by all customers."
        />
        <PortalSearch label="Search vehicles" placeholder="Make, model, registration, or customer" value={search} onChange={setSearch} />
        {vehicles.length ? (
          <div className="customers-table-wrap manager-vehicles-table">
            <ReusableAgGrid
              label="Vehicles"
              className="customers-table"
              headers={["Vehicle", "Registration", "Year", "Customer", "Last Service", "Actions"]}
              rows={vehicles.map((vehicle) => ({
                id: vehicle.id,
                cells: [
                  `${vehicle.make} ${vehicle.model}`,
                  vehicle.registrationNumber || "Registration pending",
                  vehicle.manufacturingYear || "—",
                  customerNames.get(String(vehicle.customerId)) || `Customer #${vehicle.customerId}`,
                  date(lastServices.get(String(vehicle.id))),
                  <button
                    key="details"
                    type="button"
                    className="customer-view-button"
                    onClick={() => setSelected(vehicle)}
                  >
                    View Details
                  </button>,
                ],
              }))}
            />
          </div>
        ) : (
          <Empty text={query ? "No vehicles match your search" : "No vehicles added yet"} />
        )}
        {selected && (
          <VehicleDetails
            vehicle={selected}
            bookings={portal.data.bookings
              .filter((booking) => String(booking.vehicleId) === String(selected.id))
              .sort((a, b) => String(b.completedAt || b.preferredDate || "").localeCompare(String(a.completedAt || a.preferredDate || "")))}
            onClose={() => setSelected(null)}
            onViewReport={(booking) => { setSelected(null); setReportBooking(booking); }}
          />
        )}
        {reportBooking && (
          <Suspense fallback={<p role="status">Opening report…</p>}>
            <BookingInspectionResultsModal booking={reportBooking} onClose={() => setReportBooking(null)} />
          </Suspense>
        )}
      </div>
    </PortalPageState>
  );
}
