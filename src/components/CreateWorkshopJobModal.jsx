import { CalendarInput } from "./portal/PortalUi.jsx";
import PopupFormHeader from "./PopupFormHeader.jsx";
import { useEffect, useRef, useState } from "react";
import { createWorkshopJob, getEligibleBookings } from "../services/workshopJobService.js";
import { loadAssignmentOptions } from "../services/bookingService.js";
import "../styles/Customers.css";

function CreateWorkshopJobModal({ managerUserId, onClose, onCreated }) {
  const dialog = useRef(null);
  const busy = useRef(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ search: "", page: 0 });
  const [result, setResult] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [techniciansLoading, setTechniciansLoading] = useState(true);
  const [technicianError, setTechnicianError] = useState("");
  const [technicianProfileId, setTechnicianProfileId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState("");
  const [promisedAt, setPromisedAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal(); document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);
  useEffect(() => {
    let cancelled = false;
    getEligibleBookings(query.search, query.page).then((data) => { if (!cancelled) setResult(data); })
      .catch((failure) => { if (!cancelled) setLoadError(failure.message || "Unable to load bookings."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query]);
  useEffect(() => {
    let cancelled = false;
    loadAssignmentOptions(managerUserId).then((options) => {
      if (!cancelled) setTechnicians(options.technicians);
    }).catch((failure) => {
      if (!cancelled) setTechnicianError(failure.message || "Unable to load available technicians.");
    }).finally(() => { if (!cancelled) setTechniciansLoading(false); });
    return () => { cancelled = true; };
  }, [managerUserId]);
  const changePage = (page) => {
    setLoading(true); setLoadError(""); setQuery((previous) => ({ ...previous, page }));
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    if (!selected) { setError("Select a booking."); return; }
    if (!technicianProfileId) { setError("Select an available technician."); return; }
    const promised = promisedAt ? new Date(promisedAt) : null;
    if (promised && (!Number.isFinite(promised.getTime()) || promised <= new Date())) {
      setError("Promised completion must be in the future."); return;
    }
    busy.current = true; setSubmitting(true); setError("");
    try {
      const job = await createWorkshopJob({ bookingId: selected.id, technicianProfileId: Number(technicianProfileId), notes: notes.trim(), promisedAt: promised?.toISOString() ?? null });
      onCreated(job);
    } catch (failure) {
      const fields = Object.values(failure.fieldErrors || {}).join(" ");
      setError(fields || failure.message || "Unable to create job.");
      busy.current = false; setSubmitting(false);
    }
  };
  return (
    <dialog closedby="any" ref={dialog} className="customer-modal" aria-labelledby="create-workshop-job-title"
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <PopupFormHeader title="Create & Assign Job" titleId="create-workshop-job-title" closeLabel="Close create job form" disabled={submitting} onClose={onClose} />
      <p className="job-board-description">Create one workshop job for a confirmed or assigned booking and choose the technician responsible for it.</p>
      <form className="job-booking-search" onSubmit={(event) => {
        event.preventDefault(); setLoading(true); setLoadError(""); setQuery({ search: search.trim(), page: 0 });
      }}>
        <input type="search" aria-label="Search eligible bookings" placeholder="Booking, customer, vehicle or registration…" value={search}
          disabled={submitting} onChange={(event) => setSearch(event.target.value)} />
        <button type="submit" className="job-board-refresh" disabled={submitting}>Search</button>
      </form>
      {loading ? <p role="status">Loading eligible bookings…</p> : loadError ? <div role="alert" className="customer-error">
        <p>{loadError}</p><button type="button" disabled={submitting} onClick={() => changePage(query.page)}>Try again</button></div>
        : <>
          <div className="job-booking-options" role="group" aria-label="Select booking">
              {result?.content.length ? result.content.map((booking) => <label key={booking.id} className={`job-booking-option ${selected?.id === booking.id ? "is-selected" : ""}`}>
              <input type="radio" name="booking" checked={selected?.id === booking.id} disabled={submitting} onChange={() => { setSelected(booking); setError(""); }} />
              <span><strong>{booking.vehicleName} · {booking.registrationNumber || "No registration"}</strong>
                <small>{booking.reference}</small><small>{booking.customerName} · {booking.serviceName}</small></span>
            </label>) : <p>No eligible bookings found. Confirm a booking first, or try a different search.</p>}
          </div>
          {result && result.totalPages > 1 && <div className="job-board-pagination">
            <button type="button" className="job-board-refresh" disabled={query.page === 0 || submitting} onClick={() => changePage(query.page - 1)}>Previous</button>
            <span>Page {query.page + 1} of {result.totalPages}</span>
            <button type="button" className="job-board-refresh" disabled={result.last || submitting} onClick={() => changePage(query.page + 1)}>Next</button>
          </div>}
        </>}
      <form onSubmit={submit}>
        {selected && <p className="job-board-notice">Selected: {selected.vehicleName} · {selected.customerName} · {selected.reference}</p>}
        {error && <p role="alert" className="customer-error">{error}</p>}
        <fieldset className="customer-form" disabled={submitting}>
          <label>Assign technician
            {techniciansLoading ? <span role="status">Loading available technicians…</span> : technicianError ? <span role="alert">{technicianError}</span> : technicians.length === 0 ? <span role="status">No available technicians. Update technician availability and try again.</span> : (
              <select required value={technicianProfileId} onChange={(event) => { setTechnicianProfileId(event.target.value); setError(""); }}>
                <option value="">Select available technician</option>
                {technicians.map((technician) => <option key={technician.profileId} value={technician.profileId}>
                  {technician.firstName} {technician.lastName} — {technician.employeeCode}{technician.specialization ? ` (${technician.specialization})` : ""}
                </option>)}
              </select>
            )}
          </label>
          <label>Promised completion (local time, optional)<CalendarInput type="datetime-local" value={promisedAt} onChange={(event) => setPromisedAt(event.target.value)} /></label>
          <label>Job notes (optional)<textarea rows={3} maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
        </fieldset>
        <div className="customer-modal-actions"><button type="button" disabled={submitting} onClick={onClose}>Cancel</button>
          <button type="submit" className="customer-primary" disabled={submitting || !selected || !technicianProfileId || techniciansLoading || Boolean(technicianError)}>{submitting ? "Creating job…" : "Create & Assign Job"}</button></div>
      </form>
    </dialog>
  );
}
export default CreateWorkshopJobModal;
