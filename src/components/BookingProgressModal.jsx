import { useCallback, useEffect, useState } from "react";
import Skeleton from "./Skeleton.jsx";
import { apiRequest } from "../services/apiClient.js";
import { decideBookingPartApproval } from "../services/bookingPartService.js";
import { bookingStatusLabel, customerBookingStatusLabel } from "../utils/bookingStatus.js";
import "../styles/BookingProgress.css";

const label = (value) => String(value || "Pending").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const time = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
const price = (value, currency) => value == null ? "—" : new Intl.NumberFormat("en-IN", {
  style: "currency", currency: currency || "INR",
}).format(Number(value));

export default function BookingProgressModal({ booking, customerSummary = false }) {
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState(null);
  const [savingPartId, setSavingPartId] = useState(null);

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

  const decidePart = async (partId, decision) => {
    setSavingPartId(partId);
    setError("");
    try {
      await decideBookingPartApproval(partId, decision);
      await refresh();
    } catch (failure) {
      setError(failure.message || "Could not save your part decision.");
    } finally {
      setSavingPartId(null);
    }
  };

  useEffect(() => {
    refresh();
    if (customerSummary) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [refresh, customerSummary]);

  return <section className="booking-progress-content" aria-label="Booking progress">
    {loading && <Skeleton label="Loading progress" />}
    {error && <p className="booking-form-error" role="alert">{error}</p>}
    {progress && <>
      <div className="booking-progress-summary">
        <div><span>Booking status</span><strong>{customerSummary ? customerBookingStatusLabel(progress.status) : bookingStatusLabel(progress.status)}</strong>{booking.rescheduledAt && <small className="booking-rescheduled-note">Rescheduled appointment</small>}</div>
        {!customerSummary && <div><span>Last checked</span><strong>{time(lastChecked)}</strong></div>}
      </div>
      <h3>Technician</h3>
      {progress.assignments.length ? progress.assignments.map((assignment, index) =>
        <div className="booking-progress-assignment" key={index}>
          <strong>{assignment.technician}</strong><span>{label(assignment.status)}</span>
          <small>Updated {time(assignment.updatedAt)}</small>
        </div>) : <p>No technician assigned yet.</p>}
      <h3>Parts</h3>
      {customerSummary && progress.parts?.length > 0 && <p>Review and approve each quoted part separately. Your decision applies only to that part.</p>}
      {progress.parts?.length ? <div className="booking-progress-table-wrap"><table className="booking-progress-table">
        <thead><tr><th>Part</th><th>Quantity</th><th>Quoted price</th><th>Status</th><th>Customer approval</th></tr></thead>
        <tbody>{progress.parts.map((part) => <tr key={part.id}>
          <td>{part.name}</td><td>{part.quantity}</td>
          <td><strong>{price(part.unitPrice, booking.currency)}</strong><small>per item</small></td>
          <td>
            <strong>Order: {label(part.orderStatus || "requested")}</strong>
            <small>Work: {label(part.workStatus || "pending")}</small>
            <small>Updated {time(part.updatedAt)}</small>
          </td>
          <td>
            <strong>{label(part.customerApproval)}</strong>
            {customerSummary && part.orderStatus === "requested" && <div className="booking-part-approval-actions">
              {part.customerApproval !== "approved" && <button type="button" aria-label={`Approve ordering and installation of ${part.name}`} disabled={savingPartId === part.id} onClick={() => decidePart(part.id, "approved")}>Approve this part</button>}
              {part.customerApproval !== "declined" && <button type="button" aria-label={`Decline ${part.name}`} disabled={savingPartId === part.id} onClick={() => decidePart(part.id, "declined")}>Decline this part</button>}
            </div>}
          </td>
        </tr>)}</tbody>
        <tfoot><tr>
          <th colSpan={2} scope="row">Final quoted parts amount</th>
          <td><strong>{price(progress.parts
            .filter((part) => part.orderStatus !== "cancelled" && part.customerApproval !== "declined")
            .reduce((total, part) => total + (Number(part.quantity) || 0) * (Number(part.unitPrice) || 0), 0), booking.currency)}</strong></td>
          <td colSpan={2}><small>Declined and cancelled parts excluded</small></td>
        </tr></tfoot>
      </table></div> : <p>No parts have been added to this booking.</p>}
      {!customerSummary && <><h3>Checklist activity</h3>
      {progress.checklists.length ? <div className="booking-progress-table-wrap"><table className="booking-progress-table">
        <thead><tr><th>Checklist</th><th>Item</th><th>Result</th><th>Technician notes</th><th>Updated</th></tr></thead>
        <tbody>{progress.checklists.map((item) => <tr key={item.id}>
          <td>{label(item.type)} · {item.checklist}</td><td>{item.item}</td>
          <td><strong>{label(item.result)}</strong></td>
          <td>{item.notes && !item.notes.startsWith("Checklist completion review:") ? item.notes : "—"}</td>
          <td>{time(item.updatedAt)}<small>{item.technician}</small></td>
        </tr>)}</tbody>
      </table></div> : <p>The technician has not saved checklist updates yet.</p>}</>}
    </>}
    <div className="booking-progress-footer"><button type="button" onClick={refresh}>Refresh now</button></div>
  </section>;
}
