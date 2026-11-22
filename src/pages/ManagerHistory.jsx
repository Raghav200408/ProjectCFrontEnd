import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { BookingTable, PageHeader } from "../components/portal/PortalUi.jsx";

export default function ManagerHistory() {
  const portal = usePortalData();
  return <PortalPageState {...portal}><div className="customer-portal">
    <PageHeader title="Service History" subtitle="View completed service records across all customers." />
    <BookingTable rows={portal.data.bookings.filter((booking) => booking.status === "completed")} />
  </div></PortalPageState>;
}
