import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import {
  BookingTable,
  PageHeader,
  PortalPageState,
} from "../components/portal/PortalUi.jsx";
import { listMyInvoices } from "../services/invoiceService.js";
import { listBookings } from "../services/bookingService.js";
import { useSessionUser } from "../services/session.js";
import { sameData, usePolling } from "../hooks/usePolling.js";
import LiveUpdateNote from "../components/LiveUpdateNote.jsx";
import "../styles/Bookings.css";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

export default function CustomerHistory() {
  const user = useSessionUser();
  const customerId = user?.id ?? user?.userId;
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [invoiceLoading, setInvoiceLoading] = useState(true);
  const [invoiceError, setInvoiceError] = useState("");
  const [invoicesLoaded, setInvoicesLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    listBookings({ customerId, status: "ready_for_pickup,cancelled", page, size: LIST_PAGE_SIZE })
      .then((data) => { if (active) setResult(data); })
      .catch((failure) => { if (active) setError(failure.message || "Unable to load service history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [customerId, page, retry]);

  const lastUpdated = usePolling(async () => {
    const data = await listBookings({ customerId, status: "ready_for_pickup,cancelled", page, size: LIST_PAGE_SIZE });
    setResult((current) => sameData(current, data) ? current : data);
  }, { interval: 30_000, enabled: !loading && !error });

  useEffect(() => {
    if (!selectedBooking || invoicesLoaded) return undefined;
    let active = true;
    listMyInvoices()
      .then((rows) => {
        if (active) { setInvoices(rows); setInvoicesLoaded(true); }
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
  }, [selectedBooking, invoicesLoaded]);

  const invoicesByBooking = useMemo(
    () =>
      new Map(invoices.map((invoice) => [String(invoice.bookingId), invoice])),
    [invoices],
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
    <PortalPageState loading={loading && !result} error={error} onRetry={() => setRetry((value) => value + 1)}>
      <div className="customer-portal">
        <PageHeader
          title="Service History"
          subtitle="View completed and cancelled service records for your vehicles."
          action={<LiveUpdateNote lastUpdated={lastUpdated} />}
        />
        {invoiceError && (
          <p className="cp-inline-error" role="alert">
            {invoiceError}
          </p>
        )}
        <BookingTable rows={result?.content ?? []} actionColumns={actionColumns} pageSize={0} />
        <ListPagination page={page + 1} total={result?.totalElements ?? 0} onPageChange={(next) => setPage(next - 1)} />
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
