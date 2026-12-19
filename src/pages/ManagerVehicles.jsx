import {
  Empty,
  PageHeader,
  VehicleCard,
} from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";

export default function ManagerVehicles() {
  const portal = usePortalData();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const vehicles = portal.data.vehicles.filter((vehicle) =>
    [vehicle.make, vehicle.model, vehicle.registrationNumber, vehicle.manufacturingYear, vehicle.variant]
      .join(" ").toLowerCase().includes(query));
  return (
    <PortalPageState {...portal}>
      <div className="customer-portal">
        <PageHeader
          title="Vehicles"
          subtitle="View vehicles registered by all customers."
        />
        <PortalSearch label="Search vehicles" placeholder="Make, model, or registration" value={search} onChange={setSearch} />
        {vehicles.length ? (
          <div className="cp-vehicle-grid cp-vehicle-grid--large">
            {vehicles.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        ) : (
          <Empty text={query ? "No vehicles match your search" : "No vehicles added yet"} />
        )}
      </div>
    </PortalPageState>
  );
}
import { useState } from "react";
import PortalSearch from "../components/portal/PortalSearch.jsx";
