import { useEffect, useMemo, useRef, useState } from "react";
import { LuArrowRight, LuCalendarDays, LuCarFront, LuPlus, LuX } from "react-icons/lu";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import { Empty, PageHeader, PortalPageState } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { date, statusLabel } from "../components/portal/portalFormat.js";
import { useSessionUser } from "../services/session.js";
import { deleteCustomerVehicle } from "../services/customerService.js";
import "../styles/CustomerVehicles.css";

const futureServiceStatuses = ["requested", "confirmed", "assigned", "rescheduled"];
const bookingDate = (booking) => {
  if (booking.scheduledAt) return new Date(booking.scheduledAt).getTime();
  if (!booking.preferredDate) return NaN;
  const slotStart = { morning: "09:00", afternoon: "12:00", evening: "17:00" }[booking.preferredTime];
  const exact = /^(\d{2}):(\d{2}) (AM|PM)$/.exec(booking.preferredTime || "");
  const time = slotStart || (exact
    ? `${String(Number(exact[1]) % 12 + (exact[3] === "PM" ? 12 : 0)).padStart(2, "0")}:${exact[2]}` : "12:00");
  return new Date(`${booking.preferredDate}T${time}:00`).getTime();
};
const serviceName = (booking) => booking.serviceName || booking.service?.name || "Vehicle service";
const invoiceDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? "").trim());
  if (!match) return null;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return parsed.getFullYear() === Number(match[1]) && parsed.getMonth() + 1 === Number(match[2]) && parsed.getDate() === Number(match[3])
    ? match[0] : null;
};
const nextServiceDate = (invoice) => {
  const details = invoice?.document ?? {};
  return invoiceDate(details.nextServiceDate) || invoiceDate(details.nextDue);
};
const formatInvoiceDate = (value) => value ? date(`${value}T12:00:00`) : "—";
const lastServiceDate = (invoice) => {
  if (!invoice) return "—";
  const statedDate = invoiceDate(invoice.document?.invoiceDate);
  return statedDate ? formatInvoiceDate(statedDate) : date(invoice.finalizedAt || invoice.createdAt);
};

function VehicleDetails({ vehicle, history, last, next, lastInvoice, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      trigger?.focus();
    };
  }, []);

  const fields = [
    ["Registration", vehicle.registrationNumber],
    ["VIN", vehicle.vin],
    ["Year", vehicle.manufacturingYear],
    ["Series", vehicle.series],
    ["Variant", vehicle.variant],
    ["Colour", vehicle.colour],
    ["Fuel", vehicle.fuel && statusLabel(vehicle.fuel)],
    ["Drive type", vehicle.driveType && statusLabel(vehicle.driveType)],
    ["Transmission", vehicle.transmission],
    ["Body type", vehicle.body && statusLabel(vehicle.body)],
    ["Engine capacity", vehicle.capacityCC && `${vehicle.capacityCC} cc`],
    ["Engine", vehicle.engine],
    ["Additional information", vehicle.description],
  ];

  return (
    <dialog
      ref={dialogRef}
      className="my-vehicle-details"
      aria-labelledby="vehicle-details-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <header>
        <h2 id="vehicle-details-title">{vehicle.make} {vehicle.model}</h2>
        <button type="button" aria-label="Close vehicle details" onClick={onClose}><LuX /></button>
      </header>
      <dl>
        {fields.filter(([, value]) => value).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <section className="my-vehicle-history">
        <h3>Service activity</h3>
        <dl>
          <div><dt>Last service invoice</dt><dd>{lastInvoice ? lastServiceDate(lastInvoice) : "No finalized invoice"}</dd></div>
          <div><dt>Next service due</dt><dd>{lastInvoice ? (nextServiceDate(lastInvoice) ? formatInvoiceDate(nextServiceDate(lastInvoice)) : "Not set on latest invoice") : "No finalized invoice"}</dd></div>
          <div><dt>Next booking</dt><dd>{next ? `${date(bookingDate(next))} · ${statusLabel(next.status)}` : "No upcoming booking"}</dd></div>
        </dl>
        {last && <p><strong>Last invoiced service:</strong> {serviceName(last)} · {last.bookingReference}</p>}
        {next && <p><strong>Next booking:</strong> {serviceName(next)} · {next.preferredTime?.replaceAll("_", " ")} · {next.bookingReference}</p>}
        <h3>Recent bookings</h3>
        {history.length ? <ul>{history.slice(0, 5).map((booking) => (
          <li key={booking.id}>
            <strong>{serviceName(booking)}</strong>
            <span>{booking.bookingReference} · {statusLabel(booking.status)} · {date(bookingDate(booking))}</span>
          </li>
        ))}</ul> : <p>No bookings for this vehicle yet.</p>}
      </section>
    </dialog>
  );
}

