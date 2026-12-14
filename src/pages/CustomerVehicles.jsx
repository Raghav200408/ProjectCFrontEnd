import { useState } from "react";
import { CalendarCheck, CalendarDays, Plus } from "lucide-react";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { useSessionUser } from "../services/session.js";
import { Empty, PageHeader, VehicleCard } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { date } from "../components/portal/portalFormat.js";

function vehicleServiceDates(bookings, vehicleId, now) {
  let last = null;
  let next = null;
  for (const booking of bookings) {
    if (String(booking.vehicleId) !== String(vehicleId)) continue;
    if (["completed", "ready_for_pickup"].includes(booking.status) && booking.completedAt) {
      const completed = Date.parse(booking.completedAt);
      if (completed <= now && (last === null || completed > last)) last = completed;
    }
    if (["confirmed", "rescheduled", "assigned"].includes(booking.status) && booking.scheduledAt) {
      const scheduled = Date.parse(booking.scheduledAt);
      if (scheduled >= now && (next === null || scheduled < next)) next = scheduled;
    }
  }
  return { last, next };
}

export default function CustomerVehicles() {
  const user = useSessionUser();
  const portal = usePortalData();
  const [vehicleModal, setVehicleModal] = useState(false);
  const customerId = user?.id ?? user?.userId;
  const [now, setNow] = useState(Date.now);
  return <PortalPageState {...portal}><div className="customer-portal cp-reference-page">
    <PageHeader title="My Vehicles" subtitle="Manage your vehicles and keep their information up to date."
      action={<button type="button" className="cp-primary" onClick={() => setVehicleModal(true)}>
        <Plus size={16} aria-hidden="true" /> Add Vehicle
      </button>} />
    {portal.data.vehicles.length ? (
      <div className="cp-vehicle-grid cp-garage">
        {portal.data.vehicles.map((vehicle) => {
          const { last, next } = vehicleServiceDates(portal.data.bookings, vehicle.id, now);
          const specs = [
            ["Fuel", vehicle.fuel], ["Transmission", vehicle.transmission],
            ["Body type", vehicle.body], ["Colour", vehicle.colour],
          ].filter(([, value]) => value);
          return <VehicleCard key={vehicle.id} vehicle={vehicle}>
            <dl className="cp-vehicle-service-dates">
              <div><dt><CalendarCheck size={14} aria-hidden="true" /> Last Service</dt><dd>{last === null ? "—" : date(last)}</dd></div>
              <div><dt><CalendarDays size={14} aria-hidden="true" /> Next Service</dt><dd>{next === null ? "—" : date(next)}</dd></div>
            </dl>
            <details className="cp-vehicle-details">
              <summary>View Details <span className="cp-screen-reader">for {vehicle.make} {vehicle.model}</span></summary>
              {specs.length ? <dl>{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
                : <p>No additional vehicle information is available.</p>}
            </details>
          </VehicleCard>;
        })}
      </div>
    ) : <Empty text="No vehicles added yet" />}
    {vehicleModal && <AddVehicleModal customer={{ id: customerId, firstName: user.firstName, lastName: user.lastName }} onClose={() => setVehicleModal(false)} onCreated={() => { setVehicleModal(false); setNow(Date.now()); portal.refresh(); }} />}
  </div></PortalPageState>;
}
