import { BookingActions } from "../components/portal/PortalUi.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { confirmAction, notify } from "../components/AppFeedback.jsx";
import PopupFormHeader from "../components/PopupFormHeader.jsx";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FaPlus, FaSyncAlt } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import AddBookingModal from "../components/AddBookingModal.jsx";
import AssignTechnicianModal from "../components/AssignTechnicianModal.jsx";
import BookingDetailsModal from "../components/BookingDetailsModal.jsx";
import ServiceLocation from "../components/location/ServiceLocation.jsx";
import RescheduleBookingModal from "../components/RescheduleBookingModal.jsx";
import {
  cancelBooking,
  confirmBooking,
  addServiceToBooking,
  loadBookingOptions,
  searchBookings,
  markBookingReadyForPickup,
} from "../services/bookingService.js";
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useSessionUser } from "../services/session.js";
import "../styles/Bookings.css";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import { bookingColumnMinWidths } from "../components/portal/bookingGridColumns.js";
import { bookingStatusLabel, bookingStatusTabs } from "../utils/bookingStatus.js";

const managerBookingColumnMinWidths = {
  ...Object.fromEntries(Object.entries(bookingColumnMinWidths).flatMap(([name, width]) =>
    name === "Customer" ? [[name, width], ["Contact Number", 120]] : [[name, width]])),
};

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

