import { useEffect, useMemo, useRef, useState } from "react";
import {
  getTechnicianInspectionChecklists,
  saveTechnicianInspectionProgress,
} from "../services/inspectionChecklistService.js";
import "./TechnicianInspection.css";
import CreatableSelect from "react-select/creatable";

// make sure to get the data from backend about what statutses it must be in getChecklist api only to save latency

const STATUSES = ["Pass", "Attention", "Fail"];
const STATUS_BY_RESULT = {
  good: "Pass",
  attention_required: "Attention",
  critical: "Fail",
};

const multiSelectOptions = [
  { value: "react", label: "React" },
  { value: "ts", label: "TypeScript" },
  { value: "tailwind", label: "Tailwind CSS" },
  { value: "node", label: "Node.js" },
];

const inspectionKey = (checklistId, itemId) => `${checklistId}:${itemId}`;

function getSavedValues(entries) {
  const statuses = {};
  const notes = {};
  const photos = {};
  for (const entry of entries) {
    const results = new Map(
      (entry.results ?? []).map((result) => [result.checklistItemId, result]),
    );
    for (const item of entry.items ?? []) {
      const key = inspectionKey(entry.checklist.id, item.id);
      const result = results.get(item.id);
      if (STATUS_BY_RESULT[result?.result])
        statuses[key] = STATUS_BY_RESULT[result.result];
      notes[key] = result?.technicianNotes ?? "";
      photos[key] = result?.imageBase64 ?? "";
    }
  }
  return { statuses, notes, photos };
}

