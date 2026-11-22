import {
  Empty,
  PageHeader,
  VehicleCard,
} from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";

export default function ManagerVehicles() {
  const portal = usePortalData();
  return (
    <PortalPageState {...portal}>
      <div className="customer-portal">
        <PageHeader
          title="Vehicles"
          subtitle="View vehicles registered by all customers."
        />
        {portal.data.vehicles.length ? (
          <div className="cp-vehicle-grid cp-vehicle-grid--large">
            {portal.data.vehicles.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        ) : (
          <Empty text="No vehicles added yet" />
        )}
      </div>
    </PortalPageState>
  );
}
