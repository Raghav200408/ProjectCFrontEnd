import PopupFormHeader from "./PopupFormHeader.jsx";
import { useEffect, useRef, useState } from "react";
import { getWorkshopJob, getWorkshopJobEvents } from "../services/workshopJobService.js";
import "../styles/Customers.css";

const stageLabel = (value) => ({ assigned: "Assigned", checked_in: "Checked In", inspection: "Inspection", repair_in_progress: "Repair in Progress",
  quality_check: "Quality Check", ready_for_pickup: "Ready for Pickup" })[value] ?? value?.replaceAll("_", " ");
const dateTime = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

function WorkshopJobDetailsModal({ jobId, onClose }) {
  const dialog = useRef(null);
  const mounted = useRef(false);
  const pending = useRef(false);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState("overview");
  const [activity, setActivity] = useState(null);
  const [activityError, setActivityError] = useState("");
  const [loadingActivity, setLoadingActivity] = useState(false);
  const activityGeneration = useRef(0);
  useEffect(() => {
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    mounted.current = true; element.showModal(); document.body.style.overflow = "hidden";
    return () => { mounted.current = false; element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);
  useEffect(() => {
    let cancelled = false;
    getWorkshopJob(jobId).then((data) => { if (!cancelled) setDetails(data); })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load job details."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [jobId, attempt]);
  const loadActivity = async (page = 0) => {
    if (pending.current) return;
    pending.current = true; setLoadingActivity(true); setActivityError("");
    const generation = activityGeneration.current;
    try {
      const data = await getWorkshopJobEvents(jobId, page);
      if (mounted.current && generation === activityGeneration.current) setActivity((previous) => ({ ...data,
        content: page === 0 ? data.content : [...previous.content, ...data.content] }));
    } catch (failure) {
      if (mounted.current) setActivityError(failure.message || "Unable to load activity.");
    } finally { pending.current = false; if (mounted.current) setLoadingActivity(false); }
  };
  return (
    <dialog closedby="any" ref={dialog} className="customer-modal job-details-modal" aria-labelledby="workshop-job-details-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <PopupFormHeader title="Job Details" titleId="workshop-job-details-title" closeLabel="Close job details" onClose={onClose} />
      <div className="job-details-content">
      {loading ? <p role="status">Loading job details…</p> : error ? <div role="alert" className="customer-error"><p>{error}</p>
        <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button></div> : details && <>
        <p className="job-board-reference">{details.job.reference}</p>
        <h3>{details.job.vehicleName}</h3>
        <p>{details.job.registrationNumber || "Registration not recorded"} · {stageLabel(details.job.stage)}</p>
        <div className="job-details-tabs" aria-label="Job details sections">
          {[["overview", "Overview"], ["notes", "Notes"], ["activity", "Activity"]].map(([value, text]) => <button key={value} type="button"
            aria-pressed={tab === value} className={tab === value ? "is-active" : ""} onClick={() => {
              setTab(value); if (value === "activity" && !activity && !loadingActivity) loadActivity();
            }}>{text}</button>)}
        </div>
        {tab === "overview" && <dl className="customer-detail-grid">
          {[
            ["Customer", details.job.customerName], ["Phone", details.customerPhone], ["Email", details.customerEmail],
            ["Service", details.job.serviceName], ["Booking", details.job.bookingReference], ["Booking status", stageLabel(details.booking.status)],
            ["Job status", stageLabel(details.job.status)], ["Technician", details.job.technicians.map((technician) => technician.name).join(", ") || "Unassigned"],
            ["Checked in", dateTime(details.job.checkedInAt)], ["In current stage since", dateTime(details.job.stageEnteredAt)],
            ["Promised completion", dateTime(details.job.promisedAt)], ["Appointment", dateTime(details.booking.scheduledAt)],
          ].map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value || "—"}</dd></div>)}
        </dl>}
        {tab === "notes" && <dl className="job-details-notes">
          {[["Job notes", details.arrivalNotes], ["Customer concerns", details.booking.customerNotes], ["Manager booking notes", details.booking.managerNotes]]
            .map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value || "No notes recorded."}</dd></div>)}
        </dl>}
        {tab === "activity" && <>
          {activity?.content.length ? <ol className="job-activity-list">{activity.content.map((event) => <li key={event.id}>
            <strong>{event.type === "created" ? "Job created and assigned" : stageLabel(event.type)}</strong>
            <span>{dateTime(event.occurredAt)} · {event.actorName || "Actor not recorded"}</span>
            {event.newStage && <span>{event.previousStage ? `${stageLabel(event.previousStage)} → ` : ""}{stageLabel(event.newStage)}</span>}
            {event.notes && <p>{event.notes}</p>}
          </li>)}</ol> : activity && <p>No activity recorded. Jobs created before activity tracking may have no events.</p>}
          {loadingActivity && <p role="status">Loading activity…</p>}
          {activityError && <div className="customer-error" role="alert"><p>{activityError}</p>
            <button type="button" onClick={() => loadActivity(activity ? activity.number + 1 : 0)}>Try again</button></div>}
          {activity && !activity.last && !activityError && <button className="job-board-refresh" type="button" disabled={loadingActivity} onClick={() => loadActivity(activity.number + 1)}>Load more activity</button>}
        </>}
      </>}
      </div>
      <div className="customer-modal-actions"><button type="button" onClick={onClose}>Close</button></div>
    </dialog>
  );
}
export default WorkshopJobDetailsModal;
