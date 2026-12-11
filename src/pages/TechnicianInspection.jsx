import PopupFormHeader from "../components/PopupFormHeader.jsx";
import { useEffect, useRef, useState } from "react";
import "./TechnicianInspection.css";

/* ---------- data ---------- */
const item = (name, note = "No issues") => ({ name, note });

const SECTIONS = {
  "Front Suspension": [
    item("Shock Absorbers", "Slight leakage on right"),
    item("Control Arms"),
    item("Ball Joints", "Wear observed"),
    item("Bushings"),
    item("Springs"),
    item("Top Mounts", "Cracked mount"),
  ],
  "Rear Suspension": [
    item("Shock Absorbers"),
    item("Control Arms"),
    item("Bushings", "Wear observed"),
    item("Springs"),
  ],
  Steering: [
    item("Steering Rack"),
    item("Tie Rod Ends"),
    item("Steering Column"),
  ],
  Brakes: [
    item("Front Pads"),
    item("Rear Pads"),
    item("Discs"),
    item("Brake Fluid"),
  ],
  Tyres: [
    item("Front Left"),
    item("Front Right"),
    item("Rear Left"),
    item("Rear Right"),
  ],
  "Additional Checks": [item("Underbody"), item("Wheel Alignment")],
};

const STATUSES = ["Pass", "Attention", "Fail"];
const STORAGE_KEY = "suspensionInspectionProgress";

const readSaved = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
};

const CameraIcon = () => (
  <svg
    className="td-icon"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path d="M4 8h3l2-3h6l2 3h3v11H4zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0" />
  </svg>
);

/* ---------- page content ---------- */
export default function TechnicianInspection() {
  const [tab, setTab] = useState(Object.keys(SECTIONS)[0]);
  const [statuses, setStatuses] = useState(() => readSaved().statuses || {});
  const [notes, setNotes] = useState(() => readSaved().notes || {});
  const [photos, setPhotos] = useState({});
  const [cameraFor, setCameraFor] = useState(null); // { key, name }
  const [saved, setSaved] = useState(false);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  useEffect(
    () => () => Object.values(photosRef.current).forEach(URL.revokeObjectURL),
    [],
  );

  const update = (setter) => (key, value) => {
    setter((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };
  const setStatus = update(setStatuses);
  const setNote = update(setNotes);

  const setPhoto = (key, url) => {
    if (photos[key]) URL.revokeObjectURL(photos[key]);
    update(setPhotos)(key, url);
    setCameraFor(null);
  };

  const save = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ statuses, notes }));
    setSaved(true);
  };

  return (
    <div className="td-page">
      <div className="td-head">
        <div>
          <h1>Suspension Inspection Checklist</h1>
          <p>
            <strong>Hyundai Creta</strong> <span>•</span> TS08AB1234
          </p>
        </div>
        <button className="btn-red" onClick={save}>
          {saved ? "Saved ✓" : "Save Progress"}
        </button>
      </div>

      <section className="td-card">
        <div className="td-tabs" role="tablist">
          {Object.keys(SECTIONS).map((name) => (
            <button
              key={name}
              role="tab"
              aria-selected={tab === name}
              className={tab === name ? "active" : ""}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="td-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Photo</th>
              </tr>
            </thead>
            <tbody>
              {SECTIONS[tab].map(({ name, note }) => {
                const key = `${tab}:${name}`;
                const current = statuses[key] ?? "Pass";
                return (
                  <tr key={key}>
                    <td className="td-item">{name}</td>
                    <td>
                      <div className="td-status">
                        {STATUSES.map((s) => (
                          <button
                            key={s}
                            aria-pressed={current === s}
                            className={`${s.toLowerCase()} ${current === s ? "on" : ""}`}
                            onClick={() => setStatus(key, s)}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <input
                        className="td-note"
                        value={notes[key] ?? note}
                        onChange={(e) => setNote(key, e.target.value)}
                        aria-label={`Notes for ${name}`}
                      />
                    </td>
                    <td>
                      <div className="td-photo">
                        <span
                          className="td-thumb"
                          style={
                            photos[key]
                              ? { backgroundImage: `url(${photos[key]})` }
                              : undefined
                          }
                        />
                        <button
                          className="td-plain"
                          aria-label={`Take photo for ${name}`}
                          onClick={() => setCameraFor({ key, name })}
                        >
                          <CameraIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {cameraFor && (
        <CameraCapture
          title={cameraFor.name}
          onCapture={(url) => setPhoto(cameraFor.key, url)}
          onClose={() => setCameraFor(null)}
        />
      )}
    </div>
  );
}

/* ---------- camera popup (live camera, falls back to native picker) ---------- */
function CameraCapture({ title, onCapture, onClose }) {
  const videoRef = useRef(null);
  const hasCamera = !!navigator.mediaDevices?.getUserMedia;
  const [fallback, setFallback] = useState(!hasCamera);
  const [error, setError] = useState(
    hasCamera
      ? ""
      : "Camera is not available on this page (it needs https or localhost).",
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (fallback) return;
    let stream;
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        videoRef.current.srcObject = s;
        setReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err.name === "NotFoundError"
            ? "No camera was found on this device."
            : "Camera access is blocked. Click the camera icon in the address bar, choose Allow, then try again.",
        );
        setFallback(true);
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [fallback]);

  const done = (blob) => blob && onCapture(URL.createObjectURL(blob));

  const snap = () => {
    const v = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d").drawImage(v, 0, 0);
    canvas.toBlob(done, "image/jpeg", 0.9);
  };

  return (
    <div
      className="cam-overlay"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo for ${title}`}
    >
      <div className="cam-box">
        <PopupFormHeader title={title} onClose={onClose} />

        {fallback ? (
          <div className="cam-fallback">
            <p>{error}</p>
            {hasCamera && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setError("");
                  setFallback(false);
                }}
              >
                Try camera again
              </button>
            )}
            <label className="btn-ghost">
              Choose a photo instead
              <input
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => done(e.target.files[0])}
              />
            </label>
          </div>
        ) : (
          <video ref={videoRef} autoPlay playsInline muted />
        )}

        <div className="cam-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          {!fallback && (
            <button
              type="button"
              className="btn-red"
              disabled={!ready}
              onClick={snap}
            >
              Capture
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
