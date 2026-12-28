import { useEffect, useRef, useState } from "react";
import { LuArrowRight, LuCalendarDays, LuCarFront, LuPlus, LuX } from "react-icons/lu";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import { Empty, PageHeader, PortalPageState } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { date, statusLabel } from "../components/portal/portalFormat.js";
import { useSessionUser } from "../services/session.js";
import "../styles/CustomerVehicles.css";

const futureServiceStatuses = ["requested", "confirmed", "assigned", "rescheduled"];

function VehicleDetails({ vehicle, onClose }) {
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
    </dialog>
  );
}

export default function CustomerVehicles() {
  const user = useSessionUser();
  const portal = usePortalData({ resources: ["vehicles", "bookings"] });
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());
  const currentPage = Math.min(page, Math.max(1, Math.ceil(portal.data.vehicles.length / LIST_PAGE_SIZE)));
  const serviceDates = new Map();

  for (const booking of portal.data.bookings) {
    const dates = serviceDates.get(booking.vehicleId) ?? {};
    if (booking.status === "completed") {
      const completed = new Date(booking.completedAt || booking.scheduledAt || booking.preferredDate).getTime();
      if (completed > (dates.last ?? -Infinity)) dates.last = completed;
    }
    if (futureServiceStatuses.includes(booking.status)) {
      const scheduled = new Date(booking.scheduledAt ?? NaN).getTime();
      if (scheduled >= now && scheduled < (dates.next ?? Infinity)) dates.next = scheduled;
    }
    serviceDates.set(booking.vehicleId, dates);
  }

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
              const { last, next } = serviceDates.get(vehicle.id) ?? {};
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
                        <dd>{date(last)}</dd>
                      </div>
                      <div>
                        <dt className="vehicle-calendar-label">Next Service <LuCalendarDays aria-hidden="true" /></dt>
                        <dd>{date(next)}</dd>
                      </div>
                    </dl>
                    <button
                      className="my-vehicle-view"
                      type="button"
                      aria-label={`View Details for ${vehicle.make} ${vehicle.model}`}
                      onClick={() => setSelected(vehicle)}
                    >
                      View Details <LuArrowRight aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : <Empty text="No vehicles added yet" />}
        <ListPagination page={page} total={portal.data.vehicles.length} onPageChange={setPage} />
        {addingVehicle && (
          <AddVehicleModal
            customer={{ id: user?.id ?? user?.userId, firstName: user?.firstName, lastName: user?.lastName }}
            onClose={() => setAddingVehicle(false)}
            onCreated={() => { setAddingVehicle(false); portal.refresh(); }}
          />
        )}
        {selected && <VehicleDetails vehicle={selected} onClose={() => setSelected(null)} />}
      </section>
    </PortalPageState>
  );
}
