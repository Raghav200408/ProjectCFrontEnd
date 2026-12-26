import PopupFormHeader from "./PopupFormHeader.jsx";
import Skeleton from "./Skeleton.jsx";
import { CalendarInput } from "./portal/PortalUi.jsx";
import { isDialogBackdropClick } from "./isDialogBackdropClick.js";
import { useEffect, useRef, useState } from "react";
import BookingDetailsModal from "./BookingDetailsModal.jsx";
import "../styles/Bookings.css";
import { getTechnicianDetails, saveTechnician, resignTechnician } from "../services/technicianService.js";
import "../styles/Customers.css";

const blank = { firstName: "", lastName: "", email: "", phone: "", employeeCode: "", joiningDate: "",
  specialization: "", experienceYears: "", availabilityStatus: "available", password: "", confirmPassword: "" };
const label = (value) => value?.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) || "—";

function TechnicianModal({ technicianId, onClose, onSaved }) {
  const creating = technicianId == null;
  const dialog = useRef(null);
  const busy = useRef(false);
  const [details, setDetails] = useState(null);
  const [editing, setEditing] = useState(creating);
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(!creating);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [viewingBookingId, setViewingBookingId] = useState(null);
  const [confirmingResignation, setConfirmingResignation] = useState(false);
  const backToTechnician = () => {
    setViewingBookingId(null);
    requestAnimationFrame(() => dialog.current?.querySelector("h2")?.focus());
  };
  const [today] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });

  useEffect(() => {
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal(); document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);
  useEffect(() => {
    if (creating) return;
    let cancelled = false;
    getTechnicianDetails(technicianId).then((data) => { if (!cancelled) setDetails(data); })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load technician."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [creating, technicianId, attempt]);

  const startEditing = () => {
    setForm(Object.fromEntries(Object.keys(blank).map((key) => [key, String(details.technician[key] ?? blank[key])])));
    setError(""); setErrors({}); setSuccess(""); setEditing(true);
    dialog.current.scrollTop = 0;
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    if (!form.firstName.trim() || !form.employeeCode.trim()) { setError("First name and employee code are required."); return; }
    if (creating && form.password !== form.confirmPassword) { setError("Passwords do not match."); return; }
    if (creating && new TextEncoder().encode(form.password).length > 72) { setError("Password must not exceed 72 UTF-8 bytes."); return; }
    busy.current = true; setSubmitting(true); setError(""); setErrors({});
    try {
      const technician = await saveTechnician(technicianId, form);
      onSaved(technician, creating);
      if (!creating) {
        setDetails((previous) => ({ ...previous, technician }));
        setEditing(false); setSuccess("Technician updated successfully.");
      }
    } catch (failure) {
      setError(failure.message || "Unable to save technician."); setErrors(failure.fieldErrors || {});
    } finally { busy.current = false; setSubmitting(false); }
  };
  const resign = async () => {
    setSubmitting(true); setError("");
    try {
      const technician = await resignTechnician(technicianId, details.technician);
      setDetails((previous) => ({ ...previous, technician }));
      setConfirmingResignation(false);
      setSuccess("Technician access disabled. Past records remain available.");
      onSaved(technician, false);
    } catch (failure) { setError(failure.message || "Unable to update technician access."); }
    finally { setSubmitting(false); }
  };
  return (
    <dialog ref={dialog} className="customer-modal" aria-labelledby="technician-modal-title"
      onClick={(event) => {
        if (isDialogBackdropClick(event) && !busy.current) onClose();
      }}
      onCancel={(event) => { event.preventDefault(); if (!busy.current) { if (viewingBookingId !== null) backToTechnician(); else if (editing && !creating) { setEditing(false); setError(""); } else onClose(); } }}>
      {viewingBookingId !== null && <button type="button" className="customer-back-button" onClick={backToTechnician}>← Back to Technician</button>}
      {editing && !creating && <button type="button" className="customer-back-button" disabled={submitting} onClick={() => { setEditing(false); setError(""); setErrors({}); }}>← Back to Technician</button>}
      <PopupFormHeader title={viewingBookingId !== null ? "Booking Details" : creating ? "Add Technician" : editing ? "Edit Technician" : "Technician Details"} titleId="technician-modal-title" titleTabIndex={-1} closeLabel="Close technician popup" disabled={submitting} onClose={onClose} />
      {confirmingResignation && <div className="technician-resign-backdrop"><div className="technician-resign-confirm" role="alertdialog" aria-modal="true" aria-labelledby="technician-resign-title" aria-describedby="technician-resign-description">
        <h3 id="technician-resign-title">Mark technician as resigned?</h3>
        <p id="technician-resign-description">{details.technician.firstName} {details.technician.lastName} will lose sign-in access. Past assignments and records will stay available.</p>
        <div className="customer-modal-actions"><button type="button" disabled={submitting} onClick={() => setConfirmingResignation(false)}>Cancel</button><button type="button" className="customer-primary" disabled={submitting} onClick={resign}>{submitting ? "Saving…" : "Mark resigned"}</button></div>
      </div></div>}
      {viewingBookingId !== null ? <BookingDetailsModal embedded bookingId={viewingBookingId} backLabel="Back to Technician" onClose={backToTechnician} /> : <>
      {error && <div role="alert" className="customer-error"><p>{error}</p>
        {Object.entries(errors).map(([field, message]) => <p key={field}>{field}: {message}</p>)}
        {!editing && <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>}
      </div>}
      {success && <p role="status" className="customer-success">{success}</p>}
      {loading ? <Skeleton variant="form" label="Loading technician details" /> : editing ? <form onSubmit={submit}>
        <fieldset className="customer-form" disabled={submitting}>
          <h3 className="popup-form-section">Contact details</h3>
          {[
            { name: "firstName", label: "First name", required: true, maxLength: 100 },
            { name: "lastName", label: "Last name", maxLength: 100 },
            { name: "email", label: "Email", type: "email", required: true, maxLength: 320 },
            { name: "phone", label: "Phone", type: "tel", pattern: "[0-9]{10}", maxLength: 10, required: true, title: "Enter a 10-digit phone number" },
            { name: "employment-heading", section: "Employment details" },
            { name: "employeeCode", label: "Employee code", required: true, maxLength: 50 },
            { name: "joiningDate", label: "Joining date", type: "date", max: today },
            { name: "specialization", label: "Skills / specialization", maxLength: 150 },
            { name: "experienceYears", label: "Experience (years)", type: "number", min: 0, max: 32767, step: 1 },
            ...(creating ? [
              { name: "account-heading", section: "Account access" },
              { name: "password", label: "Password", type: "password", minLength: 8, maxLength: 72, required: true, autoComplete: "new-password" },
              { name: "confirmPassword", label: "Confirm password", type: "password", minLength: 8, maxLength: 72, required: true, autoComplete: "new-password" },
            ] : []),
          ].map(({ name, label: text, section, ...props }) => {
            if (section) return <h3 key={name} className="popup-form-section">{section}</h3>;
            const Input = props.type === "date" ? CalendarInput : "input";
            return <label key={name}>{text}
              <Input {...props} name={name} value={form[name]} onChange={(event) => {
                setForm((previous) => ({ ...previous, [name]: event.target.value })); setError(""); setErrors({});
              }} />
            </label>;
          })}
          {!creating && <label>Availability<select value={form.availabilityStatus} onChange={(event) => setForm((previous) => ({ ...previous, availabilityStatus: event.target.value }))}>
            <option value="available">Available</option><option value="unavailable">Unavailable</option><option value="on_leave">On leave</option>
          </select></label>}
        </fieldset>
        {creating && <p className="technicians-note">New technicians start with available status.</p>}
        <div className="customer-modal-actions"><button type="button" disabled={submitting} onClick={() => {
          if (creating) onClose(); else { setEditing(false); setError(""); setErrors({}); }
        }}>Cancel</button><button type="submit" className="customer-primary" disabled={submitting}>{submitting ? "Saving…" : creating ? "Create Technician" : "Save Changes"}</button></div>
      </form> : details && <>
        <h3 className="customer-detail-name">{details.technician.firstName} {details.technician.lastName}</h3>
        <dl className="customer-detail-grid">{[
          ["Phone", details.technician.phone], ["Email", details.technician.email],
          ["Employee code", details.technician.employeeCode], ["Joining date", details.technician.joiningDate],
          ["Skills", details.technician.specialization], ["Experience", details.technician.experienceYears != null ? `${details.technician.experienceYears} years` : null],
          ["Work availability", label(details.technician.availabilityStatus)], ["Employment status", label(details.technician.status)],
        ].map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value || "—"}</dd></div>)}</dl>
        <h3>Assignment history ({details.assignments.length})</h3>
        {details.assignments.length ? <ul className="customer-detail-list">{details.assignments.map((assignment) => <li key={assignment.id}>
          <div className="customer-detail-row"><div className="customer-detail-row-main"><strong>{assignment.bookingReference || `Booking #${assignment.bookingId}`}</strong>
          <span>Assignment: {label(assignment.status)}</span>
          <span>Assigned: {assignment.assignedAt ? new Date(assignment.assignedAt).toLocaleString("en-IN") : "—"}</span>
          {assignment.notes && <span>Notes: {assignment.notes}</span>}</div>
            <button type="button" className="customer-detail-action" title="View booking details"
              aria-label={`View booking ${assignment.bookingReference}`} onClick={() => {
                setViewingBookingId(assignment.bookingId); setSuccess(""); dialog.current.scrollTop = 0;
                requestAnimationFrame(() => dialog.current?.querySelector("h2")?.focus());
              }}>View booking</button></div>
        </li>)}</ul> : <p>No assignments yet.</p>}
      </>}
      {!editing && <div className="customer-modal-actions">{details && !loading && details.technician.status === "active" && <button type="button" disabled={submitting} onClick={() => setConfirmingResignation(true)}>Mark resigned</button>}{details && !loading && <button type="button" className="customer-primary" onClick={startEditing}>Edit Technician</button>}
        <button type="button" onClick={onClose}>Close</button></div>}
      </>}
    </dialog>
  );
}
export default TechnicianModal;
