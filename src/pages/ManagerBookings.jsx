import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FaPlus } from "react-icons/fa";
import AddBookingModal from "../components/AddBookingModal.jsx";
import AssignTechnicianModal from "../components/AssignTechnicianModal.jsx";
import BookingDetailsModal from "../components/BookingDetailsModal.jsx";
import RescheduleBookingModal from "../components/RescheduleBookingModal.jsx";
import {
  cancelBooking,
  confirmBooking,
  listBookings,
} from "../services/bookingService.js";
import { useSessionUser } from "../services/session.js";
import "../styles/Bookings.css";

const BookingInspectionResultsModal = lazy(
  () => import("../components/BookingInspectionResultsModal.jsx"),
);

const TABS = [
  { label: "All", status: "" },
  { label: "Pending", status: "requested" },
  { label: "Confirmed", status: "confirmed" },
  { label: "Waiting for Parts", status: "waiting_for_parts" },
  { label: "Rescheduled", status: "rescheduled" },
  { label: "Cancelled", status: "cancelled" },
];

const statusLabel = (status) =>
  status === "requested"
    ? "Pending"
    : status === "waiting_for_parts"
      ? "Waiting for Parts"
      : status?.replaceAll("_", " ");

function ManagerBookings() {
  const user = useSessionUser();
  const isCustomer = false;
  const isManager = true;
  const customerId = isCustomer ? (user.id ?? user.userId) : undefined;
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [adding, setAdding] = useState(false);
  const [assigningBooking, setAssigningBooking] = useState(null);
  const [reassigning, setReassigning] = useState(false);
  const [detailsBookingId, setDetailsBookingId] = useState(null);
  const [resultBooking, setResultBooking] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);
  const [success, setSuccess] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const confirmationInFlight = useRef(false);

  const handleStatusAction = async (booking, action) => {
    if (confirmationInFlight.current) return;
    if (
      action === "cancel" &&
      !window.confirm(`Cancel booking ${booking.bookingReference}?`)
    )
      return;
    confirmationInFlight.current = true;
    setConfirmingId(booking.id);
    setActionError("");
    setSuccess("");
    try {
      const bookingIds = booking.bookingIds ?? [booking.id];
      await (action === "cancel"
        ? cancelBooking(bookingIds)
        : confirmBooking(bookingIds));
      setSuccess(
        `Booking ${booking.bookingReference} ${action === "cancel" ? "cancelled" : "confirmed"} successfully.`,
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
    listBookings({ status, customerId, page })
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
  }, [status, customerId, page, retry]);

  useEffect(() => {
    const refresh = () => setRetry((value) => value + 1);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 15000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, []);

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

      {success && (
        <p className="booking-success" role="status">
          {success}
        </p>
      )}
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
      {resultBooking && (
        <Suspense fallback={<p role="status">Opening inspection results…</p>}>
          <BookingInspectionResultsModal
            booking={resultBooking}
            canAddParts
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
      {actionError && (
        <p className="booking-form-error" role="alert">
          {actionError}
        </p>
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
        <div className="bookings-tabs" aria-label="Filter bookings by status">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              className={status === tab.status ? "is-active" : ""}
              aria-pressed={status === tab.status}
              disabled={tab.unavailable}
              title={
                tab.unavailable
                  ? "Rescheduled bookings are not supported by the backend yet."
                  : undefined
              }
              onClick={() => {
                setStatus(tab.status);
                setPage(0);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bookings-feedback" role="status">
            Loading bookings…
          </div>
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
              <table className="bookings-table">
                <caption className="bookings-table-caption">
                  {isCustomer ? "Your service bookings" : "Customer bookings"}
                </caption>
                <thead>
                  <tr>
                    {[
                      "Booking Ref",
                      "Date & Time",
                      "Customer",
                      "Vehicle",
                      "Service",
                      "Status",
                      "Technician",
                      ...(isManager ? ["View Result"] : []),
                      "Actions",
                    ].map((heading) => (
                      <th key={heading} scope="col">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((booking) => (
                    <tr key={booking.id}>
                      <td className="booking-reference">
                        {booking.bookingReference}
                      </td>
                      <td>
                        {booking.scheduledAt ? (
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
                              {booking.preferredTime?.replaceAll("_", " ")}
                            </small>
                          </>
                        )}
                      </td>
                      <td>
                        {booking.customer
                          ? [
                              booking.customer.firstName,
                              booking.customer.lastName,
                            ]
                              .filter(Boolean)
                              .join(" ")
                          : `Customer #${booking.customerId}`}
                      </td>
                      <td>
                        {booking.vehicle ? (
                          <>
                            {booking.vehicle.make} {booking.vehicle.model}
                            <small>{booking.vehicle.registrationNumber}</small>
                          </>
                        ) : (
                          `Vehicle #${booking.vehicleId}`
                        )}
                      </td>
                      <td>
                        {booking.services?.length
                          ? booking.services.map((service) => service.name).join(", ")
                          : booking.service?.name ??
                            (booking.serviceCatalogId != null
                              ? `Package #${booking.serviceCatalogId}`
                              : `Service #${booking.serviceId}`)}
                        {booking.bookingIds?.length > 1 && (
                          <small>{booking.bookingIds.length} services in this booking</small>
                        )}
                      </td>
                      <td>
                        <span
                          className={`booking-status booking-status--${booking.status}`}
                        >
                          {statusLabel(booking.status)}
                        </span>
                      </td>
                      <td>
                        {booking.technicians === null
                          ? "Unavailable"
                          : booking.technicians.length
                            ? booking.technicians.join(", ")
                            : "Unassigned"}
                      </td>
                      {isManager && (
                        <td>
                          <button
                            type="button"
                            className="booking-view-result-button"
                            disabled={
                              !booking.completedTechnicianProfileIds?.length
                            }
                            onClick={() => setResultBooking(booking)}
                          >
                            View Result
                          </button>
                        </td>
                      )}
                      <td>
                        <select
                          className="booking-action-select"
                          value=""
                          aria-label={`Actions for booking ${booking.bookingReference}`}
                          disabled={confirmingId !== null}
                          onChange={(event) => {
                            const action = event.target.value;
                            if (action === "view")
                              setDetailsBookingId(booking.id);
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
                          }}
                        >
                          <option value="" disabled>
                            {confirmingId === booking.id
                              ? "Updating…"
                              : "Actions"}
                          </option>
                          {!isCustomer && (
                            <option
                              value="confirm"
                              disabled={booking.status !== "requested"}
                            >
                              Confirm
                            </option>
                          )}
                          {!isCustomer && (
                            <option
                              value="assign"
                              disabled={
                                booking.status !== "confirmed" ||
                                booking.technicians?.length !== 0
                              }
                            >
                              Assign Technician
                            </option>
                          )}
                          {!isCustomer && (
                            <option
                              value="reassign"
                              disabled={
                                !booking.currentTechnicians?.length ||
                                ["completed", "cancelled", "rejected"].includes(
                                  booking.status,
                                )
                              }
                            >
                              Reassign Technician
                            </option>
                          )}
                          <option value="view">View Details</option>
                          <option
                            value="reschedule"
                            disabled={
                              !["requested", "confirmed", "assigned"].includes(
                                booking.status,
                              )
                            }
                          >
                            Reschedule
                          </option>
                          <option
                            value="cancel"
                            disabled={[
                              "completed",
                              "cancelled",
                              "rejected",
                            ].includes(booking.status)}
                          >
                            Cancel Booking
                          </option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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

export default ManagerBookings;