function CameraIcon() {
  return (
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
}

export default function TechnicianChecklistPanel({ assignment, details }) {
  const uploadInputRef = useRef(null);
  const uploadTargetKeyRef = useRef(null);
  const videoRef = useRef(null);
  const [checklists, setChecklists] = useState([]);
  const [activeArea, setActiveArea] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [statuses, setStatuses] = useState({});
  const [notes, setNotes] = useState({});
  const [photos, setPhotos] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [photoChooserKey, setPhotoChooserKey] = useState(null);
  const [cameraKey, setCameraKey] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const checklistAssignment = useMemo(
    () => ({
      ...assignment,
      serviceCatalogId: assignment?.catalogueId ?? details?.serviceCatalogId,
      jobServiceType: details?.jobServiceType,
    }),
    [assignment, details?.jobServiceType, details?.serviceCatalogId],
  );

  useEffect(() => {
    if (cameraKey == null) return undefined;

    let cancelled = false;
    let stream;
    setCameraError("");
    setCameraReady(false);

    const openCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Camera access is unavailable in this browser or page context.",
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        if (!cancelled)
          setCameraError(
            "Camera could not be opened. Check browser permissions or upload an image instead.",
          );
      }
    };

    openCamera();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    getTechnicianInspectionChecklists(checklistAssignment)
      .then((result) => {
        if (cancelled) return;
        const entries = Array.isArray(result) ? result : [];
        const values = getSavedValues(entries);
        setChecklists(entries);
        setStatuses(values.statuses);
        setNotes(values.notes);
        setPhotos(values.photos);
      })
      .catch((failure) => {
        if (cancelled) return;
        setChecklists([]);
        setError(failure.message || "Unable to load inspection checklists.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [checklistAssignment, attempt]);

  const items = useMemo(
    () =>
      checklists
        .flatMap(({ checklist, items: checklistItems = [], results = [] }) => {
          const resultByItem = new Map(
            results.map((result) => [result.checklistItemId, result]),
          );
          return checklistItems.map((item) => ({
            ...item,
            checklistId: checklist.id,
            checklistTitle: checklist.name || "Inspection Checklist",
            result: resultByItem.get(item.id),
          }));
        })
        .sort(
          (left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0),
        ),
    [checklists],
  );
  const areas = useMemo(
    () => [...new Set(items.map((item) => item.area).filter(Boolean))],
    [items],
  );
  const shownItems = activeArea
    ? items.filter((item) => item.area === activeArea)
    : items;
  const checklistTitle =
    details?.jobServiceType ||
    [
      ...new Set(
        checklists.map(({ checklist }) => checklist?.name).filter(Boolean),
      ),
    ].join(" · ") ||
    "Inspection Checklist";

  useEffect(() => {
    if (activeArea && !areas.includes(activeArea)) setActiveArea("");
  }, [activeArea, areas]);

  const updateStatus = (key, value) => {
    setStatuses((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setSaveError("");
  };

  const updateNote = (key, value) => {
    setMultiSelected((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setSaveError("");
  };

  const handleMultiSelectChange = (key, selectedOptions) => {
    const nextOptions = selectedOptions ?? [];
    setMultiSelections((current) => ({
      ...current,
      [key]: nextOptions,
    }));
    // Keep `notes[key]` in sync so `saveProgress` persists it
    setNotes((current) => ({
      ...current,
      [key]: nextOptions.map((opt) => opt.label).join(", "),
    }));
    setSaved(false);
    setSaveError("");
  };

  const capturePhoto = (key, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoMessage("Choose an image file to attach a photo preview.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPhotos((current) => ({ ...current, [key]: reader.result }));
      setSaved(false);
      setPhotoMessage("Photo added. Save Progress to store it.");
    };
    reader.readAsDataURL(file);
  };

  const uploadPhoto = () => {
    uploadTargetKeyRef.current = photoChooserKey;
    setPhotoChooserKey(null);
    uploadInputRef.current?.click();
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video?.videoHeight || cameraKey == null) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas
      .getContext("2d")
      ?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", 0.9);
    setPhotos((current) => ({ ...current, [cameraKey]: photo }));
    setSaved(false);
    setPhotoMessage("Photo added. Save Progress to store it.");
    setCameraKey(null);
  };

  const [customOptions, setCustomOptions] = useState([]);

  const allOptions = useMemo(
    () => [...multiSelectOptions, ...customOptions],
    [customOptions],
  );

  const handleCreateOption = (key, inputValue) => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    const existing = allOptions.find(
      (opt) => opt.label.toLowerCase() === trimmed.toLowerCase(),
    );
    const newOption = existing ?? {
      value: trimmed.toLowerCase().replace(/\s+/g, "-"),
      label: trimmed,
    };

    if (!existing) {
      setCustomOptions((current) => [...current, newOption]);
    }

    const currentRowValues = multiSelections[key] ?? [];
    const nextOptions = currentRowValues.some(
      (opt) => opt.value.toLowerCase() === newOption.value.toLowerCase(),
    )
      ? currentRowValues
      : [...currentRowValues, newOption];

    setMultiSelections((current) => ({ ...current, [key]: nextOptions }));
    setNotes((current) => ({
      ...current,
      [key]: nextOptions.map((opt) => opt.label).join(", "),
    }));
    setSaved(false);
    setSaveError("");
  };

  const saveProgress = async () => {
    setSaving(true);
    setSaved(false);
    setSaveError("");
    try {
      const updated = await saveTechnicianInspectionProgress({
        assignment: checklistAssignment,
        checklists,
        statuses,
        notes,
        images: photos,
      });
      const values = getSavedValues(updated);
      setChecklists(updated);
      setStatuses(values.statuses);
      setNotes(values.notes);
      setPhotos(values.photos);
      setSaved(true);
    } catch (failure) {
      setSaveError(failure.message || "Unable to save checklist progress.");
    } finally {
      setSaving(false);
    }
  };

  const [multiSelections, setMultiSelections] = useState({});
  const [numberValues, setNumberValues] = useState({});

  const updateNumber = (key, rawValue) => {
    if (rawValue === "" || /^-?\d*\.?\d*$/.test(rawValue)) {
      setNumberValues((current) => ({ ...current, [key]: rawValue }));
      setSaved(false);
      setSaveError("");
    }
  };

  return (
    <div className="td-page">
      <input
        ref={uploadInputRef}
        className="td-photo-input"
        type="file"
        accept="image/*"
        onChange={(event) => {
          if (uploadTargetKeyRef.current != null)
            capturePhoto(uploadTargetKeyRef.current, event);
        }}
        aria-label="Upload checklist photo"
      />
      <div className="td-head">
        <div>
          <h1>{checklistTitle}</h1>
          <p>
            <strong>{details?.vehicleMakeModel || "Vehicle"}</strong>
            <span>•</span>
            {details?.registrationNumber || "Registration unavailable"}
          </p>
        </div>
        <button
          type="button"
          className="btn-red"
          onClick={saveProgress}
          disabled={loading || saving || items.length === 0}
        >
          {saving ? "Saving…" : saved ? "Saved ✓" : "Save Progress"}
        </button>
      </div>

      {saveError && <p role="alert">{saveError}</p>}
      {photoMessage && <p role="status">{photoMessage}</p>}

      {loading ? (
        <div role="status">Loading inspection checklist…</div>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : checklists.length === 0 || items.length === 0 ? (
        <div role="status">
          No inspection checklist items were found for this booking.
        </div>
      ) : (
        <section className="td-card">
          <div className="td-tabs" role="tablist" aria-label="Checklist areas">
            <button
              type="button"
              role="tab"
              aria-selected={activeArea === ""}
              className={activeArea === "" ? "active" : ""}
              onClick={() => setActiveArea("")}
            >
              All Tests
            </button>
            {areas.map((area) => (
              <button
                key={area}
                type="button"
                role="tab"
                aria-selected={activeArea === area}
                className={activeArea === area ? "active" : ""}
                onClick={() => setActiveArea(area)}
              >
                {area}
              </button>
            ))}
          </div>

          <div className="td-table-wrap">
            <table>
              <thead>
                <tr>
                  {!activeArea && <th>Area</th>}
                  <th>Item</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Photo</th>
                </tr>
              </thead>
              <tbody>
                {shownItems.map((item) => {
                  const key = inspectionKey(item.checklistId, item.id);
                  const currentStatus = statuses[key] ?? "";
                  return (
                    <tr key={key}>
                      {!activeArea && <td>{item.area || "—"}</td>}
                      <td className="td-item">{item.checkName}</td>
                      <td>
                        <select
                          className={`td-status-select ${currentStatus.toLowerCase()}`}
                          value={currentStatus}
                          onChange={(event) =>
                            updateStatus(key, event.target.value)
                          }
                          aria-label={`Status for ${item.checkName}`}
                        >
                          <option value="">Select status</option>
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <CreatableSelect
                          isMulti
                          options={allOptions}
                          value={multiSelections[key] ?? []}
                          onChange={(selectedOptions) =>
                            handleMultiSelectChange(key, selectedOptions)
                          }
                          onCreateOption={(inputValue) =>
                            handleCreateOption(key, inputValue)
                          }
                          formatCreateLabel={(inputValue) =>
                            `Add "${inputValue}"`
                          }
                          placeholder="Select or type to add..."
                          menuPortalTarget={document.body}
                          styles={{
                            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                          }}
                        />
                      </td>
                      <td>
                        <div>
                          <input
                            type="number"
                            inputMode="decimal"
                            value={numberValues[key] ?? ""}
                            onChange={(event) =>
                              updateNumber(key, event.target.value)
                            }
                            aria-label={`Numeric value for ${item.checkName}`}
                            placeholder="0"
                            style={{ width: "60px" }}
                          />
                          <p>mm</p>
                        </div>
                      </td>
                      <td>
                        <div className="td-photo">
                          <span
                            className="td-thumb"
                            aria-label={
                              photos[key]
                                ? `Photo preview for ${item.checkName}`
                                : "No photo selected"
                            }
                            style={
                              photos[key]
                                ? { backgroundImage: `url(${photos[key]})` }
                                : undefined
                            }
                          />
                          <button
                            type="button"
                            className="td-plain"
                            aria-label={`Add photo for ${item.checkName}`}
                            onClick={() => setPhotoChooserKey(key)}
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
      )}

      {photoChooserKey != null && (
        <div
          className="cam-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPhotoChooserKey(null);
          }}
        >
          <section
            className="cam-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="photo-choice-title"
          >
            <h3 id="photo-choice-title">Add checklist photo</h3>
            <p>Would you like to upload an image or open the camera?</p>
            <div className="cam-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setPhotoChooserKey(null)}
              >
                Cancel
              </button>
              <button type="button" className="btn-ghost" onClick={uploadPhoto}>
                Upload image
              </button>
              <button
                type="button"
                className="btn-red"
                onClick={() => {
                  setCameraError("");
                  setCameraKey(photoChooserKey);
                  setPhotoChooserKey(null);
                }}
              >
                Open camera
              </button>
            </div>
          </section>
        </div>
      )}

      {cameraKey != null && (
        <div className="cam-overlay">
          <section
            className="cam-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="camera-title"
          >
            <h3 id="camera-title">Take checklist photo</h3>
            {cameraError ? (
              <div className="cam-fallback">
                <p role="alert">{cameraError}</p>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    uploadTargetKeyRef.current = cameraKey;
                    setCameraKey(null);
                    window.setTimeout(() => uploadInputRef.current?.click(), 0);
                  }}
                >
                  Upload an image instead
                </button>
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                onLoadedMetadata={() => setCameraReady(true)}
              />
            )}
            <div className="cam-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setCameraKey(null)}
              >
                Cancel
              </button>
              {!cameraError && (
                <button
                  type="button"
                  className="btn-red"
                  onClick={captureFromCamera}
                  disabled={!cameraReady}
                >
                  Take photo
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