export default function CustomerVehicles() {
  const user = useSessionUser();
  const portal = usePortalData({ resources: ["vehicles", "bookings", "invoices"] });
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const selected = portal.data.vehicles.find((vehicle) => vehicle.id === selectedId);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(portal.data.vehicles.length / LIST_PAGE_SIZE)));
  const serviceDates = useMemo(() => {
    const byVehicle = new Map();
    for (const booking of portal.data.bookings) {
      const record = byVehicle.get(booking.vehicleId) ?? { history: [], last: null, next: null, lastInvoice: null };
      record.history.push(booking);
      const upcomingAt = bookingDate(booking);
      if (futureServiceStatuses.includes(booking.status) && upcomingAt >= now &&
          (!record.next || upcomingAt < bookingDate(record.next))) record.next = booking;
      byVehicle.set(booking.vehicleId, record);
    }
    const bookingsById = new Map(portal.data.bookings.map((booking) => [booking.id, booking]));
    for (const invoice of portal.data.invoices) {
      if (invoice.status !== "final") continue;
      const vehicleId = bookingsById.get(invoice.bookingId)?.vehicleId;
      if (vehicleId == null) continue;
      const record = byVehicle.get(vehicleId);
      const issuedAt = Date.parse(invoice.finalizedAt || invoice.createdAt || "") || 0;
      const previousAt = Date.parse(record?.lastInvoice?.finalizedAt || record?.lastInvoice?.createdAt || "") || 0;
      if (record && (!record.lastInvoice || issuedAt > previousAt)) {
        record.lastInvoice = invoice;
        record.last = bookingsById.get(invoice.bookingId);
      }
    }
    for (const record of byVehicle.values()) record.history.sort((a, b) => bookingDate(b) - bookingDate(a));
    return byVehicle;
  }, [portal.data.bookings, portal.data.invoices, now]);

  return (
    <PortalPageState {...portal}>
      <section className="customer-portal my-vehicles">
        <PageHeader
          title="My Vehicles"
          subtitle="Manage your vehicles and keep their information up to date."
          action={
            <button className="cp-primary my-vehicles-add" type="button" onClick={() => setAddingVehicle(true)}>
              <LuPlus aria-hidden="true" /> Add Vehicle
            </button>
          }
        />
        {portal.data.vehicles.length ? (
          <div className="my-vehicles-grid">
            {portal.data.vehicles.slice((currentPage - 1) * LIST_PAGE_SIZE, currentPage * LIST_PAGE_SIZE).map((vehicle) => {
              const { lastInvoice, history = [] } = serviceDates.get(vehicle.id) ?? {};
              const summary = [vehicle.manufacturingYear, vehicle.fuel && statusLabel(vehicle.fuel)].filter(Boolean).join(" · ");
              return (
                <article className="my-vehicle-card" key={vehicle.id}>
                  <div className="my-vehicle-photo">
                    {vehicle.imageBase64 ? <img src={vehicle.imageBase64} alt="" /> : <LuCarFront aria-hidden="true" />}
                  </div>
                  <div className="my-vehicle-summary">
                    <div className="my-vehicle-name">
                      <h2>{vehicle.make} {vehicle.model}</h2>
                      <span className="my-vehicle-registration">{vehicle.registrationNumber || "Registration pending"}</span>
                    </div>
                    {summary && <p>{summary}</p>}
                  </div>
                  <div className="my-vehicle-footer">
                    <dl className="my-vehicle-service">
                      <div>
                        <dt className="vehicle-calendar-label">Last Service <LuCalendarDays aria-hidden="true" /></dt>
                        <dd>{lastServiceDate(lastInvoice)}</dd>
                      </div>
                      <div>
                        <dt className="vehicle-calendar-label">Next Service <LuCalendarDays aria-hidden="true" /></dt>
                        <dd>{formatInvoiceDate(nextServiceDate(lastInvoice))}</dd>
                      </div>
                    </dl>
                    <button
                      className="my-vehicle-view"
                      type="button"
                      aria-label={`View Details for ${vehicle.make} ${vehicle.model}`}
                      onClick={() => setSelectedId(vehicle.id)}
                    >
                      View Details <LuArrowRight aria-hidden="true" />
                    </button>
                    {history.length === 0 && <>
                      <button type="button" disabled={deletingId === vehicle.id} onClick={() => setEditingVehicle(vehicle)}>Edit</button>
                      <button type="button" disabled={deletingId === vehicle.id} onClick={async () => {
                        if (!window.confirm(`Delete ${vehicle.make} ${vehicle.model}?`)) return;
                        setDeletingId(vehicle.id); setActionError("");
                        try { await deleteCustomerVehicle(vehicle.id); portal.refresh(); }
                        catch (failure) { setActionError(failure.message || "Unable to delete vehicle."); }
                        finally { setDeletingId(null); }
                      }}>Delete</button>
                    </>}
                  </div>
                </article>
              );
            })}
          </div>
        ) : <Empty text="No vehicles added yet" />}
        {actionError && <p role="alert">{actionError}</p>}
        <ListPagination page={page} total={portal.data.vehicles.length} onPageChange={setPage} />
        {addingVehicle && (
          <AddVehicleModal
            customer={{ id: user?.id ?? user?.userId, firstName: user?.firstName, lastName: user?.lastName }}
            onClose={() => setAddingVehicle(false)}
            onCreated={() => { setAddingVehicle(false); portal.refresh(); }}
          />
        )}
        {editingVehicle && <AddVehicleModal customer={{ id: user?.id ?? user?.userId, firstName: user?.firstName, lastName: user?.lastName }} vehicle={editingVehicle}
          onClose={() => setEditingVehicle(null)} onCreated={() => { setEditingVehicle(null); portal.refresh(); }} />}
        {selected && <VehicleDetails vehicle={selected} {...(serviceDates.get(selected.id) ?? { history: [], last: null, next: null })} onClose={() => setSelectedId(null)} />}
      </section>
    </PortalPageState>
  );
}
