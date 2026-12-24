import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import {
  BookingTable,
  PageHeader,
  PortalPageState,
} from "../components/portal/PortalUi.jsx";
import { listMyInvoices } from "../services/invoiceService.js";
import LiveUpdateNote from "../components/LiveUpdateNote.jsx";
import "../styles/Bookings.css";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

export default function CustomerHistory() {
  const portal = usePortalData({ poll: true });
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [invoiceLoading, setInvoiceLoading] = useState(true);
  const [invoiceError, setInvoiceError] = useState("");

  useEffect(() => {
    let active = true;
    listMyInvoices()
      .then((rows) => {
        if (active) setInvoices(rows);
      })
      .catch((failure) => {
        if (active)
          setInvoiceError(failure.message || "Unable to load invoices.");
      })
      .finally(() => {
        if (active) setInvoiceLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const invoicesByBooking = useMemo(
    () =>
      new Map(invoices.map((invoice) => [String(invoice.bookingId), invoice])),
    [invoices],
  );
  const historyRows = portal.data.bookings.filter((booking) =>
    ["ready_for_pickup", "cancelled"].includes(booking.status),
  );
  const actionColumns = [
    {
      key: "result",
      label: "Result",
      render: (booking) => (
        <button
          type="button"
          className="cp-history-action"
          disabled={booking.status !== "ready_for_pickup"}
          onClick={() => setSelectedBooking(booking)}
        >
          {booking.status === "ready_for_pickup" ? "View" : "Unavailable"}
        </button>
      ),
    },
  ];

  return (
    <PortalPageState {...portal}>
      <div className="customer-portal">
        <PageHeader
          title="Service History"
          subtitle="View completed and cancelled service records for your vehicles."
          action={<LiveUpdateNote lastUpdated={portal.lastUpdated} />}
        />
        {invoiceError && (
          <p className="cp-inline-error" role="alert">
            {invoiceError}
          </p>
        )}
        <BookingTable rows={historyRows} actionColumns={actionColumns} />
        {selectedBooking && (
          <Suspense fallback={<Skeleton label="Loading results" />}>
            <BookingInspectionResultsModal
              booking={selectedBooking}
              showCustomerInvoice
              customerInvoice={
                invoicesByBooking.get(String(selectedBooking.id)) ?? null
              }
              customerInvoiceLoading={invoiceLoading}
              onClose={() => setSelectedBooking(null)}
            />
          </Suspense>
        )}
      </div>
    </PortalPageState>
  );
}
