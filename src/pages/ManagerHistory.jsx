import { lazy, Suspense, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { BookingTable, PageHeader, PortalPageState } from "../components/portal/PortalUi.jsx";
import PortalSearch from "../components/portal/PortalSearch.jsx";
import { date, name, statusLabel } from "../components/portal/portalFormat.js";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

export default function ManagerHistory() {
  const portal = usePortalData();
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const historyRows = portal.data.bookings.filter((booking) => {
    if (!["completed", "cancelled"].includes(booking.status)) return false;
    return [
      booking.bookingReference, booking.vehicle?.make, booking.vehicle?.model,
      booking.vehicle?.registrationNumber, name(booking.service),
      booking.preferredDate, date(booking.preferredDate), statusLabel(booking.status),
    ].join(" ").toLowerCase().includes(query);
  });
  const actionColumns = [{
    key: "result",
    label: "Result",
    render: (booking) => (
      <button
        type="button"
        className="cp-history-action"
        disabled={booking.status !== "completed"}
        onClick={() => setSelectedBooking(booking)}
      >
        {booking.status === "completed" ? "View" : "Unavailable"}
      </button>
    ),
  }];

  return <PortalPageState {...portal}><div className="customer-portal">
    <PageHeader title="Service History" subtitle="View completed and cancelled service records across all customers." />
    <PortalSearch label="Search service history" placeholder="Booking ref, vehicle, or service" value={search} onChange={setSearch} />
    {query && !historyRows.length
      ? <p role="status">No service records match your search.</p>
      : <BookingTable rows={historyRows} actionColumns={actionColumns} />}
    {selectedBooking && (
      <Suspense fallback={<Skeleton label="Loading results" />}>
        <BookingInspectionResultsModal
          booking={selectedBooking}
          showManagerInvoice
          showFinalInvoiceOverview
          onClose={() => setSelectedBooking(null)}
        />
      </Suspense>
    )}
  </div></PortalPageState>;
}
