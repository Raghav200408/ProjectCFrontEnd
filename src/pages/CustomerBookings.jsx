import { BookingActions } from "../components/portal/PortalUi.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { confirmAction, notify } from "../components/AppFeedback.jsx";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FaPlus } from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import AddBookingModal from "../components/AddBookingModal.jsx";
import AssignTechnicianModal from "../components/AssignTechnicianModal.jsx";
import BookingDetailsModal from "../components/BookingDetailsModal.jsx";
import RescheduleBookingModal from "../components/RescheduleBookingModal.jsx";
import { cancelBooking, confirmBooking, listBookings, searchBookings } from "../services/bookingService.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useSessionUser } from "../services/session.js";
import "../styles/Bookings.css";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import LiveUpdateNote from "../components/LiveUpdateNote.jsx";
import { sameData, usePolling } from "../hooks/usePolling.js";
import { bookingColumnMinWidths, bookingHeaders } from "../components/portal/bookingGridColumns.js";
import { customerBookingStatusLabel } from "../utils/bookingStatus.js";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

const customerBookingHeaders = bookingHeaders.filter((header) =>
  header !== "Customer" && header !== "Technician");
const customerBookingColumnMinWidths = Object.fromEntries(
  customerBookingHeaders.map((header) => [header, bookingColumnMinWidths[header]]));
const inServiceStatuses = ["assigned", "in_progress", "paused", "waiting_for_parts", "all_parts_arrived"];

