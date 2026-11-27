import { useEffect, useMemo, useRef, useState } from "react";
import CreatableSelect from "react-select/creatable";
import {
  getInspectionDefinition,
  getInspectionTypes,
  readTechnicianInspectionDraft,
  technicianInspectionDraftKey,
} from "../services/inspectionChecklistService.js";
import "./TechnicianInspection.css";

const STATUSES = [
  "Pass",
  "Fail",
  "Suggest Upgrade",
  "Urgent Upgrade",
  "Client Concern",
  "Not applicable",
];

function itemKey(item) {
  return `${item.checklistId}:${item.id}`;
}

function optionLabel(option) {
  return typeof option === "string" ? option : option?.reason ?? "";
}

function CameraIcon() {
  return (
    <svg className="td-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 0 0-7 0" />
    </svg>
  );
}

function resizeImage(dataUrl) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const maxDimension = 1280;
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}

export default function TechnicianChecklistPanel({ assignment, details }) {
  const uploadInputRef = useRef(null);
  const uploadTargetKeyRef = useRef(null);
  const videoRef = useRef(null);
  const draftKey = technicianInspectionDraftKey(assignment);
  const [draft, setDraft] = useState(() => readTechnicianInspectionDraft(assignment));
  const draftRef = useRef(draft);
  const [inspections, setInspections] = useState([]);
  const [inspectionLoading, setInspectionLoading] = useState(true);
  const [inspectionError, setInspectionError] = useState("");
  const [inspectionAttempt, setInspectionAttempt] = useState(0);
  const [selectedInspectionId, setSelectedInspectionId] = useState(draft.selectedInspectionId);
  const [definition, setDefinition] = useState(null);
  const [definitionLoading, setDefinitionLoading] = useState(false);
  const [definitionError, setDefinitionError] = useState("");
  const [selectedChecklistName, setSelectedChecklistName] = useState(draft.selectedChecklistName);
  const [storageError, setStorageError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [photoChooserKey, setPhotoChooserKey] = useState(null);
  const [cameraKey, setCameraKey] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    const restored = readTechnicianInspectionDraft(assignment);
    draftRef.current = restored;
    setDraft(restored);
    setSelectedInspectionId(restored.selectedInspectionId);
    setSelectedChecklistName(restored.selectedChecklistName);
  }, [draftKey]);

  const updateDraft = (updater) => {
    const current = draftRef.current;
    const next = typeof updater === "function" ? updater(current) : updater;
    draftRef.current = next;
    setDraft(next);
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(next));
      setStorageError("");
    } catch {
      setStorageError("This checklist draft is too large to save in this browser tab. Choose a smaller photo, then try again.");
    }
  };

  useEffect(() => {
    let cancelled = false;
    setInspectionLoading(true);
    setInspectionError("");
    getInspectionTypes()
      .then((result) => {
        if (!cancelled) setInspections(result);
      })
      .catch((failure) => {
        if (!cancelled) setInspectionError(failure.message || "Unable to load inspections.");
      })
      .finally(() => {
        if (!cancelled) setInspectionLoading(false);
      });
    return () => { cancelled = true; };
  }, [inspectionAttempt]);

  useEffect(() => {
    if (selectedInspectionId == null) {
      setDefinition(null);
      return undefined;
    }
    let cancelled = false;
    setDefinitionLoading(true);
    setDefinitionError("");
    setDefinition(null);
    getInspectionDefinition(selectedInspectionId)
      .then((result) => {
        if (!cancelled) setDefinition(result);
      })
      .catch((failure) => {
        if (!cancelled) setDefinitionError(failure.message || "Unable to load this inspection's checklists.");
      })
      .finally(() => {
        if (!cancelled) setDefinitionLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedInspectionId]);

  const checklistGroups = useMemo(() => {
    if (!definition) return [];
    return Object.entries(definition).map(([name, itemMap]) => ({
      name,
      items: Object.entries(itemMap ?? {}).map(([checkName, config]) => ({
        id: config.checklistItemId,
        checklistId: config.checklistId,
        checklistName: name,
        checkName,
        options: config.options ?? [],
        measurable: config.measurable ?? [],
      })),
    }));
  }, [definition]);

  const selectedChecklist = checklistGroups.find((group) => group.name === selectedChecklistName) ?? null;

  const updateItem = (item, patch) => {
    const key = itemKey(item);
    const currentEntry = draftRef.current.entries[key] ?? {
      inspectionId: selectedInspectionId,
      checklistId: item.checklistId,
      checklistName: item.checklistName,
      checklistItemId: item.id,
      itemName: item.checkName,
      status: "",
      selectedOptions: [],
      photo: "",
      measurements: item.measurable.map((measurement) => ({
        checklistItemReasonId: measurement.checklistItemReasonId,
        reason: measurement.reason,
        value: "",
        unit: measurement.unit ?? "",
      })),
    };
    updateDraft((current) => ({
      ...current,
      entries: {
        ...current.entries,
        [key]: { ...currentEntry, ...patch, touched: true },
      },
    }));
  };

  const selectInspection = (inspection) => {
    setSelectedInspectionId(inspection.id);
    setSelectedChecklistName(null);
    updateDraft((current) => ({
      ...current,
      selectedInspectionId: inspection.id,
      selectedChecklistName: null,
    }));
  };

  const selectChecklist = (name) => {
    setSelectedChecklistName(name);
    updateDraft((current) => ({ ...current, selectedChecklistName: name }));
  };

  const handlePhotoFile = (key, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoMessage("Choose an image file to attach a photo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const photo = await resizeImage(reader.result);
      const item = selectedChecklist?.items.find((entry) => itemKey(entry) === key);
      if (item) updateItem(item, { photo });
      setPhotoMessage("Photo added and saved to this tab's checklist draft.");
    };
    reader.readAsDataURL(file);
  };

  const openUpload = () => {
    uploadTargetKeyRef.current = photoChooserKey;
    setPhotoChooserKey(null);
    uploadInputRef.current?.click();
  };

  useEffect(() => {
    if (cameraKey == null) return undefined;
    let cancelled = false;
    let stream;
    setCameraError("");
    setCameraReady(false);
    const openCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera access is unavailable in this browser or page context.");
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
        if (!cancelled) setCameraError("Camera could not be opened. Check browser permissions or upload an image instead.");
      }
    };
    openCamera();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraKey]);

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video?.videoHeight || cameraKey == null) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", 0.78);
    const item = selectedChecklist?.items.find((entry) => itemKey(entry) === cameraKey);
    if (item) updateItem(item, { photo });
    setPhotoMessage("Photo added and saved to this tab's checklist draft.");
    setCameraKey(null);
  };

  return (
    <div className="td-page">
      <input
        ref={uploadInputRef}
        className="td-photo-input"
        type="file"
        accept="image/*"
        onChange={(event) => {
          if (uploadTargetKeyRef.current != null) handlePhotoFile(uploadTargetKeyRef.current, event);
        }}
        aria-label="Upload checklist photo"
      />

      <div className="td-head">
        <div>
          <h1>Inspection Checklist</h1>
          <p>
            <strong>{details?.vehicleMakeModel || "Vehicle"}</strong>
            <span>•</span>
            {details?.registrationNumber || "Registration unavailable"}
          </p>
        </div>
        <p className="td-autosave-note">Changes save automatically for this tab.</p>
      </div>

      {storageError && <p role="alert">{storageError}</p>}
      {photoMessage && <p role="status">{photoMessage}</p>}

      {inspectionLoading ? (
        <div role="status">Loading inspection types…</div>
      ) : inspectionError ? (
        <div role="alert">
          <p>{inspectionError}</p>
          <button type="button" className="btn-ghost" onClick={() => setInspectionAttempt((current) => current + 1)}>Try again</button>
        </div>
      ) : inspections.length === 0 ? (
        <div role="status">No inspection types are available.</div>
      ) : (
        <>
          <div className="td-inspection-picker" aria-label="Inspection types">
            {inspections.map((inspection) => (
              <button
                key={inspection.id}
                type="button"
                className={String(selectedInspectionId) === String(inspection.id) ? "active" : ""}
                onClick={() => selectInspection(inspection)}
              >
                {inspection.name}
              </button>
            ))}
          </div>

          {definitionLoading ? (
            <div role="status">Loading checklists…</div>
          ) : definitionError ? (
            <div role="alert">{definitionError}</div>
          ) : selectedInspectionId == null ? (
            <div role="status">Select an inspection type to view its checklists.</div>
          ) : checklistGroups.length === 0 ? (
            <div role="status">No checklists were found for this inspection.</div>
          ) : (
            <>
              <nav className="td-checklist-picker" aria-label="Checklists">
                {checklistGroups.map((group) => (
                  <button
                    key={group.name}
                    type="button"
                    className={selectedChecklistName === group.name ? "active" : ""}
                    onClick={() => selectChecklist(group.name)}
                  >
                    {group.name}
                  </button>
                ))}
              </nav>

              {!selectedChecklist ? (
                <div role="status">Select a checklist to open its items.</div>
              ) : selectedChecklist.items.length === 0 ? (
                <div role="status">This checklist has no active items.</div>
              ) : (
                <section className="td-checklist-content">
                  <h2>{selectedChecklist.name}</h2>
                  <div className="td-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Measurement or options</th>
                          <th>Status</th>
                          <th>Photo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedChecklist.items.map((item) => {
                          const key = itemKey(item);
                          const entry = draft.entries[key] ?? {};
                          const measurementValues = item.measurable.map((measurement) =>
                            entry.measurements?.find((saved) =>
                              String(saved.checklistItemReasonId) === String(measurement.checklistItemReasonId),
                            ) ?? entry.measurements?.find((saved) => saved.reason === measurement.reason) ?? {
                              checklistItemReasonId: measurement.checklistItemReasonId,
                              reason: measurement.reason,
                              value: "",
                              unit: measurement.unit ?? "",
                            },
                          );
                          const optionValues = (entry.selectedOptions ?? []).map((selected) => {
                            const reason = optionLabel(selected);
                            const reasonId = typeof selected === "string"
                              ? null
                              : selected?.checklistItemReasonId ?? null;
                            return {
                              value: reasonId == null ? `custom:${reason}` : `reason:${reasonId}`,
                              label: reason,
                              reason,
                              checklistItemReasonId: reasonId,
                            };
                          });
                          return (
                            <tr key={key}>
                              <td className="td-item">{item.checkName}</td>
                              <td>
                                {item.measurable.length > 0 ? (
                                  <div className="td-measurements">
                                    {measurementValues.map((measurement, index) => (
                                      <div className="td-measurement" key={`${key}:measure:${index}`}>
                                        <label>
                                          <span>{measurement.reason}</span>
                                          <input
                                            type="number"
                                            inputMode="decimal"
                                            step="0.001"
                                            value={measurement.value}
                                            onChange={(event) => {
                                              const next = [...measurementValues];
                                              next[index] = { ...measurement, value: event.target.value };
                                              updateItem(item, { measurements: next });
                                            }}
                                            aria-label={`${measurement.reason} measurement`}
                                          />
                                        </label>
                                        <label>
                                          <span>Unit</span>
                                          <input
                                            type="text"
                                            maxLength={30}
                                            value={measurement.unit}
                                            onChange={(event) => {
                                              const next = [...measurementValues];
                                              next[index] = { ...measurement, unit: event.target.value };
                                              updateItem(item, { measurements: next });
                                            }}
                                            aria-label={`Unit for ${measurement.reason}`}
                                          />
                                        </label>
                                      </div>
                                    ))}
                                  </div>
                                ) : item.options.length > 0 ? (
                                  <CreatableSelect
                                    isMulti
                                    options={item.options.map((option) => ({
                                      value: `reason:${option.checklistItemReasonId}`,
                                      label: option.reason,
                                      reason: option.reason,
                                      checklistItemReasonId: option.checklistItemReasonId,
                                    }))}
                                    value={optionValues}
                                    onChange={(selected) => updateItem(item, {
                                      selectedOptions: (selected ?? []).map((option) => ({
                                        checklistItemReasonId: option.checklistItemReasonId ?? null,
                                        reason: option.reason ?? option.label,
                                      })),
                                    })}
                                    onCreateOption={(inputValue) => {
                                      const value = inputValue.trim();
                                      if (!value) return;
                                      const existing = entry.selectedOptions ?? [];
                                      const alreadySelected = existing.some(
                                        (option) => optionLabel(option).toLocaleLowerCase() === value.toLocaleLowerCase(),
                                      );
                                      if (!alreadySelected) {
                                        updateItem(item, {
                                          selectedOptions: [...existing, { checklistItemReasonId: null, reason: value }],
                                        });
                                      }
                                    }}
                                    formatCreateLabel={(inputValue) => `Create "${inputValue}"`}
                                    placeholder="Select options…"
                                    menuPortalTarget={document.body}
                                    styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
                                  />
                                ) : (
                                  <span>—</span>
                                )}
                              </td>
                              <td>
                                <select
                                  className={`td-status-select ${(entry.status ?? "").toLowerCase().replaceAll(" ", "-")}`}
                                  value={entry.status ?? ""}
                                  onChange={(event) => updateItem(item, { status: event.target.value })}
                                  aria-label={`Status for ${item.checkName}`}
                                >
                                  <option value="">Select status</option>
                                  {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                                </select>
                              </td>
                              <td>
                                <div className="td-photo">
                                  <span
                                    className="td-thumb"
                                    aria-label={entry.photo ? `Photo preview for ${item.checkName}` : "No photo selected"}
                                    style={entry.photo ? { backgroundImage: `url(${entry.photo})` } : undefined}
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
            </>
          )}
        </>
      )}

      {photoChooserKey != null && (
        <div className="cam-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setPhotoChooserKey(null);
        }}>
          <section className="cam-box" role="dialog" aria-modal="true" aria-labelledby="photo-choice-title">
            <h3 id="photo-choice-title">Add checklist photo</h3>
            <p>Would you like to upload an image or open the camera?</p>
            <div className="cam-actions">
              <button type="button" className="btn-ghost" onClick={() => setPhotoChooserKey(null)}>Cancel</button>
              <button type="button" className="btn-ghost" onClick={openUpload}>Upload image</button>
              <button type="button" className="btn-red" onClick={() => {
                setCameraError("");
                setCameraKey(photoChooserKey);
                setPhotoChooserKey(null);
              }}>Open camera</button>
            </div>
          </section>
        </div>
      )}

      {cameraKey != null && (
        <div className="cam-overlay">
          <section className="cam-box" role="dialog" aria-modal="true" aria-labelledby="camera-title">
            <h3 id="camera-title">Take checklist photo</h3>
            {cameraError ? (
              <div className="cam-fallback">
                <p role="alert">{cameraError}</p>
                <button type="button" className="btn-ghost" onClick={() => {
                  uploadTargetKeyRef.current = cameraKey;
                  setCameraKey(null);
                  window.setTimeout(() => uploadInputRef.current?.click(), 0);
                }}>Upload an image instead</button>
              </div>
            ) : (
              <video ref={videoRef} autoPlay playsInline onLoadedMetadata={() => setCameraReady(true)} />
            )}
            <div className="cam-actions">
              <button type="button" className="btn-ghost" onClick={() => setCameraKey(null)}>Cancel</button>
              {!cameraError && <button type="button" className="btn-red" onClick={captureFromCamera} disabled={!cameraReady}>Take photo</button>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
