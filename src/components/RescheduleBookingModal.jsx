import { useEffect, useRef, useState } from "react";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError } from "../utils/bookingDates.js";
import { rescheduleBooking } from "../services/bookingService.js";

function RescheduleBookingModal({ booking, onClose, onRescheduled }) {
  const dialog = useRef(null);
  const busy = useRef(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const holidays = useHolidays();
  const closedNote = bookingDateError(scheduledAt.slice(0, 10), { holidays });
  useEffect(() => {
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);
  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    const appointment = new Date(scheduledAt);
    if (!scheduledAt || !Number.isFinite(appointment.getTime()) || appointment <= new Date()) {
      setError("Select a future appointment date and time."); return;
    }
    const dateError = bookingDateError(scheduledAt.slice(0, 10), { holidays });
    if (dateError) { setError(dateError); return; }
    if (!reason.trim()) { setError("Enter a reason for rescheduling."); return; }
    busy.current = true; setSubmitting(true); setError("");
    try {
      const bookingIds = booking.bookingIds ?? [booking.id];
      await Promise.all(bookingIds.map((bookingId) =>
        rescheduleBooking(bookingId, {
          scheduledAt: appointment.toISOString(),
          reason: reason.trim(),
        })));
      onRescheduled();
    } catch (failure) {
      setError(failure.message || "Unable to reschedule booking.");
      busy.current = false; setSubmitting(false);
    }
  };
  return (
    <dialog ref={dialog} className="booking-modal" aria-labelledby="reschedule-title"
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <div className="booking-modal-header">
        <div><h2 id="reschedule-title">Reschedule Booking</h2><p>{booking.bookingReference}</p></div>
        <button type="button" disabled={submitting} aria-label="Close reschedule form" onClick={onClose}>×</button>
      </div>
      <p>Current appointment: {booking.scheduledAt ? new Date(booking.scheduledAt).toLocaleString("en-IN")
        : `${booking.preferredDate} (${booking.preferredTime?.replaceAll("_", " ")}, preferred)`}</p>
      {error && <p role="alert" className="booking-form-error">{error}</p>}
      <form onSubmit={submit}>
        <fieldset className="booking-form-fields" disabled={submitting}>
          <label className="booking-form-wide">New date and time (your local time) *
            <input type="datetime-local" required value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} autoFocus
              aria-invalid={closedNote ? "true" : undefined} />
            {closedNote ? <small role="alert" className="booking-date-error">{closedNote}</small>
              : <small className="booking-date-help">The workshop is closed on Sundays and holidays.</small>}
          </label>
          <label className="booking-form-wide">Reason *
            <textarea rows={3} required maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
        </fieldset>
        <div className="booking-modal-actions">
          <button type="button" disabled={submitting} onClick={onClose}>Cancel</button>
          <button type="submit" className="bookings-add-button" disabled={submitting}>{submitting ? "Saving…" : "Reschedule"}</button>
        </div>
      </form>
    </dialog>
  );
}
export default RescheduleBookingModal;
