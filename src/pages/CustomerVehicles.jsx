import { useState } from "react";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { useSessionUser } from "../services/session.js";
import { Empty, PageHeader, VehicleCard } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";

export default function CustomerVehicles() {
  const user = useSessionUser();
  const portal = usePortalData();
  const [vehicleModal, setVehicleModal] = useState(false);
  const customerId = user?.id ?? user?.userId;
  return <PortalPageState {...portal}><div className="customer-portal">
    <PageHeader title="My Vehicles" subtitle="Manage your vehicles and keep their information up to date." action={<button className="cp-primary" onClick={() => setVehicleModal(true)}>Add Vehicle</button>} />
    {portal.data.vehicles.length ? <div className="cp-vehicle-grid cp-vehicle-grid--large">{portal.data.vehicles.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} />)}</div> : <Empty text="No vehicles added yet" />}
    {vehicleModal && <AddVehicleModal customer={{ id: customerId, firstName: user.firstName, lastName: user.lastName }} onClose={() => setVehicleModal(false)} onCreated={() => { setVehicleModal(false); portal.refresh(); }} />}
  </div></PortalPageState>;
}
