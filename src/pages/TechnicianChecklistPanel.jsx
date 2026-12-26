import PopupFormHeader from "../components/PopupFormHeader.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChecklistItemVideos } from "../components/InspectionVideos.jsx";
import { useInspectionVideos } from "../hooks/useInspectionVideos.js";
import "../styles/InspectionVideos.css";
import CreatableSelect from "react-select/creatable";
import { components as selectComponents } from "react-select";
import {
  getInspectionDefinition,
  getInspectionTypes,
  inspectionTypeOf,
  readTechnicianInspectionDraft,
  saveTechnicianInspectionProgress,
  technicianInspectionDraftKey,
} from "../services/inspectionChecklistService.js";
import "./TechnicianInspection.css";

const INSPECTION_STATUSES = [
  "Pass",
  "Fail",
  "Suggest Upgrade",
  "Urgent Upgrade",
  "Client Concern",
  "Not applicable",
];

const SERVICE_STATUSES = ["Done", "Replaced", "Suggest Upgrade", "Not Applicable"];

function itemKey(item) {
  return `${item.checklistId}:${item.id}`;
}

function optionLabel(option) {
  return typeof option === "string" ? option : option?.reason ?? "";
}

// A selected option chip whose text the technician can click and change.
// The change is sent to selectProps.onEditOption(option, newText).
function EditableMultiValueLabel(props) {
  const { data, selectProps } = props;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const finishedRef = useRef(false);

  // Keep react-select from opening the menu or removing chips while the chip is edited.
  const stop = (event) => event.stopPropagation();

  if (!editing) {
    return (
      <selectComponents.MultiValueLabel {...props}>
        <span
          className="td-option-label"
          title={`${data.label} (click to edit)`}
          onMouseDown={(event) => {
            event.stopPropagation();
            event.preventDefault();
          }}
          onClick={() => {
            finishedRef.current = false;
            setText(data.label);
            setEditing(true);
          }}
        >
          {props.children}
        </span>
      </selectComponents.MultiValueLabel>
    );
  }

  const finish = (save) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setEditing(false);
    if (save) selectProps.onEditOption?.(data, text);
  };

  return (
    <input
      className="td-option-edit"
      autoFocus
      value={text}
      size={1}
      maxLength={200}
      onChange={(event) => setText(event.target.value)}
      onMouseDown={stop}
      onClick={stop}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          finish(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => finish(true)}
      aria-label={`Edit option ${data.label}`}
    />
  );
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

const PANEL_TEXT = {
  inspection: {
    title: "Inspection Checklist",
    kind: "inspection",
    loading: "Loading inspection types…",
    empty: "No inspection types are available.",
    select: "Select an inspection type to view its checklists.",
    statuses: INSPECTION_STATUSES,
  },
  service: {
    title: "Service Checklist",
    kind: "service",
    loading: "Loading service checklists…",
    empty: "No service checklists are available.",
    select: "Select a service to view its checklists.",
    statuses: SERVICE_STATUSES,
  },
};

