import PopupFormHeader from "./PopupFormHeader.jsx";
import Skeleton from "./Skeleton.jsx";
import { useEffect, useRef, useState } from "react";
import { assignTechnician, loadAssignmentOptions } from "../services/bookingService.js";
import { attendanceLabel, getAttendanceSheet } from "../services/attendanceService.js";
import { formatIsoDate, localToday } from "../utils/bookingDates.js";
import { useNavigate } from "react-router-dom";

function AssignTechnicianModal({ booking, managerUserId, onClose, onAssigned, reassign = false }) {
  const current = reassign ? booking.currentTechnicians ?? [] : [];
  const currentIds = new Set(current.map((technician) => String(technician.profileId)));
  const title = reassign ? "Reassign Technician" : "Assign Technician";
  const dialog = useRef(null);
  const navigate = useNavigate();
  const busy = useRef(false);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [technicianId, setTechnicianId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Attendance on the booking day (only today and past days can have a mark). A warning only: it never blocks.
  const jobDate = booking.preferredDate;
  const [attendance, setAttendance] = useState(() => new Map());

  useEffect(() => {
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadAssignmentOptions(managerUserId).then((data) => {
      if (!cancelled) setOptions(data);
    }).catch((failure) => {
      if (!cancelled) setError(failure.message || "Unable to load technicians.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [managerUserId, attempt]);

  useEffect(() => {
    if (!jobDate || jobDate > localToday()) return undefined;
    let cancelled = false;
    getAttendanceSheet(jobDate, jobDate)
      .then((sheet) => {
        if (!cancelled) setAttendance(new Map(sheet.records.map((record) => [String(record.technicianProfileId), record])));
      })
      .catch(() => { /* attendance is extra information; the form works without it */ });
    return () => { cancelled = true; };
  }, [jobDate]);

  const mark = (profileId) => {
    const record = attendance.get(String(profileId));
    return record && record.status !== "present" ? record : null;
  };
  const selectedMark = technicianId && technicianId !== "self" ? mark(technicianId) : null;

  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setError("");
    try {
      const bookingIds = booking.bookingIds ?? [booking.id];
      await Promise.all(bookingIds.map((bookingId) => assignTechnician({ bookingId,
        technicianProfileId: technicianId === "self" ? null : Number(technicianId),
        assignToSelf: technicianId === "self",
        assignedByManagerId: options.managerProfileId,
        status: "assigned", notes: notes.trim(), replaceExisting: reassign })));
      onAssigned();
      if (technicianId === "self") navigate(`/manager-jobs/${bookingIds[0]}`);
    } catch (failure) {
      setError(failure.message || "Unable to assign technician.");
      busy.current = false;
      setSubmitting(false);
    }
  };

  return (
    <dialog closedby="any" ref={dialog} className="booking-modal" aria-labelledby="assign-technician-title"
      onCancel={(event) => { event.preventDefault(); if (!busy.current) onClose(); }}>
      <PopupFormHeader title={title} subtitle={booking.bookingReference} titleId="assign-technician-title" closeLabel="Close assignment form" disabled={submitting} onClose={onClose} />
      {error && <p className="booking-form-error" role="alert">{error}</p>}
      {reassign && (
        <p className="booking-reassign-current">
          Current technician: <strong>{current.map((technician) => technician.name).join(", ") || "—"}</strong>.
          The current assignment will be cancelled, and the new technician starts the job.
        </p>
      )}
      {loading ? <Skeleton label="Loading available technicians" /> : !options ? (
        <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>
      ) : (
        <form onSubmit={submit}>
          <fieldset className="booking-form-fields" disabled={submitting}>
            <label className="booking-form-wide"><span>Technician<span className="required-mark" aria-hidden="true">*</span></span>
              <select required value={technicianId} onChange={(event) => setTechnicianId(event.target.value)} autoFocus>
                <option value="">Select available technician</option>
                <option value="self">Assign to myself (manager)</option>
                {options.technicians.filter((technician) => !currentIds.has(String(technician.profileId))).map((technician) => <option key={technician.profileId} value={technician.profileId}>
                  {technician.firstName} {technician.lastName} — {technician.employeeCode}{technician.specialization ? ` (${technician.specialization})` : ""}
                  {mark(technician.profileId) ? ` ⚠ ${attendanceLabel(mark(technician.profileId))}` : ""}
                </option>)}
              </select>
            </label>
            {selectedMark && (
              <p className="booking-form-warning booking-form-wide" role="alert">
                This technician is marked <strong>{attendanceLabel(selectedMark).toLowerCase()}</strong> on {formatIsoDate(jobDate)}.
                {selectedMark.status === "absent" ? " Select another technician if possible." : " Check that the job time is in the half they work."}
              </p>
            )}
            <label className="booking-form-wide">Assignment notes
              <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </fieldset>
          <div className="booking-modal-actions">
            <button type="button" disabled={submitting} onClick={onClose}>Cancel</button>
            <button type="submit" className="bookings-add-button" disabled={submitting}>{submitting ? (reassign ? "Reassigning…" : "Assigning…") : title}</button>
          </div>
        </form>
      )}
    </dialog>
  );
}

export default AssignTechnicianModal;
