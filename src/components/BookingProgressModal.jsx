import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/apiClient.js";
import "../styles/BookingProgress.css";

const label = (value) => String(value || "Pending").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const time = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function BookingProgressModal({ booking }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const snapshot = await apiRequest(`/api/bookings/${booking.id}/progress`);
      setProgress(snapshot);
      setError("");
      setLastChecked(new Date());
    } catch (failure) {
      setError(failure.message || "Could not load booking progress.");
    } finally {
      setLoading(false);
    }
  }, [booking.id]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return <section className="booking-progress-content" aria-label="Live booking progress">
    {loading && <p role="status">Loading progress…</p>}
    {error && <p className="booking-form-error" role="alert">{error}</p>}
    {progress && <>
      <div className="booking-progress-summary">
        <div><span>Booking status</span><strong>{label(progress.status)}</strong></div>
        <div><span>Last checked</span><strong>{time(lastChecked)}</strong></div>
      </div>
      <h3>Technician</h3>
      {progress.assignments.length ? progress.assignments.map((assignment, index) =>
        <div className="booking-progress-assignment" key={index}>
          <strong>{assignment.technician}</strong><span>{label(assignment.status)}</span>
          <small>Updated {time(assignment.updatedAt)}</small>
        </div>) : <p>No technician assigned yet.</p>}
      <h3>Parts</h3>
      {progress.parts?.length ? <div className="booking-progress-table-wrap"><table className="booking-progress-table">
        <thead><tr><th>Part</th><th>Quantity</th><th>Status</th></tr></thead>
        <tbody>{progress.parts.map((part) => <tr key={part.id}>
          <td>{part.name}</td><td>{part.quantity}</td>
          <td>
            <strong>Order: {label(part.orderStatus || "requested")}</strong>
            <small>Work: {label(part.workStatus || "pending")}</small>
            <small>Updated {time(part.updatedAt)}</small>
          </td>
        </tr>)}</tbody>
      </table></div> : <p>No parts have been added to this booking.</p>}
      <h3>Checklist activity</h3>
      {progress.checklists.length ? <div className="booking-progress-table-wrap"><table className="booking-progress-table">
        <thead><tr><th>Checklist</th><th>Item</th><th>Result</th><th>Technician notes</th><th>Updated</th></tr></thead>
        <tbody>{progress.checklists.map((item) => <tr key={item.id}>
          <td>{label(item.type)} · {item.checklist}</td><td>{item.item}</td>
          <td><strong>{label(item.result)}</strong></td>
          <td>{item.notes && !item.notes.startsWith("Checklist completion review:") ? item.notes : "—"}</td>
          <td>{time(item.updatedAt)}<small>{item.technician}</small></td>
        </tr>)}</tbody>
      </table></div> : <p>The technician has not saved checklist updates yet.</p>}
    </>}
    <div className="booking-progress-footer"><button type="button" onClick={refresh}>Refresh now</button></div>
  </section>;
}