function ManagerBookings() {
  const user = useSessionUser();
  const isCustomer = false;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const customerId = isCustomer ? (user.id ?? user.userId) : undefined;
  const [status, setStatus] = useState(() => searchParams.get("status") ?? "");
  const [query, setQuery] = useState(() => searchParams.get("query") ?? "");
  const [dateView, setDateView] = useState(() => searchParams.get("dateView") ?? "");
  const searchTerm = useDebouncedValue(query.trim());
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [adding, setAdding] = useState(false);
  const [assigningBooking, setAssigningBooking] = useState(null);
  const [addServiceBooking, setAddServiceBooking] = useState(null);
  const [reassigning, setReassigning] = useState(false);
  const [detailsBookingId, setDetailsBookingId] = useState(null);
  const [resultBooking, setResultBooking] = useState(null);
  const [progressBooking, setProgressBooking] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);
  const [success, setSuccess] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const confirmationInFlight = useRef(false);

  useEffect(() => {
    setStatus(searchParams.get("status") ?? "");
    setDateView(searchParams.get("dateView") ?? "");
    setQuery(searchParams.get("query") ?? "");
    setPage(0);
  }, [searchParams]);

  const changeFilter = (nextStatus) => {
    setStatus(nextStatus);
    setPage(0);
    const next = new URLSearchParams(searchParams);
    if (nextStatus) next.set("status", nextStatus);
    else next.delete("status");
    setSearchParams(next);
  };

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
      await (action === "cancel"
        ? cancelBooking(bookingIds, reason)
        : action === "ready-for-pickup"
          ? Promise.all(bookingIds.map(markBookingReadyForPickup))
          : confirmBooking(bookingIds));
      setSuccess(
        `Booking ${booking.bookingReference} ${action === "cancel" ? "cancelled" : action === "ready-for-pickup" ? "marked ready for pickup" : "confirmed"} successfully.`,
      );
      setLoading(true);
      // A pending row disappears after confirmation; restart pagination to avoid an empty last page.
      setPage(0);
      setRetry((value) => value + 1);
    } catch (failure) {
      setActionError(
        failure.message || "Unable to update booking. Please try again.",
      );
    } finally {
      confirmationInFlight.current = false;
      setConfirmingId(null);
    }
  };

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

  return (
    <section className="bookings-page" aria-labelledby="bookings-heading">
      <div className="bookings-header">
        <div className="form-heading">
          <h2 id="bookings-heading">
            {isCustomer ? "My Bookings" : "Bookings"}
          </h2>
          <p>
            {isCustomer
              ? "Track your service requests and appointment details."
              : "View customer service requests and appointment details."}
          </p>
        </div>
        <div className="bookings-header-actions">
          <button
            type="button"
            className="bookings-refresh-button"
            disabled={loading}
            onClick={() => setRetry((value) => value + 1)}
          >
            <FaSyncAlt aria-hidden="true" /> {loading ? "Refreshing…" : "Refresh"}
          </button>
          {!isCustomer && (
          <button
            type="button"
            className="bookings-add-button"
            onClick={() => {
              setSuccess("");
              setAdding(true);
            }}
          >
            <FaPlus aria-hidden="true" /> Add Booking
          </button>
          )}
        </div>
      </div>

      {rescheduling && (
        <RescheduleBookingModal
          booking={rescheduling}
          onClose={() => setRescheduling(null)}
          onRescheduled={() => {
            setSuccess(
              `Booking ${rescheduling.bookingReference} rescheduled successfully.`,
            );
            setRescheduling(null);
            setLoading(true);
            setPage(0);
            setRetry((value) => value + 1);
          }}
        />
      )}
      {detailsBookingId !== null && (
        <BookingDetailsModal
          bookingId={detailsBookingId}
          onClose={() => setDetailsBookingId(null)}
        />
      )}
      {addServiceBooking && <AddServiceModal booking={addServiceBooking} onClose={() => setAddServiceBooking(null)} onSaved={() => { setAddServiceBooking(null); setSuccess("Service added and booking confirmed."); setRetry((value) => value + 1); }} />}
      {resultBooking && (
        <Suspense fallback={<p role="status">Opening inspection results…</p>}>
          <BookingInspectionResultsModal
            booking={resultBooking}
            canAddParts
            canEditResults
            onConfirmReadyForPickup={async (booking) => {
              await markBookingReadyForPickup(booking.id);
              setResultBooking(null);
              setSuccess(`Booking ${booking.bookingReference} is ready for pickup. The customer can now view the results.`);
              setRetry((value) => value + 1);
            }}
            onPartStatusChanged={() => { setStatus(""); setRetry((value) => value + 1); }}
            onPartsAdded={() => {
              setStatus("waiting_for_parts");
              setPage(0);
              setLoading(true);
              setRetry((value) => value + 1);
            }}
            onClose={() => setResultBooking(null)}
          />
        </Suspense>
      )}
      {progressBooking && <Suspense fallback={<p role="status">Opening booking progress…</p>}>
        <BookingInspectionResultsModal booking={progressBooking} initialTab="progress" showProgress
          canAddParts canEditResults showManagerInvoice
          onPartStatusChanged={() => { setStatus(""); setRetry((value) => value + 1); }}
          onPartsAdded={() => {
            setStatus("waiting_for_parts");
            setPage(0);
            setLoading(true);
            setRetry((value) => value + 1);
          }}
          onClose={() => setProgressBooking(null)} />
      </Suspense>}
      {!isCustomer && assigningBooking && (
        <AssignTechnicianModal
          booking={assigningBooking}
          reassign={reassigning}
          managerUserId={user.userId ?? user.id}
          onClose={() => setAssigningBooking(null)}
          onAssigned={() => {
            setSuccess(
              `Technician ${reassigning ? "reassigned" : "assigned"} for booking ${assigningBooking.bookingReference}.`,
            );
            setAssigningBooking(null);
            setStatus("");
            setPage(0);
            setLoading(true);
            setRetry((value) => value + 1);
          }}
        />
      )}
      {!isCustomer && adding && (
        <AddBookingModal
          onClose={() => setAdding(false)}
          onCreated={(booking) => {
            setAdding(false);
            setSuccess(
              `Booking ${booking.bookingReference} created successfully.`,
            );
            setStatus("");
            setPage(0);
            setRetry((value) => value + 1);
          }}
        />
      )}
      <div className="bookings-card">
        <div className="booking-filters">
          <input type="search" maxLength={100} aria-label="Search bookings" placeholder="Search reference, customer, vehicle or service" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
          <select aria-label="Filter booking status" value={status} onChange={(event) => changeFilter(event.target.value)}>
            <option value="">All bookings</option>
            <option value="requested">Awaiting confirmation</option>
            <option value="confirmed">Confirmed</option>
            <option value="in_progress,paused,waiting_for_parts,all_parts_arrived,assigned">In service</option>
            <option value="completed">Manager review</option>
            <option value="ready_for_pickup">Ready for pickup</option>
            <option value="cancelled,rejected">Cancelled or declined</option>
          </select>
          <select aria-label="Filter booking date" value={dateView} onChange={(event) => {
            const nextView = event.target.value;
            setDateView(nextView);
            setPage(0);
            const next = new URLSearchParams(searchParams);
            if (nextView) next.set("dateView", nextView);
            else next.delete("dateView");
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
            <div className="bookings-table-wrap">
              <ReusableAgGrid
                pageSize={0}
                label={isCustomer ? "Your service bookings" : "Customer bookings"}
                captionClassName="bookings-table-caption"
                className="bookings-table bookings-grid"
                headers={Object.keys(managerBookingColumnMinWidths)}
                columnMinWidths={managerBookingColumnMinWidths}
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
                        <div key="cell-2" className="booking-customer-cell">
                          {booking.customer
                            ? [
                                booking.customer.firstName,
                                booking.customer.lastName,
                              ]
                                .filter(Boolean)
                                .join(" ")
                            : `Customer #${booking.customerId}`}
                          {booking.serviceAddress && (
                            <small><ServiceLocation location={booking} compact /></small>
                          )}
                        </div>,
                        <div key="cell-contact">{booking.customer?.phone || "—"}</div>,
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
                        <div key="cell-5"><span
                          className={`booking-status booking-status--${booking.status}`}
                        >
                          {bookingStatusLabel(booking.status)}
                        </span>{booking.status === "cancelled" && <small className="booking-rescheduled-note">Cancelled by {booking.cancelledBy || "unknown"}{booking.cancellationReason ? ` · ${booking.cancellationReason}` : " · Reason unavailable"}</small>}{booking.rescheduledAt && <small className="booking-rescheduled-note">Rescheduled appointment</small>}{booking.status === "paused" && booking.pauseReason && (
                          <small className="booking-pause-reason">Reason: {booking.pauseReason}</small>
                        )}</div>,
                        booking.technicians === null
                          ? "Unavailable"
                          : booking.technicians.length
                            ? booking.technicians.join(", ")
                            : "Unassigned",
                        <div key="cell-7" className="booking-result-actions">{booking.currentTechnicians?.some((technician) => String(technician.userId) === String(user.userId ?? user.id))
                          && !["completed", "ready_for_pickup", "cancelled", "rejected"].includes(booking.status)
                          && <button type="button" className="booking-view-result-button" onClick={() => navigate(`/manager-jobs/${booking.id}`)}>Work on Job</button>}
                        {(["completed", "ready_for_pickup"].includes(booking.status)
                          || ["in_progress", "paused", "waiting_for_parts", "all_parts_arrived"].includes(booking.status)) && <button
                          type="button"
                          className="booking-view-result-button"
                          onClick={() => ["completed", "ready_for_pickup"].includes(booking.status)
                            ? setResultBooking(booking) : setProgressBooking(booking)}
                        >
                          {["completed", "ready_for_pickup"].includes(booking.status) ? "View Result" : "View Progress"}
                        </button>}</div>,
                        <div key="cell-8"><BookingActions
                          reference={booking.bookingReference}
                          disabled={confirmingId !== null}
                          updating={confirmingId === booking.id}
                          available={{
                            view: true,
                            ...(!isCustomer && {
                              "add-service": booking.status === "completed",
                              confirm: booking.status === "requested",
                              assign: ["confirmed", "all_parts_arrived"].includes(booking.status) && booking.currentTechnicians?.length === 0,
                              reassign: !!booking.currentTechnicians?.length &&
                                !["completed", "ready_for_pickup", "cancelled", "rejected"].includes(booking.status),
                            }),
                            reschedule: ["requested", "confirmed", "assigned"].includes(booking.status),
                            cancel: !["completed", "ready_for_pickup", "cancelled", "rejected"].includes(booking.status),
                          }}
                          onAction={(action) => {
                            if (action === "view")
                              setDetailsBookingId(booking.id);
                            else if (action === "add-service")
                              setAddServiceBooking(booking);
                            else if (action === "reschedule") {
                              setSuccess("");
                              setActionError("");
                              setRescheduling(booking);
                            } else if (
                              action === "assign" ||
                              action === "reassign"
                            ) {
                              setActionError("");
                              setSuccess("");
                              setReassigning(action === "reassign");
                              setAssigningBooking(booking);
                            } else if (action)
                              handleStatusAction(booking, action);
                          }} /></div>,
                      ],
                    }))}
              />
            </div>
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