function CustomerBookings() {
  const user = useSessionUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const isCustomer = true;
  const customerId = isCustomer ? (user.id ?? user.userId) : undefined;
  const [status, setStatus] = useState(() => searchParams.get("status") ?? "");
  const [dateView, setDateView] = useState(() => searchParams.get("dateView") ?? "");
  const [query, setQuery] = useState(() => searchParams.get("query") ?? "");
  const searchTerm = useDebouncedValue(query.trim());
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setStatus(searchParams.get("status") ?? "");
    setDateView(searchParams.get("dateView") ?? "");
    setQuery(searchParams.get("query") ?? "");
    setPage(0);
  }, [searchParams]);
  const changeFilter = (nextStatus) => {
    const next = new URLSearchParams(searchParams);
    if (nextStatus) next.set("status", nextStatus);
    else next.delete("status");
    if (query.trim()) next.set("query", query.trim());
    else next.delete("query");
    setSearchParams(next);
  };
  const [adding, setAdding] = useState(false);
  const [assigningBooking, setAssigningBooking] = useState(null);
  const [detailsBookingId, setDetailsBookingId] = useState(null);
  const [resultBooking, setResultBooking] = useState(null);
  const [progressBooking, setProgressBooking] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);
  const [success, setSuccess] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const confirmationInFlight = useRef(false);

  useEffect(() => { if (success) notify(success, "success"); }, [success]);
  useEffect(() => { if (actionError) notify(actionError, "error"); }, [actionError]);

  const handleStatusAction = async (booking, action) => {
    if (confirmationInFlight.current) return;
    const reason = action === "cancel" ? await confirmAction(`Cancel booking ${booking.bookingReference}?`, { confirmLabel: "Cancel booking", requireReason: true }) : null;
    if (action === "cancel" && !reason) return;
    confirmationInFlight.current = true;
    setConfirmingId(booking.id);
    setActionError("");
    setSuccess("");
    try {
      const bookingIds = booking.bookingIds ?? [booking.id];
      await (action === "cancel" ? cancelBooking(bookingIds, reason) : confirmBooking(bookingIds));
      setSuccess(`Booking ${booking.bookingReference} ${action === "cancel" ? "cancelled" : "confirmed"} successfully.`);
      setLoading(true);
      // A pending row disappears after confirmation; restart pagination to avoid an empty last page.
      setPage(0);
      setRetry((value) => value + 1);
    } catch (failure) {
      setActionError(failure.message || "Unable to update booking. Please try again.");
    } finally {
      confirmationInFlight.current = false;
      setConfirmingId(null);
    }
  };

  const renderStatus = (booking) => (
    <div>
      <span className={`booking-status booking-status--${booking.status}`}>
        {customerBookingStatusLabel(booking.status)}
      </span>
      {booking.status === "cancelled" && <small className="booking-rescheduled-note">
        Cancelled by {booking.cancelledBy || "unknown"}{booking.cancellationReason ? ` · ${booking.cancellationReason}` : " · Reason unavailable"}
      </small>}
      {booking.rescheduledAt && <small className="booking-rescheduled-note">Rescheduled appointment</small>}
    </div>
  );

  const renderResultAction = (booking) => (
    (["completed", "ready_for_pickup", "in_progress", "paused", "waiting_for_parts", "all_parts_arrived"].includes(booking.status)) &&
    <button type="button" className="booking-view-result-button"
      onClick={() => booking.status === "ready_for_pickup" ? setResultBooking(booking) : setProgressBooking(booking)}>
      {booking.status === "ready_for_pickup" ? "View Result" : "View Progress"}
    </button>
  );

  const renderBookingActions = (booking) => (
    <BookingActions reference={booking.bookingReference}
      disabled={confirmingId !== null} updating={confirmingId === booking.id}
      available={{
        view: true,
        ...(!isCustomer && {
          confirm: booking.status === "requested",
          assign: booking.status === "confirmed" && booking.technicians?.length === 0,
        }),
        reschedule: ["requested", "confirmed", "assigned"].includes(booking.status),
        cancel: ![...inServiceStatuses, "completed", "ready_for_pickup", "cancelled", "rejected"].includes(booking.status),
      }}
      disabledReasons={inServiceStatuses.includes(booking.status)
        ? { cancel: "A technician is assigned. Contact the manager to request cancellation." } : {}}
      onAction={(action) => {
        if (action === "view") setDetailsBookingId(booking.id);
        else if (action === "reschedule") { setSuccess(""); setActionError(""); setRescheduling(booking); }
        else if (action === "assign") {
          setActionError(""); setSuccess(""); setAssigningBooking(booking);
        } else if (action) handleStatusAction(booking, action);
      }} />
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    searchBookings({ status, dateView, customerId, page, query: searchTerm })
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch((failure) => {
        if (!cancelled) setError(failure.message || "Unable to load bookings.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, dateView, customerId, page, retry, searchTerm]);

  // Live updates: reload the same page quietly (no "Loading…"), so technician changes appear by themselves.
  const lastUpdated = usePolling(async () => {
    const data = await listBookings({ status, dateView, customerId, page });
    setResult((current) => (sameData(current, data) ? current : data));
  }, { interval: 30_000, enabled: !loading && !error && !query });

  return (
    <section className="bookings-page" aria-labelledby="bookings-heading">
      <div className="bookings-header">
        <div className="form-heading">
        <h2 id="bookings-heading">{isCustomer ? "My Bookings" : "Bookings"}</h2>
        <p>{isCustomer ? "Track your service requests and appointment details." : "View customer service requests and appointment details."}</p>
        <LiveUpdateNote lastUpdated={lastUpdated} />
        </div>
        {!isCustomer && <button type="button" className="bookings-add-button" onClick={() => { setSuccess(""); setAdding(true); }}>
          <FaPlus aria-hidden="true" /> Add Booking
        </button>}
      </div>

      {rescheduling && <RescheduleBookingModal booking={rescheduling} onClose={() => setRescheduling(null)} onRescheduled={() => {
        setSuccess(`Booking ${rescheduling.bookingReference} rescheduled successfully.`);
        setRescheduling(null); setLoading(true); setPage(0); setRetry((value) => value + 1);
      }} />}
      {detailsBookingId !== null && <BookingDetailsModal bookingId={detailsBookingId} customerStatus onClose={() => setDetailsBookingId(null)} />}
      {resultBooking && (
        <Suspense fallback={<p role="status">Opening inspection results…</p>}>
          <BookingInspectionResultsModal booking={resultBooking} onClose={() => setResultBooking(null)} />
        </Suspense>
      )}
      {progressBooking && <Suspense fallback={<p role="status">Opening booking progress…</p>}>
        <BookingInspectionResultsModal booking={progressBooking} initialTab="progress" showProgress customerProgressOnly
          onClose={() => setProgressBooking(null)} />
      </Suspense>}
      {!isCustomer && assigningBooking && <AssignTechnicianModal booking={assigningBooking}
        managerUserId={user.userId ?? user.id}
        onClose={() => setAssigningBooking(null)} onAssigned={() => {
          setSuccess(`Technician assigned to booking ${assigningBooking.bookingReference}.`);
          setAssigningBooking(null);
          setStatus("");
          setPage(0);
          setLoading(true);
          setRetry((value) => value + 1);
        }} />}
      {!isCustomer && adding && <AddBookingModal onClose={() => setAdding(false)} onCreated={(booking) => {
        setAdding(false);
        setSuccess(`Booking ${booking.bookingReference} created successfully.`);
        setStatus("");
        setPage(0);
        setRetry((value) => value + 1);
      }} />}
      <div className="bookings-card">
        <div className="booking-filters">
          <input type="search" maxLength={100} aria-label="Search bookings" placeholder="Search reference, vehicle or service" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
          <select aria-label="Filter booking status" value={status} onChange={(event) => changeFilter(event.target.value)}>
            <option value="">All bookings</option>
            <option value="requested">Awaiting confirmation</option>
            <option value="confirmed">Confirmed</option>
            <option value="in_progress,paused,waiting_for_parts,all_parts_arrived,assigned">In service</option>
            <option value="completed">Final review in progress</option>
            <option value="ready_for_pickup">Ready for pickup</option>
            <option value="cancelled,rejected">Cancelled or declined</option>
            <option value="rescheduled">Rescheduled</option>
          </select>
          <select aria-label="Filter booking date" value={dateView} onChange={(event) => {
            const nextView = event.target.value;
            const next = new URLSearchParams(searchParams);
            if (nextView) next.set("dateView", nextView);
            else next.delete("dateView");
            if (query.trim()) next.set("query", query.trim());
            else next.delete("query");
            setSearchParams(next);
          }}>
            <option value="">Any date</option>
            <option value="today">Today</option>
            <option value="upcoming">Upcoming</option>
            <option value="overdue">Past</option>
          </select>
        </div>

        {loading ? (
          <Skeleton label="Loading bookings" />
        ) : error ? (
          <div className="bookings-feedback" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        ) : !result?.content.length ? (
          <div className="bookings-feedback" role="status">
            No bookings found for this status.
          </div>
        ) : (
          <>
            <div className="bookings-table-wrap bookings-desktop">
              <ReusableAgGrid
                pageSize={0}
                label={isCustomer ? "Your service bookings" : "Customer bookings"}
                captionClassName="bookings-table-caption"
                className="bookings-table bookings-grid"
                headers={customerBookingHeaders}
                columnMinWidths={customerBookingColumnMinWidths}
                rows={result.content.map((booking) => ({
                      id: booking.id,
                      cells: [
                        <div key="cell-0" className="booking-reference">{booking.bookingReference}</div>,
                        booking.scheduledAt ? (
                          new Date(booking.scheduledAt).toLocaleString(
                            "en-IN",
                            {
                              dateStyle: "medium",
                              timeStyle: "short",
                            },
                          )
                        ) : (
                          <>
                            {booking.preferredDate}
                            <small>
                              Preferred:{" "}
                              {booking.preferredTime?.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase())}
                            </small>
                          </>
                        ),
                        booking.vehicle ? (
                          <>
                            {booking.vehicle.make} {booking.vehicle.model}
                            <small>{booking.vehicle.registrationNumber}</small>
                          </>
                        ) : (
                          `Vehicle #${booking.vehicleId}`
                        ),
                        <div key="cell-4">{booking.services?.length
                          ? booking.services.map((service) => service.name).join(", ")
                          : booking.service?.name ??
                            (booking.serviceCatalogId != null
                              ? `Package #${booking.serviceCatalogId}`
                              : `Service #${booking.serviceId}`)}
                        {booking.bookingIds?.length > 1 && (
                          <small>{booking.bookingIds.length} services in this booking</small>
                        )}</div>,
                        <div key="cell-5">{renderStatus(booking)}</div>,
                        <div key="cell-7">{renderResultAction(booking)}</div>,
                        <div key="cell-8">{renderBookingActions(booking)}</div>,
                      ],
                    }))}
              />
            </div>
            <section className="bookings-mobile" aria-label="Your service bookings">
              <h3>Your service bookings</h3>
              {result.content.map((booking) => (
                <article className="booking-mobile-card" key={booking.id}>
                  <header>
                    <span className="booking-mobile-label">Booking reference</span>
                    <strong className="booking-reference">{booking.bookingReference}</strong>
                    {renderStatus(booking)}
                  </header>
                  <dl>
                    <div><dt>Date &amp; time</dt><dd>{booking.scheduledAt
                      ? new Date(booking.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                      : <>{booking.preferredDate}<small>Preferred: {booking.preferredTime?.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase())}</small></>}
                    </dd></div>
                    <div><dt>Vehicle</dt><dd>{booking.vehicle
                      ? <>{booking.vehicle.make} {booking.vehicle.model}<small>{booking.vehicle.registrationNumber}</small></>
                      : `Vehicle #${booking.vehicleId}`}</dd></div>
                    <div><dt>Service</dt><dd>{booking.services?.length
                      ? booking.services.map((service) => service.name).join(", ")
                      : booking.service?.name ?? (booking.serviceCatalogId != null ? `Package #${booking.serviceCatalogId}` : `Service #${booking.serviceId}`)}
                      {booking.bookingIds?.length > 1 && <small>{booking.bookingIds.length} services in this booking</small>}
                    </dd></div>
                  </dl>
                  <footer>{renderBookingActions(booking)}{renderResultAction(booking)}</footer>
                </article>
              ))}
            </section>
            <div className="bookings-pagination">
              <span>
                Showing {page * 20 + 1}–{page * 20 + result.content.length} of{" "}
                {result.totalElements} bookings
              </span>
              <div>
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page + 1} of {result.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= result.totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default CustomerBookings;
