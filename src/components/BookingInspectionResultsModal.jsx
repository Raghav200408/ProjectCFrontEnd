import { useEffect, useRef, useState } from "react";
import { getBookingInspectionResults } from "../services/bookingService.js";

const resultLabels = {
  good: "Pass",
  attention_required: "Attention",
  critical: "Fail",
  not_checked: "Not checked",
  not_applicable: "N/A",
};

const imageSource = (value) => {
  if (!value) return "";
  return value.startsWith("data:") ? value : `data:image/jpeg;base64,${value}`;
};

function BookingInspectionResultsModal({ booking, onClose }) {
  const dialogRef = useRef(null);
  const photoDialogRef = useRef(null);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    const dialog = photoDialogRef.current;
    if (selectedPhoto) dialog?.showModal();
    else if (dialog?.open) dialog.close();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [selectedPhoto]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    getBookingInspectionResults(booking.id, booking.completedTechnicianProfileIds)
      .then((rows) => {
        if (!cancelled) setResults(rows);
      })
      .catch((failure) => {
        if (!cancelled) setError(failure.message || "Unable to load inspection results.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [booking.completedTechnicianProfileIds, booking.id, attempt]);

  const closePhoto = () => setSelectedPhoto(null);
  const hasMultipleTechnicians = new Set(results.map((row) => row.technicianProfileId).filter(Boolean)).size > 1;

  return (
    <>
      <dialog
        ref={dialogRef}
        className="booking-modal booking-results-modal"
        aria-labelledby="booking-results-title"
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
      >
        <div className="booking-modal-header">
          <div>
            <h2 id="booking-results-title">Inspection Checklist Results</h2>
            <p>{booking.bookingReference}</p>
          </div>
          <button type="button" aria-label="Close inspection results" onClick={onClose}>×</button>
        </div>

        {loading ? (
          <p role="status">Loading inspection results…</p>
        ) : error ? (
          <div className="booking-form-error" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
          </div>
        ) : results.length === 0 ? (
          <p className="booking-results-empty" role="status">
            No checklist items have a selected result for this completed job.
          </p>
        ) : (
          <div className="booking-results-table-wrap">
            <table className="booking-results-table">
              <thead>
                <tr>
                  <th scope="col">Checklist</th>
                  <th scope="col">Area</th>
                  <th scope="col">Item</th>
                  <th scope="col">Result</th>
                  <th scope="col">Technician Notes</th>
                  <th scope="col">Photo</th>
                  {hasMultipleTechnicians && <th scope="col">Technician</th>}
                </tr>
              </thead>
              <tbody>
                {results.map((row) => {
                  const source = imageSource(row.imageBase64);
                  const label = resultLabels[row.result] ?? row.result ?? "Not checked";
                  return (
                    <tr key={`${row.technicianProfileId ?? "tech"}:${row.bookingInspectionId ?? "saved"}:${row.id}`}>
                      <td>{row.checklistName || "Inspection Checklist"}</td>
                      <td>{row.area || "—"}</td>
                      <td>{row.checkName || `Checklist item #${row.checklistItemId ?? "—"}`}</td>
                      <td><span className={`booking-result-status booking-result-status--${String(row.result ?? "not_checked").toLowerCase()}`}>{label}</span></td>
                      <td className="booking-result-notes">{row.technicianNotes || "—"}</td>
                      <td>
                        {source ? (
                          <button
                            type="button"
                            className="booking-result-photo"
                            onClick={() => setSelectedPhoto({ src: source, alt: `${row.checkName || "Checklist item"} photo` })}
                            aria-label={`View uploaded photo for ${row.checkName || "checklist item"}`}
                          >
                            <img src={source} alt="" />
                            <span>View photo</span>
                          </button>
                        ) : "—"}
                      </td>
                      {hasMultipleTechnicians
                        && <td>{row.technicianEmployeeCode || `Technician #${row.technicianProfileId}`}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="booking-modal-actions">
          <button type="button" onClick={onClose}>Close</button>
        </div>
      </dialog>

      <dialog
        ref={photoDialogRef}
        className="booking-photo-modal"
        aria-label="Uploaded checklist photo"
        onCancel={(event) => {
          event.preventDefault();
          closePhoto();
        }}
      >
        {selectedPhoto && <img src={selectedPhoto.src} alt={selectedPhoto.alt} />}
        <button type="button" onClick={closePhoto}>Close photo</button>
      </dialog>
    </>
  );
}

export default BookingInspectionResultsModal;
