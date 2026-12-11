import { lazy, Suspense, useState } from "react";
import { usePortalData } from "../components/portal/usePortalData.js";
import { BookingTable, PageHeader, PortalPageState } from "../components/portal/PortalUi.jsx";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

export default function ManagerHistory() {
  const portal = usePortalData();
  const [selectedBooking, setSelectedBooking] = useState(null);
  const historyRows = portal.data.bookings.filter((booking) =>
    ["completed", "cancelled"].includes(booking.status));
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
    <BookingTable rows={historyRows} actionColumns={actionColumns} />
    {selectedBooking && (
      <Suspense fallback={<p role="status">Loading results…</p>}>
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