function AddServiceModal({ booking, onClose, onSaved }) {
  const dialog = useRef(null);
  const [options, setOptions] = useState(null);
  const [selection, setSelection] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    Promise.all([
      loadBookingOptions("/api/serviceCatalogs?status=active"),
      loadBookingOptions("/api/services?status=active&individuallyBookable=true"),
    ]).then(([packages, services]) => setOptions({ packages, services: services.filter((item) => item.catalogStatus === "active") }))
      .catch((failure) => setError(failure.message || "Unable to load services."));
  }, []);
  const submit = async (event) => {
    event.preventDefault();
    const [type, id] = selection.split(":");
    if (!id) return setError("Select a service or package.");
    setSaving(true); setError("");
    try {
      await addServiceToBooking(booking.id, type === "package" ? { serviceCatalogId: Number(id) } : { serviceId: Number(id) });
      onSaved();
    } catch (failure) { setError(failure.message || "Unable to add service."); setSaving(false); }
  };
  return <dialog ref={dialog} className="booking-modal" closedby="any"
    onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}>
    <PopupFormHeader title="Add New Service" subtitle={booking.bookingReference} onClose={onClose} />
    {error && <div className="booking-form-error">{error}</div>}
    {!options ? <Skeleton variant="form" rows={2} label="Loading services" /> : <form onSubmit={submit}><label className="booking-form-wide"><span>Service or package<span className="required-mark" aria-hidden="true">*</span></span><select value={selection} onChange={(event) => setSelection(event.target.value)} required><option value="">Select service or package</option><optgroup label="Packages">{options.packages.map((item) => <option key={item.id} value={`package:${item.id}`}>{item.name}</option>)}</optgroup><optgroup label="Individual services">{options.services.map((item) => <option key={item.id} value={`service:${item.id}`}>{item.name}</option>)}</optgroup></select></label><div className="booking-modal-actions"><button type="button" onClick={onClose}>Cancel</button><button type="submit" className="bookings-add-button" disabled={saving}>{saving ? "Adding…" : "Add service"}</button></div></form>}
  </dialog>;
}

export default ManagerBookings;
