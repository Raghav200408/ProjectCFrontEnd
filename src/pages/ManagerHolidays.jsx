import { CalendarInput } from "../components/portal/PortalUi.jsx";
import Skeleton from "../components/Skeleton.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaExclamationTriangle, FaPlus, FaTrashAlt } from "react-icons/fa";
import { addHoliday, deleteHoliday, getHolidayBookings, listHolidays } from "../services/holidayService.js";
import { formatIsoDate, isSunday, localToday } from "../utils/bookingDates.js";
import { bookingStatusLabel } from "../utils/bookingStatus.js";
import "../styles/ManagerHolidays.css";

function AffectedList({ bookings }) {
  const [page, setPage] = useState(1);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(bookings.length / LIST_PAGE_SIZE)));
  if (!bookings.length) return <p className="holiday-affected-none">No open bookings on this day.</p>;
  return (
    <>
    <ul className="holiday-affected-list">
      {bookings.slice((currentPage - 1) * LIST_PAGE_SIZE, currentPage * LIST_PAGE_SIZE).map((booking) => (
        <li key={booking.bookingId}>
          <strong>{booking.bookingReference}</strong>
          <span>{booking.preferredTime?.replaceAll("_", " ")}</span>
          <span>{booking.customerName || "—"}</span>
          <span>{booking.vehicle || "—"}</span>
          <span className="holiday-status">{bookingStatusLabel(booking.status)}</span>
        </li>
      ))}
    </ul>
    <ListPagination page={currentPage} total={bookings.length} onPageChange={setPage} />
    </>
  );
}

