import { lazy, Suspense, useEffect, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import { BookingTable, PageHeader, PortalPageState } from "../components/portal/PortalUi.jsx";
import PortalSearch from "../components/portal/PortalSearch.jsx";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { listBookings } from "../services/bookingService.js";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

export default function ManagerHistory() {
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [search, setSearch] = useState("");
  const query = useDebouncedValue(search.trim());
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    listBookings({ status: "completed,cancelled", query, page, size: LIST_PAGE_SIZE })
      .then((data) => { if (active) setResult(data); })
      .catch((failure) => { if (active) setError(failure.message || "Unable to load service history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, page, retry]);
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

  return <PortalPageState loading={loading && !result} error={error} onRetry={() => setRetry((value) => value + 1)}><div className="customer-portal">
    <PageHeader title="Service History" subtitle="View completed and cancelled service records across all customers." />
    <PortalSearch label="Search service history" placeholder="Booking ref, vehicle, or service" value={search} onChange={(value) => { setSearch(value); setPage(0); }} />
    <BookingTable rows={result?.content ?? []} actionColumns={actionColumns} pageSize={0} />
    <ListPagination page={page + 1} total={result?.totalElements ?? 0} onPageChange={(next) => setPage(next - 1)} />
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