export default function TechnicianChecklistPanel({ assignment, details, type = "inspection" }) {
  const text = PANEL_TEXT[type] ?? PANEL_TEXT.inspection;
  const uploadInputRef = useRef(null);
  const uploadTargetKeyRef = useRef(null);
  const videoRef = useRef(null);
  const draftKey = technicianInspectionDraftKey(assignment, type);
  const [draft, setDraft] = useState(() => readTechnicianInspectionDraft(assignment, type));
  const draftRef = useRef(draft);
  const saveTimersRef = useRef(new Map());
  const saveQueueRef = useRef(Promise.resolve());
  const [serverSaveError, setServerSaveError] = useState("");
  const [inspections, setInspections] = useState([]);
  const [inspectionLoading, setInspectionLoading] = useState(true);
  const [inspectionError, setInspectionError] = useState("");
  const [inspectionAttempt, setInspectionAttempt] = useState(0);
  const [chosenInspectionId, setSelectedInspectionId] = useState(draft.selectedInspectionId);
  const [definition, setDefinition] = useState(null);
  const [definitions, setDefinitions] = useState({});
  const [definitionLoading, setDefinitionLoading] = useState(false);
  const [definitionError, setDefinitionError] = useState("");
  const [selectedChecklistName, setSelectedChecklistName] = useState(draft.selectedChecklistName);
  const [storageError, setStorageError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [photoChooserKey, setPhotoChooserKey] = useState(null);
  const [cameraKey, setCameraKey] = useState(null);
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  // Videos are uploaded at once to Cloudinary and listed from the server; they are not in the tab draft.
  const media = useInspectionVideos(assignment?.bookingId);

  useEffect(() => {
    const restored = readTechnicianInspectionDraft(assignment, type);
    draftRef.current = restored;
    setDraft(restored);
    setSelectedInspectionId(restored.selectedInspectionId);
    setSelectedChecklistName(restored.selectedChecklistName);
  }, [draftKey]);

  useEffect(() => () => {
    for (const [key, timer] of saveTimersRef.current) {
      window.clearTimeout(timer);
      const [checklistId, checklistItemId] = key.split(":");
      saveQueueRef.current = saveQueueRef.current.catch(() => {}).then(() =>
        saveTechnicianInspectionProgress(assignment, { checklistId, checklistItemId }));
    }
    saveTimersRef.current.clear();
  }, [assignment, draftKey]);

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
        if (!cancelled) {
          setInspections(result.filter((inspection) => inspectionTypeOf(inspection) === type));
        }
      })
      .catch((failure) => {
        if (!cancelled) setInspectionError(failure.message || "Unable to load inspections.");
      })
      .finally(() => {
        if (!cancelled) setInspectionLoading(false);
      });
    return () => { cancelled = true; };
  }, [inspectionAttempt, type]);

  // Use the saved choice only if it belongs to this tab. With one option, select it automatically.
  const selectedInspectionId = inspections.some(
    (inspection) => String(inspection.id) === String(chosenInspectionId),
  )
    ? chosenInspectionId
    : inspections.length === 1
      ? inspections[0].id
      : null;

  useEffect(() => {
    let cancelled = false;
    setDefinitions({});
    Promise.allSettled(inspections.map(async (inspection) => [inspection.id, await getInspectionDefinition(inspection.id)]))
      .then((results) => {
        if (!cancelled) setDefinitions(Object.fromEntries(results.filter((result) => result.status === "fulfilled").map((result) => result.value)));
      });
    return () => { cancelled = true; };
  }, [inspections]);

  const inspectionProgress = (id) => {
    if (!definitions[id]) return "empty";
    const items = Object.values(definitions[id]).flatMap((group) => Object.values(group ?? {}));
    const done = items.filter((item) => {
      const entry = draft.entries[`${item.checklistId}:${item.checklistItemId}`];
      return Boolean(entry?.status) && (item.measurable ?? []).every((measurement) =>
        entry.measurements?.some((saved) => (String(saved.checklistItemReasonId) === String(measurement.checklistItemReasonId) || saved.reason === measurement.reason) && String(saved.value ?? "").trim() !== ""));
    }).length;
    return items.length && done === items.length ? "complete" : done ? "partial" : "empty";
  };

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

  // Open the selected checklist; if none is selected yet, open the first one.
  const selectedChecklist = checklistGroups.find((group) => group.name === selectedChecklistName)
    ?? checklistGroups[0]
    ?? null;
  const groupComplete = (group) => group.items.length > 0 && group.items.every((item) => {
    const entry = draft.entries[itemKey(item)];
    return Boolean(entry?.status) && item.measurable.every((measurement) =>
      entry.measurements?.some((saved) =>
        (String(saved.checklistItemReasonId) === String(measurement.checklistItemReasonId) || saved.reason === measurement.reason)
        && String(saved.value ?? "").trim() !== ""));
  });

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
    const previousTimer = saveTimersRef.current.get(key);
    if (previousTimer) window.clearTimeout(previousTimer);
    saveTimersRef.current.set(key, window.setTimeout(() => {
      saveTimersRef.current.delete(key);
      saveQueueRef.current = saveQueueRef.current.catch(() => {}).then(() =>
        saveTechnicianInspectionProgress(assignment, {
          checklistId: item.checklistId,
          checklistItemId: item.id,
        }));
      saveQueueRef.current.then(() => setServerSaveError("")).catch((failure) =>
        setServerSaveError(failure.message || "Could not sync this checklist change. Use Save Progress to retry."));
    }, 800));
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
          <h1>{text.title}</h1>
          <p>
            <strong>{details?.vehicleMakeModel || "Vehicle"}</strong>
            <span>•</span>
            {details?.registrationNumber || "Registration unavailable"}
          </p>
        </div>
        <p className="td-autosave-note">Changes sync automatically to booking progress.</p>
      </div>

      {storageError && <p role="alert">{storageError}</p>}
      {serverSaveError && <p role="alert">{serverSaveError}</p>}
      {photoMessage && <p role="status">{photoMessage}</p>}

      {inspectionLoading ? (
        <Skeleton label={text.loading} />
      ) : inspectionError ? (
        <div role="alert">
          <p>{inspectionError}</p>
          <button type="button" className="btn-ghost" onClick={() => setInspectionAttempt((current) => current + 1)}>Try again</button>
        </div>
      ) : inspections.length === 0 ? (
        <div role="status">{text.empty}</div>
      ) : (
        <>
          {inspections.length > 1 && (
          <div className="td-inspection-picker" aria-label={`${text.title} types`}>
            {inspections.map((inspection) => (
              <button
                key={inspection.id}
                type="button"
                className={[`td-service-${inspectionProgress(inspection.id)}`, String(selectedInspectionId) === String(inspection.id) ? "active" : ""].join(" ")}
                aria-label={`${inspection.name}, ${inspectionProgress(inspection.id)}`}
                onClick={() => selectInspection(inspection)}
              >
                {inspection.name}
              </button>
            ))}
          </div>
          )}

          {definitionLoading ? (
            <Skeleton label="Loading checklists" />
          ) : definitionError ? (
            <div role="alert">{definitionError}</div>
          ) : selectedInspectionId == null ? (
            <div role="status">{text.select}</div>
          ) : checklistGroups.length === 0 ? (
            <div role="status">No checklists were found for this {text.kind}.</div>
          ) : (
            <>
              <nav className="td-checklist-picker" aria-label="Checklists">
                {checklistGroups.map((group) => (
                  <button
                    key={group.name}
                    type="button"
                    className={[selectedChecklist?.name === group.name ? "active" : "", groupComplete(group) ? "td-checklist-complete" : ""].filter(Boolean).join(" ")}
                    aria-label={`${group.name}${groupComplete(group) ? ", completed" : ""}`}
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
                          <th>Status</th>
                          <th>Options</th>
                          <th>Photo</th>
                          <th>Video</th>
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
                                <select
                                  className={`td-status-select ${(entry.status ?? "").toLowerCase().replaceAll(" ", "-")}`}
                                  value={entry.status ?? ""}
                                  onChange={(event) => updateItem(item, { status: event.target.value })}
                                  aria-label={`Status for ${item.checkName}`}
                                >
                                  <option value="">Select status</option>
                                  {text.statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                                </select>
                              </td>
                              <td className="td-options">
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
                                    components={{ MultiValueLabel: EditableMultiValueLabel }}
                                    onEditOption={(option, newText) => {
                                      const value = newText.trim();
                                      const existing = draftRef.current.entries[key]?.selectedOptions ?? [];
                                      const isEdited = (selected) =>
                                        optionLabel(selected) === option.reason
                                        && (typeof selected === "string" ? null : selected?.checklistItemReasonId ?? null)
                                          === (option.checklistItemReasonId ?? null);
                                      if (value === option.reason) return;
                                      const duplicate = existing.some((selected) => !isEdited(selected)
                                        && optionLabel(selected).toLocaleLowerCase() === value.toLocaleLowerCase());
                                      updateItem(item, {
                                        // An empty or duplicate text removes the chip.
                                        // Changed text is no longer the stored reason, so it becomes a custom option.
                                        selectedOptions: !value || duplicate
                                          ? existing.filter((selected) => !isEdited(selected))
                                          : existing.map((selected) => isEdited(selected)
                                            ? { checklistItemReasonId: null, reason: value }
                                            : selected),
                                      });
                                    }}
                                    formatCreateLabel={(inputValue) => `Create "${inputValue}"`}
                                    placeholder="Select options…"
                                    menuPortalTarget={document.body}
                                    styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    className="td-notes-input"
                                    maxLength={500}
                                    value={entry.notes ?? ""}
                                    onChange={(event) => updateItem(item, { notes: event.target.value })}
                                    placeholder="Enter notes…"
                                    aria-label={`Notes for ${item.checkName}`}
                                  />
                                )}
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
                              <td>
                                {assignment?.bookingId != null
                                  ? <ChecklistItemVideos bookingId={assignment.bookingId} item={item} media={media} />
                                  : "—"}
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
            <PopupFormHeader title="Add checklist photo" titleId="photo-choice-title" onClose={() => setPhotoChooserKey(null)} />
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
        <div className="cam-overlay" onClick={(event) => { if (event.target === event.currentTarget) setCameraKey(null); }}>
          <section className="cam-box" role="dialog" aria-modal="true" aria-labelledby="camera-title">
            <PopupFormHeader title="Take checklist photo" titleId="camera-title" onClose={() => setCameraKey(null)} />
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