function ManagerHolidays() {
  const today = localToday();
  const [holidays, setHolidays] = useState([]);
  const [page, setPage] = useState(1);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(holidays.length / LIST_PAGE_SIZE)));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState({ date: "", name: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState(null);
  const [open, setOpen] = useState({});
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listHolidays()
      .then((list) => { if (!cancelled) { setHolidays(list); setError(""); } })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load holidays."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.date || !form.name.trim()) { setFormError("Enter a date and a name."); return; }
    if (form.date < today) { setFormError("Select today or a later date."); return; }
    setSaving(true); setFormError(""); setCreated(null);
    try {
      const result = await addHoliday(form);
      setHolidays((list) => [...list, result.holiday].sort((a, b) => a.date.localeCompare(b.date)));
      setCreated(result);
      setForm({ date: "", name: "" });
    } catch (failure) {
      setFormError(failure.message || "Unable to add the holiday.");
    } finally {
      setSaving(false);
    }
  };

  const toggleBookings = async (holiday) => {
    if (open[holiday.id]) { setOpen((state) => ({ ...state, [holiday.id]: null })); return; }
    setOpen((state) => ({ ...state, [holiday.id]: { loading: true } }));
    try {
      const bookings = await getHolidayBookings(holiday.id);
      setOpen((state) => ({ ...state, [holiday.id]: { bookings } }));
    } catch (failure) {
      setOpen((state) => ({ ...state, [holiday.id]: { error: failure.message || "Unable to load bookings." } }));
    }
  };

  const remove = async (holiday) => {
    if (confirmId !== holiday.id) { setConfirmId(holiday.id); return; }
    setConfirmId(null);
    try {
      await deleteHoliday(holiday.id);
      setHolidays((list) => list.filter((item) => item.id !== holiday.id));
      if (created?.holiday.id === holiday.id) setCreated(null);
    } catch (failure) {
      setError(failure.message || "Unable to delete the holiday.");
    }
  };

  return (
    <section className="holidays-page" aria-labelledby="holidays-heading">
      <div className="holidays-header">
        <div className="form-heading">
          <h2 id="holidays-heading">Holidays</h2>
          <p>Days when the workshop is closed. Nobody can book or reschedule onto a holiday or a Sunday.</p>
        </div>
      </div>

      <form className="holidays-card holidays-form" onSubmit={submit} noValidate>
        <h3>Add a holiday</h3>
        <div className="holidays-form-row">
          <label><span>Date<span className="required-mark" aria-hidden="true">*</span></span>
            <CalendarInput min={today} value={form.date} required
              onChange={(event) => { setForm({ ...form, date: event.target.value }); setFormError(""); }} />
            {form.date && isSunday(form.date) && <small>This is a Sunday. The workshop is already closed on Sundays.</small>}
          </label>
          <label><span>Name<span className="required-mark" aria-hidden="true">*</span></span>
            <input type="text" maxLength={100} placeholder="For example: Diwali" value={form.name} required
              onChange={(event) => { setForm({ ...form, name: event.target.value }); setFormError(""); }} />
          </label>
          <button type="submit" className="holidays-add" disabled={saving}><FaPlus aria-hidden="true" /> {saving ? "Adding…" : "Add holiday"}</button>
        </div>
        {formError && <p role="alert" className="holidays-error">{formError}</p>}
      </form>

      {created && (
        <div className={`holidays-result ${created.affectedBookings.length ? "is-warning" : "is-ok"}`} role="status">
          {created.affectedBookings.length ? (
            <>
              <p><FaExclamationTriangle aria-hidden="true" /> <strong>{created.holiday.name}</strong> is saved.
                {" "}{created.affectedBookings.length} open {created.affectedBookings.length === 1 ? "booking is" : "bookings are"} on
                {" "}{formatIsoDate(created.holiday.date)}. Reschedule {created.affectedBookings.length === 1 ? "it" : "them"} and tell the customers.</p>
              <AffectedList bookings={created.affectedBookings} />
              <Link to="/bookings" className="holidays-link">Open Bookings to reschedule</Link>
            </>
          ) : (
            <p><strong>{created.holiday.name}</strong> is saved. There are no bookings on {formatIsoDate(created.holiday.date)}.</p>
          )}
        </div>
      )}

      <div className="holidays-card">
        <h3>Upcoming holidays</h3>
        {loading ? <Skeleton label="Loading holidays" />
          : error ? <div className="holidays-feedback" role="alert"><p>{error}</p>
            <button type="button" onClick={() => { setLoading(true); setError(""); setAttempt((value) => value + 1); }}>Try again</button></div>
          : holidays.length === 0 ? <p className="holidays-feedback">No holidays in the next 12 months.</p>
          : (
            <ul className="holidays-list">
              {holidays.slice((currentPage - 1) * LIST_PAGE_SIZE, currentPage * LIST_PAGE_SIZE).map((holiday) => {
                const details = open[holiday.id];
                return (
                  <li key={holiday.id}>
                    <div className="holidays-row">
                      <span className="holidays-date">{formatIsoDate(holiday.date)}</span>
                      <strong className="holidays-name">{holiday.name}</strong>
                      {holiday.affectedBookings > 0 ? (
                        <button type="button" className="holidays-count is-warning" aria-expanded={Boolean(details)} onClick={() => toggleBookings(holiday)}>
                          <FaExclamationTriangle aria-hidden="true" /> {holiday.affectedBookings} {holiday.affectedBookings === 1 ? "booking" : "bookings"}
                        </button>
                      ) : <span className="holidays-count">No bookings</span>}
                      <button type="button" className={`holidays-delete${confirmId === holiday.id ? " is-confirm" : ""}`}
                        aria-label={confirmId === holiday.id ? `Confirm delete ${holiday.name}` : `Delete ${holiday.name}`}
                        onClick={() => remove(holiday)} onBlur={() => setConfirmId((id) => (id === holiday.id ? null : id))}>
                        <FaTrashAlt aria-hidden="true" /> {confirmId === holiday.id ? "Confirm delete" : "Delete"}
                      </button>
                    </div>
                    {details && (
                      <div className="holidays-details">
                        {details.loading ? <Skeleton rows={2} label="Loading bookings" />
                          : details.error ? <p role="alert" className="holidays-error">{details.error}</p>
                          : <AffectedList bookings={details.bookings} />}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        <ListPagination page={currentPage} total={holidays.length} onPageChange={setPage} />
      </div>
    </section>
  );
}

export default ManagerHolidays;
