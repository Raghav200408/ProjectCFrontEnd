import PopupFormHeader from "./PopupFormHeader.jsx";
import Skeleton from "./Skeleton.jsx";
import { useEffect, useRef, useState } from "react";
import { getBookingDetails } from "../services/bookingService.js";
import { sameData, usePolling } from "../hooks/usePolling.js";
import ServiceLocation from "./location/ServiceLocation.jsx";
import LocationMap from "./location/LocationMap.jsx";
import { bookingStatusLabel, customerBookingStatusLabel } from "../utils/bookingStatus.js";

const label = (status) => status === "requested" ? "Pending" : status?.replaceAll("_", " ");
const dateTime = (value) => value ? new Date(value).toLocaleString("en-IN", {
  dateStyle: "medium", timeStyle: "short",
}) : "—";

function BookingDetailsModal({ bookingId, onClose, embedded = false, backLabel = "Back to Customer", customerStatus = false }) {
  const dialog = useRef(null);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (embedded) return;
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, [embedded]);

  useEffect(() => {
    let cancelled = false;
    getBookingDetails(bookingId).then((data) => {
      if (!cancelled) setDetails(data);
    }).catch((failure) => {
      if (!cancelled) setError(failure.message || "Unable to load booking details.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [bookingId, attempt]);

  // Live updates while open: status, technician and times change by themselves.
  usePolling(async () => {
    const data = await getBookingDetails(bookingId);
    setDetails((current) => (sameData(current, data) ? current : data));
  }, { interval: 15_000, enabled: Boolean(details) && !error });

  const Container = embedded ? "div" : "dialog";
  return (
    <Container ref={dialog} className={embedded ? "customer-embedded-form" : "booking-modal"}
      {...(!embedded ? { closedby: "any", "aria-labelledby": "booking-details-title", onCancel: (event) => { event.preventDefault(); onClose(); } } : {})}>
      {!embedded && <PopupFormHeader title="Booking Details" subtitle={details?.booking.bookingReference} titleId="booking-details-title" closeLabel="Close booking details" onClose={onClose} />}
      {loading ? <Skeleton variant="form" label="Loading booking details" /> : error ? (
        <div role="alert" className="booking-form-error"><p>{error}</p>
          <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>
        </div>
      ) : details && <>
        {embedded && <p><strong>{details.booking.bookingReference}</strong></p>}
        <h3 className="booking-details-subheading">Booking information</h3>
        <dl className="booking-details-grid">
          <div><dt>Services and packages</dt><dd>{details.services?.length ? details.services.map((service) => service.name).join(", ") : details.service?.name ?? "—"}</dd></div>
          <div><dt>Price</dt><dd>{details.booking.bookingPrice != null ? `${details.booking.currency} ${details.booking.bookingPrice}` : "—"}</dd></div>
          <div><dt>Vehicle</dt><dd>{details.vehicle ? `${details.vehicle.make} ${details.vehicle.model}` : `Vehicle #${details.booking.vehicleId}`}</dd></div>
          <div><dt>Registration</dt><dd>{details.vehicle?.registrationNumber || "—"}</dd></div>
          <div><dt>Booking status</dt><dd className="booking-details-status">{customerStatus ? customerBookingStatusLabel(details.booking.status) : bookingStatusLabel(details.booking.status)}{details.booking.rescheduledAt && <small className="booking-rescheduled-note">Rescheduled appointment</small>}</dd></div>
          {details.booking.status === "cancelled" && <><div><dt>Cancelled by</dt><dd>{details.booking.cancelledBy || "Unavailable"}</dd></div><div><dt>Cancellation reason</dt><dd>{details.booking.cancellationReason || "Unavailable for this booking"}</dd></div></>}
          {details.booking.status === "paused" && details.booking.pauseReason && (
            <div><dt>Pause reason</dt><dd>{details.booking.pauseReason}</dd></div>
          )}
          <div><dt>Scheduled</dt><dd>{dateTime(details.booking.scheduledAt)}</dd></div>
          <div><dt>Preferred date</dt><dd>{details.booking.preferredDate}</dd></div>
          <div><dt>Preferred time</dt><dd>{label(details.booking.preferredTime)}</dd></div>
          <div className="booking-details-wide"><dt>Service location</dt><dd><ServiceLocation location={details.booking} /><LocationMap location={details.booking} height={160} /></dd></div>
          <div><dt>Customer notes</dt><dd>{details.booking.customerNotes || "No notes"}</dd></div>
          <div><dt>Manager notes</dt><dd>{details.booking.managerNotes || "No notes"}</dd></div>
        </dl>
        <h3 className="booking-details-subheading">Customer details</h3>
        <dl className="booking-details-grid">
          <div><dt>Name</dt><dd>{details.customer ? [details.customer.firstName, details.customer.lastName].filter(Boolean).join(" ") : "—"}</dd></div>
          <div><dt>Email</dt><dd>{details.customer?.email || "—"}</dd></div>
          <div><dt>Phone</dt><dd>{details.customer?.phone || "—"}</dd></div>
          <div><dt>Customer ID</dt><dd>{details.booking.customerId}</dd></div>
        </dl>
        <h3 className="booking-details-subheading">Vehicle details</h3>
        <dl className="booking-details-grid">
          <div><dt>Make and model</dt><dd>{details.vehicle ? `${details.vehicle.make} ${details.vehicle.model}` : "—"}</dd></div>
          <div><dt>Registration</dt><dd>{details.vehicle?.registrationNumber || "—"}</dd></div>
          <div><dt>Manufacturing year</dt><dd>{details.vehicle?.manufacturingYear || "—"}</dd></div>
          <div><dt>Colour</dt><dd>{details.vehicle?.colour || "—"}</dd></div>
          <div><dt>Fuel</dt><dd>{details.vehicle?.fuel || "—"}</dd></div>
          <div><dt>Transmission</dt><dd>{details.vehicle?.transmission || "—"}</dd></div>
          <div><dt>Drive type</dt><dd>{details.vehicle?.driveType || "—"}</dd></div>
          <div><dt>Body type</dt><dd>{details.vehicle?.body || "—"}</dd></div>
          <div><dt>Engine capacity</dt><dd>{details.vehicle?.capacityCC ? `${details.vehicle.capacityCC} cc` : "—"}</dd></div>
          {details.vehicle?.imageBase64 && <div><dt>Vehicle picture</dt><dd><img className="booking-vehicle-picture" src={details.vehicle.imageBase64} alt="Vehicle" /></dd></div>}
        </dl>
        <h3 className="booking-details-subheading">Technician assignments</h3>
        {details.booking.rescheduledAt && <section className="booking-assignment-details">
          <h4>Latest reschedule</h4>
          <dl className="booking-details-grid">
            <div><dt>Previous appointment</dt><dd>{dateTime(details.booking.previousScheduledAt)}</dd></div>
            <div><dt>Changed on</dt><dd>{dateTime(details.booking.rescheduledAt)}</dd></div>
            <div><dt>Reason</dt><dd>{details.booking.rescheduleReason}</dd></div>
          </dl>
        </section>}
        {details.assignments.length === 0 ? <p>No technician assigned.</p> : details.assignments.map((assignment) => (
          <section className="booking-assignment-details" key={assignment.id} aria-label={`Assignment ${assignment.id}`}>
            <h4>{assignment.technician
              ? [assignment.technician.firstName, assignment.technician.lastName].filter(Boolean).join(" ")
              : assignment.technicianEmployeeCode || `Technician #${assignment.technicianUserId}`}</h4>
            <dl className="booking-details-grid">
              <div><dt>Assignment status</dt><dd className="booking-details-status">{label(assignment.status)}</dd></div>
              <div><dt>Employee code</dt><dd>{assignment.technicianEmployeeCode || "—"}</dd></div>
              <div><dt>Assigned</dt><dd>{dateTime(assignment.assignedAt)}</dd></div>
              <div><dt>Started</dt><dd>{dateTime(assignment.startedAt)}</dd></div>
              <div><dt>Completed</dt><dd>{dateTime(assignment.completedAt)}</dd></div>
              <div><dt>Notes</dt><dd>{assignment.notes || "No notes"}</dd></div>
            </dl>
            {["assigned", "accepted", "in_progress", "completed"].includes(assignment.status) && (
              <ol className="booking-progress" aria-label="Assignment progress">
                {[['assigned', 'Assigned'], ['accepted', 'Accepted'], ['in_progress', 'In progress'], ['completed', 'Completed']].map(([value, text]) => (
                  <li key={value} aria-current={assignment.status === value ? "step" : undefined}
                    className={assignment.status === value ? "is-current" : ""}>{text}</li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </>}
      <div className="booking-modal-actions"><button type="button" onClick={onClose}>{embedded ? backLabel : "Close"}</button></div>
    </Container>
  );
}

export default BookingDetailsModal;
