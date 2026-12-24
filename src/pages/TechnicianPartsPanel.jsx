import { useCallback, useEffect, useRef, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import { getBookingParts, updateBookingPartWorkStatus } from "../services/bookingPartService.js";
import "./TechnicianInspection.css";

const label = (status) => String(status || "pending").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function preparePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the photo."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Could not open the photo."));
      image.onload = () => {
        const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function TechnicianPartsPanel({ bookingId, assignmentStatus, readyOnly = false }) {
  const [parts, setParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const saveTimers = useRef(new Map());
  const saveQueue = useRef(new Map());

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setParts(await getBookingParts(bookingId));
      setError("");
    } catch (failure) {
      setError(failure.message || "Could not load parts.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => {
    for (const timer of saveTimers.current.values()) window.clearTimeout(timer);
  }, []);

  const persist = (part) => {
    window.clearTimeout(saveTimers.current.get(part.id));
    saveTimers.current.delete(part.id);
    setSavingId(part.id);
    setError("");
    const previous = saveQueue.current.get(part.id) ?? Promise.resolve();
    const request = previous.catch(() => {}).then(() =>
      updateBookingPartWorkStatus(part.id, part.workStatus || "pending",
        part.technicianNotes ?? "", part.imageBase64 ?? ""));
    saveQueue.current.set(part.id, request);
    request.then((saved) => {
      setParts((current) => current.map((row) => row.id === part.id
        && row.workStatus === part.workStatus
        && row.technicianNotes === part.technicianNotes
        && row.imageBase64 === part.imageBase64 ? saved : row));
    }).catch((failure) => {
      setError(failure.message || `Could not save ${part.name}.`);
    }).finally(() => {
      if (saveQueue.current.get(part.id) === request) {
        saveQueue.current.delete(part.id);
        setSavingId(null);
      }
    });
  };

  const update = (part, fields, delay = 0) => {
    const next = { ...part, ...fields };
    setParts((current) => current.map((row) => row.id === part.id ? next : row));
    window.clearTimeout(saveTimers.current.get(part.id));
    if (delay) saveTimers.current.set(part.id, window.setTimeout(() => persist(next), delay));
    else persist(next);
  };

  const orderedParts = [...parts].filter((part) => !readyOnly
    || ["arrived", "installed"].includes(part.status)).sort((a, b) =>
    Number(["arrived", "installed"].includes(b.status))
    - Number(["arrived", "installed"].includes(a.status)));

  return <section className="tjd-card td-page">
    <div className="tjd-parts-heading"><h2>{readyOnly ? "Repair Tasks · Arrived Parts" : "Parts"}</h2><button type="button" onClick={refresh}>Refresh</button></div>
    {loading && <Skeleton label="Loading parts" />}
    {error && <p role="alert">{error}</p>}
    {!loading && !parts.length && <p>No parts have been added to this booking.</p>}
    {!loading && readyOnly && parts.length > 0 && orderedParts.length === 0 && <p>No parts have arrived yet.</p>}
    {orderedParts.length > 0 && <div className="td-table-wrap tjd-parts-table-wrap"><table className="tjd-parts-table">
      {readyOnly ? <>
        <thead><tr><th>Item</th><th>Status</th><th>Options</th><th>Photo</th></tr></thead>
        <tbody>{orderedParts.map((part) => <tr key={part.id}>
          <td className="td-item">{part.name}<small className="tjd-part-detail">Quantity: {part.quantity} · {label(part.status)} · Customer: {label(part.customerApproval)}</small></td>
          <td><select className={`td-status-select ${part.workStatus || "pending"}`}
            aria-label={`Status for ${part.name}`} value={part.workStatus || "pending"}
            disabled={assignmentStatus !== "in_progress" || savingId === part.id || part.customerApproval !== "approved"}
            onChange={(event) => update(part, { workStatus: event.target.value })}>
            <option value="pending">Pending</option><option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select></td>
          <td className="td-options"><input type="text" className="td-notes-input"
            aria-label={`Notes for ${part.name}`} placeholder="Enter notes…" maxLength={2000}
            disabled={assignmentStatus !== "in_progress"} value={part.technicianNotes ?? ""}
            onChange={(event) => update(part, { technicianNotes: event.target.value }, 600)}
            onBlur={() => { if (saveTimers.current.has(part.id)) persist(part); }} /></td>
          <td><div className="td-photo">
            <span className="td-thumb" aria-label={part.imageBase64 ? `Photo for ${part.name}` : "No photo selected"}
              style={part.imageBase64 ? { backgroundImage: `url(${part.imageBase64})` } : undefined} />
            <label className="td-plain tjd-part-camera" aria-label={`Add photo for ${part.name}`}>
              <svg className="td-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3v11H4zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 0 0-7 0" />
              </svg>
              <input className="td-photo-input" type="file" accept="image/*" capture="environment"
                disabled={assignmentStatus !== "in_progress"}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  try { update(part, { imageBase64: await preparePhoto(file) }); }
                  catch (failure) { setError(failure.message || "Could not add photo."); }
                }} />
            </label>
          </div></td>
        </tr>)}</tbody>
      </> : <>
        <thead><tr><th>Part</th><th>Quantity</th><th>Order status</th><th>Work status</th></tr></thead>
        <tbody>{orderedParts.map((part) => <tr key={part.id}>
          <td>{part.name}<small className="tjd-part-detail">Customer: {label(part.customerApproval)}</small></td><td>{part.quantity}</td><td>{label(part.status)}</td>
          <td><select aria-label={`Work status for ${part.name}`} value={part.workStatus || "pending"}
            disabled={assignmentStatus !== "in_progress" || savingId === part.id || part.customerApproval !== "approved"}
            onChange={(event) => update(part, { workStatus: event.target.value })}>
            <option value="pending">Pending</option><option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select></td>
        </tr>)}</tbody>
      </>}
    </table></div>}
  </section>;
}
