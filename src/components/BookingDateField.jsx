import { CalendarInput } from "./portal/PortalUi.jsx";
import { CUSTOMER_WINDOW_DAYS, addDaysIso, bookingDateError, formatIsoDate, localToday } from "../utils/bookingDates.js";

/**
 * Date input for a booking, with the closed-day and 30-day rules.
 * Uses the shared calendar picker. The picker cannot grey out single days, so the field shows
 * the closed days in range and an error when a closed day is selected.
 */
function BookingDateField({ value, onChange, customer, holidays, label = "Preferred date", name, required, className }) {
  const today = localToday();
  const max = customer ? addDaysIso(today, CUSTOMER_WINDOW_DAYS) : undefined;
  const error = bookingDateError(value, { customer, holidays, today });
  const errorId = name ? `${name}-date-error` : undefined;
  const upcoming = [...holidays.entries()]
    .filter(([iso]) => iso >= today && (!max || iso <= max))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 6);

  return (
    <label className={className}>
      <span>{label}{required && <span className="required-mark" aria-hidden="true">*</span>}</span>
      <CalendarInput type="date" name={name} min={today} max={max} value={value} required={required}
        holidays={holidays} disableSundays
        aria-invalid={error ? "true" : undefined} aria-describedby={error ? errorId : undefined}
        onChange={onChange} />
      {error ? (
        <small id={errorId} role="alert" className="booking-date-error">{error}</small>
      ) : (
        <small className="booking-date-help">
          {customer ? `Book up to ${CUSTOMER_WINDOW_DAYS} days ahead. ` : ""}Closed on Sundays
          {upcoming.length > 0 && <> and on {upcoming.map(([iso, holiday]) => `${formatIsoDate(iso)} (${holiday})`).join(", ")}</>}.
        </small>
      )}
    </label>
  );
}

export default BookingDateField;
