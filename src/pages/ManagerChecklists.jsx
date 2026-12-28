import PopupFormHeader from "../components/PopupFormHeader.jsx";
import Skeleton from "../components/Skeleton.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import { confirmAction } from "../components/AppFeedback.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FaClipboardList, FaEdit, FaPlus, FaToggleOff, FaToggleOn } from "react-icons/fa";
import {
  createChecklistItem,
  createInspectionChecklist,
  createServiceChecklist,
  createServiceChecklistItem,
  getChecklistItems,
  getInspectionChecklists,
  getInspectionTypes,
  getServiceChecklistItems,
  getServiceChecklists,
  updateChecklistItem,
  updateInspectionChecklist,
  updateServiceChecklist,
  updateServiceChecklistItem,
} from "../services/inspectionChecklistAdminService.js";
import "../styles/ManagerChecklists.css";

const blankChecklist = { name: "", status: "active" };
const blankItem = {
  checkName: "",
  description: "",
  displayOrder: "",
  required: true,
  status: "active",
  reasons: [],
};

function itemReasons(item) {
  if (Array.isArray(item.reasons)) return item.reasons;
  const options = Array.isArray(item.options) ? item.options : [];
  const measurable = Array.isArray(item.measure) ? item.measure : [];
  const units = Array.isArray(item.units) ? item.units : [];
  return [
    ...options.map((reason) => ({ reason, measurable: false, units: "" })),
    ...measurable.map((reason, index) => ({ reason, measurable: true, units: units[index] ?? "" })),
  ];
}

const INSPECTION_TYPE_LABELS = {
  inspection: "Inspection",
  service: "Service",
  completion: "Job completion",
};

export default function ManagerChecklists() {
  const [inspections, setInspections] = useState([]);
  const [inspectionId, setInspectionId] = useState("");
  const [checklists, setChecklists] = useState([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState("");
  const [items, setItems] = useState([]);
  const [checklistPage, setChecklistPage] = useState(1);
  const [itemPage, setItemPage] = useState(1);
  const currentChecklistPage = Math.min(checklistPage, Math.max(1, Math.ceil(checklists.length / LIST_PAGE_SIZE)));
  const currentItemPage = Math.min(itemPage, Math.max(1, Math.ceil(items.length / LIST_PAGE_SIZE)));
  const [statusFilter, setStatusFilter] = useState("active");
  const [loadingInspections, setLoadingInspections] = useState(true);
  const [loadingChecklists, setLoadingChecklists] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getInspectionTypes()
      .then((records) => {
        setInspections(records);
        if (records.length) setInspectionId(String(records[0].id));
      })
      .catch((failure) =>
        setError(failure.message || "Could not load inspections."),
      )
      .finally(() => setLoadingInspections(false));
  }, []);

  const selectedInspection = useMemo(
    () => inspections.find((record) => String(record.id) === inspectionId),
    [inspectionId, inspections],
  );
  const isServiceChecklist = selectedInspection?.type === "service";

  const loadChecklists = useCallback(async () => {
    if (!inspectionId) {
      setChecklists([]);
      setSelectedChecklistId("");
      return;
    }
    setLoadingChecklists(true);
    setError("");
    try {
      const records = isServiceChecklist
        ? await getServiceChecklists(statusFilter)
        : await getInspectionChecklists(inspectionId, statusFilter);
      setChecklists(records);
      setSelectedChecklistId((current) =>
        records.some((record) => String(record.id) === current)
          ? current
          : records[0]
            ? String(records[0].id)
            : "",
      );
    } catch (failure) {
      setError(failure.message || "Could not load checklists.");
      setChecklists([]);
      setSelectedChecklistId("");
    } finally {
      setLoadingChecklists(false);
    }
  }, [inspectionId, isServiceChecklist, statusFilter]);

  useEffect(() => {
    loadChecklists();
  }, [loadChecklists]);

  const selectedChecklist = useMemo(
    () => checklists.find((item) => String(item.id) === selectedChecklistId),
    [checklists, selectedChecklistId],
  );

  const loadItems = useCallback(async () => {
    if (!selectedChecklistId) {
      setItems([]);
      return;
    }
    setLoadingItems(true);
    try {
      const records = isServiceChecklist
        ? await getServiceChecklistItems(selectedChecklistId, statusFilter)
        : await getChecklistItems(selectedChecklistId, statusFilter);
      setItems(records);
      setError("");
    } catch (failure) {
      setError(failure.message || "Could not load checklist items.");
      setItems([]);
    } finally {
      setLoadingItems(false);
    }
  }, [isServiceChecklist, selectedChecklistId, statusFilter]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const saveDialog = async (event) => {
    event.preventDefault();
    if (!dialog) return;
    setSaving(true);
    setError("");
    try {
      if (dialog.kind === "checklist") {
        const body = {
          ...(isServiceChecklist ? {} : { inspectionId: Number(inspectionId) }),
          name: dialog.value.name.trim(),
          status: dialog.value.status,
        };
        if (dialog.value.id) {
          if (isServiceChecklist) await updateServiceChecklist(dialog.value.id, body);
          else await updateInspectionChecklist(dialog.value.id, body);
        } else {
          const created = isServiceChecklist
            ? await createServiceChecklist(body)
            : await createInspectionChecklist(body);
          setSelectedChecklistId(String(created.id));
        }
        setDialog(null);
        await loadChecklists();
      } else {
        const body = {
          checklistId: Number(selectedChecklistId),
          checkName: dialog.value.checkName.trim(),
          description: (dialog.value.description ?? "").trim() || null,
          displayOrder: Number(dialog.value.displayOrder),
          required: Boolean(dialog.value.required),
          status: dialog.value.status,
          reasons: (dialog.value.reasons ?? []).filter((reason) => reason.reason?.trim()).map((reason) => ({
            id: reason.id ?? null,
            reason: reason.reason.trim(), measurable: Boolean(reason.measurable),
            units: reason.measurable ? (reason.units ?? "").trim() || null : null,
          })),
        };
        if (dialog.value.id) {
          if (isServiceChecklist) await updateServiceChecklistItem(dialog.value.id, body);
          else await updateChecklistItem(dialog.value.id, body);
        } else {
          if (isServiceChecklist) await createServiceChecklistItem(body);
          else await createChecklistItem(body);
        }
        setDialog(null);
        await loadItems();
      }
    } catch (failure) {
      setError(failure.message || "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  const toggleChecklistStatus = async (checklist) => {
    try {
      if (checklist.status === "active" && !(await confirmAction(`Deactivate “${checklist.name}”?`, { confirmLabel: "Deactivate" }))) return;
      const body = {
        ...(isServiceChecklist ? {} : { inspectionId: Number(inspectionId) }),
        name: checklist.name,
        status: checklist.status === "active" ? "inactive" : "active",
      };
      if (isServiceChecklist) await updateServiceChecklist(checklist.id, body);
      else await updateInspectionChecklist(checklist.id, body);
      await loadChecklists();
    } catch (failure) {
      setError(failure.message || "Could not update the checklist.");
    }
  };

  const toggleItemStatus = async (item) => {
    try {
      if (item.status === "active" && !(await confirmAction(`Deactivate “${item.checkName}”?`, { confirmLabel: "Deactivate" }))) return;
      const body = {
        checklistId: item.checklistId,
        checkName: item.checkName,
        description: item.description ?? null,
        displayOrder: item.displayOrder,
        required: item.required,
        status: item.status === "active" ? "inactive" : "active",
        reasons: itemReasons(item).map((reason) => ({
          id: reason.id ?? null,
          reason: reason.reason,
          measurable: Boolean(reason.measurable),
          units: reason.measurable ? reason.units ?? null : null,
        })),
      };
      if (isServiceChecklist) await updateServiceChecklistItem(item.id, body);
      else await updateChecklistItem(item.id, body);
      await loadItems();
    } catch (failure) {
      setError(failure.message || "Could not update the checklist item.");
    }
  };

  return (
    <section className="manager-checklists">
      <header className="mc-page-header">
        <div>
          <p className="mc-eyebrow">Inspection setup</p>
          <h1>Manage Checklists</h1>
          <p>
            Organize inspection checklists and the items technicians record.
          </p>
        </div>
        <label className="mc-inspection-select">
          <span>Inspection</span>
          <select
            value={inspectionId}
            onChange={(event) => {
              setSelectedChecklistId("");
              setChecklists([]);
              setItems([]);
              setError("");
              setInspectionId(event.target.value);
            }}
            disabled={loadingInspections || !inspections.length}
          >
            {inspections.map((inspection) => (
              <option key={inspection.id} value={inspection.id}>
                {inspection.name}
                {inspection.type ? ` (${INSPECTION_TYPE_LABELS[inspection.type] ?? inspection.type})` : ""}
              </option>
            ))}
          </select>
        </label>
      </header>

      {error && (
        <div className="mc-error" role="alert">
          {error}
        </div>
      )}

      <div className="mc-workspace">
        <section
          className="mc-panel mc-checklist-panel"
          aria-label="Inspection checklists"
        >
          <div className="mc-panel-heading">
            <div>
              <h2>Checklists</h2>
              <p>{checklists.length} shown</p>
            </div>
            <button
              className="mc-primary mc-icon-button"
              type="button"
              onClick={() =>
                setDialog({ kind: "checklist", value: { ...blankChecklist } })
              }
              disabled={!inspectionId}
              aria-label="Add checklist"
              title="Add checklist"
            >
              <FaPlus />
            </button>
          </div>
          <label className="mc-filter">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="all">All</option>
            </select>
          </label>
          {loadingInspections || loadingChecklists ? (
            <Skeleton label="Loading checklists" />
          ) : !checklists.length ? (
            <div className="mc-empty-block">
              <FaClipboardList />
              <strong>No checklists yet</strong>
              <span>Add one for this inspection.</span>
            </div>
          ) : (
            <div className="mc-checklist-list">
              {checklists.slice((currentChecklistPage - 1) * LIST_PAGE_SIZE, currentChecklistPage * LIST_PAGE_SIZE).map((checklist) => (
                <article
                  key={checklist.id}
                  className={`mc-checklist-row ${selectedChecklistId === String(checklist.id) ? "selected" : ""}`}
                >
                  <button
                    type="button"
                    className="mc-checklist-choice"
                    onClick={() => setSelectedChecklistId(String(checklist.id))}
                  >
                    <span className="mc-checklist-icon">
                      <FaClipboardList />
                    </span>
                    <span className="mc-checklist-copy">
                      <strong>{checklist.name}</strong>
                      <small>{checklist.status}</small>
                    </span>
                  </button>
                  <div className="mc-row-actions">
                    <button
                      type="button"
                      aria-label={`Edit ${checklist.name}`}
                      onClick={() =>
                        setDialog({
                          kind: "checklist",
                          value: { ...checklist },
                        })
                      }
                    >
                      <FaEdit />
                    </button>
                    <button
                      type="button"
                      aria-label={`${checklist.status === "active" ? "Deactivate" : "Activate"} ${checklist.name}`}
                      onClick={() => toggleChecklistStatus(checklist)}
                    >
                      {checklist.status === "active" ? <FaToggleOn /> : <FaToggleOff />}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <ListPagination page={currentChecklistPage} total={checklists.length} onPageChange={setChecklistPage} />
        </section>

        <section
          className="mc-panel mc-items-panel"
          aria-label="Checklist items"
        >
          <div className="mc-panel-heading">
            <div>
              <p className="mc-eyebrow">Selected checklist</p>
              <h2>{selectedChecklist?.name || "Select a checklist"}</h2>
              <p>{items.length} items shown</p>
            </div>
            <button
              className="mc-primary"
              type="button"
              onClick={() =>
                setDialog({
                  kind: "item",
                  value: {
                    ...blankItem,
                    displayOrder: String(items.length + 1),
                  },
                })
              }
              disabled={
                !selectedChecklist || selectedChecklist.status !== "active"
              }
            >
              <FaPlus /> Add item
            </button>
          </div>
          {loadingItems ? (
            <Skeleton label="Loading checklist items" />
          ) : !selectedChecklist ? (
            <div className="mc-empty-block">
              <FaClipboardList />
              <strong>Choose a checklist</strong>
              <span>Its inspection items will appear here.</span>
            </div>
          ) : !items.length ? (
            <div className="mc-empty-block">
              <FaClipboardList />
              <strong>No items yet</strong>
              <span>Add the checks technicians should perform.</span>
            </div>
          ) : (
            <div className="mc-item-list">
              {items.slice((currentItemPage - 1) * LIST_PAGE_SIZE, currentItemPage * LIST_PAGE_SIZE).map((item) => (
                <article
                  key={item.id}
                  className={`mc-item-row ${item.status === "inactive" ? "inactive" : ""}`}
                >
                  <span className="mc-order">{item.displayOrder}</span>
                  <div className="mc-item-copy">
                    <div className="mc-item-title">
                      <h3>{item.checkName}</h3>
                      <span className={`mc-status ${item.status}`}>
                        {item.status}
                      </span>
                    </div>
                    <p>{item.description || "No description"}</p>
                    <div className="mc-item-meta">
                      <span>{item.required ? "Required" : "Optional"}</span>
                      <span>
                        {(item.options?.length || 0) +
                          (item.measure?.length || 0)}{" "}
                        response reasons
                      </span>
                    </div>
                  </div>
                  <div className="mc-row-actions">
                    <button
                      type="button"
                      aria-label={`Edit ${item.checkName}`}
                      onClick={() =>
                        setDialog({
                          kind: "item",
                          value: {
                            ...item,
                            displayOrder: String(item.displayOrder),
                            reasons: itemReasons(item),
                          },
                        })
                      }
                    >
                      <FaEdit />
                    </button>
                    <button
                      type="button"
                      aria-label={`${item.status === "active" ? "Deactivate" : "Activate"} ${item.checkName}`}
                      onClick={() => toggleItemStatus(item)}
                    >
                      {item.status === "active" ? <FaToggleOn /> : <FaToggleOff />}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <ListPagination page={currentItemPage} total={items.length} onPageChange={setItemPage} />
        </section>
      </div>

      {dialog && (
        <div
          className="mc-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving)
              setDialog(null);
          }}
        >
          <form className="mc-dialog" onSubmit={saveDialog}>
            <PopupFormHeader
              title={`${dialog.value.id ? "Edit" : "Add"} ${dialog.kind === "checklist" ? "checklist" : "checklist item"}`}
              onClose={() => setDialog(null)}
            />
            <h3 className="popup-form-section">
              {dialog.kind === "checklist" ? "Checklist details" : "Item details"}
            </h3>
            <label>
              <span>{dialog.kind === "checklist" ? "Checklist name" : "Item name"}<span className="required-mark" aria-hidden="true">*</span></span>
              <input
                autoFocus
                required
                maxLength={dialog.kind === "checklist" ? 150 : 200}
                value={dialog.value.name ?? dialog.value.checkName ?? ""}
                onChange={(event) =>
                  setDialog((current) => ({
                    ...current,
                    value: {
                      ...current.value,
                      [current.kind === "checklist" ? "name" : "checkName"]:
                        event.target.value,
                    },
                  }))
                }
              />
            </label>
            {dialog.kind === "item" && (
              <>
                <label>
                  Description
                  <textarea
                    rows="3"
                    value={dialog.value.description ?? ""}
                    onChange={(event) =>
                      setDialog((current) => ({
                        ...current,
                        value: {
                          ...current.value,
                          description: event.target.value,
                        },
                      }))
                    }
                  />
                </label>
                <div className="mc-form-row">
                  <label>
                    <span>Display order<span className="required-mark" aria-hidden="true">*</span></span>
                    <input
                      type="number"
                      min="1"
                      required
                      value={dialog.value.displayOrder}
                      onChange={(event) =>
                        setDialog((current) => ({
                          ...current,
                          value: {
                            ...current.value,
                            displayOrder: event.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                  <label>
                    Status
                    <select
                      value={dialog.value.status}
                      onChange={(event) =>
                        setDialog((current) => ({
                          ...current,
                          value: {
                            ...current.value,
                            status: event.target.value,
                          },
                        }))
                      }
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </label>
                </div>
                <label className="mc-required-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(dialog.value.required)}
                    onChange={(event) =>
                      setDialog((current) => ({
                        ...current,
                        value: {
                          ...current.value,
                          required: event.target.checked,
                        },
                      }))
                    }
                  />{" "}
                  Required inspection item
                </label>
                <div className="mc-reasons-editor">
                  <div className="mc-panel-heading"><div><h3>Response reasons & measurements</h3><p>Choose options technicians can record, or mark a reason measurable and define its unit.</p></div>
                    <button type="button" className="mc-icon-button" aria-label="Add reason" onClick={() => setDialog(current => ({...current, value: {...current.value, reasons: [...(current.value.reasons ?? []), {reason:"", measurable:false, units:""}]}}))}><FaPlus /></button></div>
                  {(dialog.value.reasons ?? []).map((reason, index) => <div className="mc-reason-row" key={reason.id ?? index}>
                    <input aria-label="Reason" placeholder="e.g. Worn, replace required" value={reason.reason ?? ""} onChange={event => setDialog(current => ({...current, value:{...current.value, reasons:current.value.reasons.map((row,i)=>i===index?{...row,reason:event.target.value}:row)}}))} />
                    <label><input type="checkbox" checked={Boolean(reason.measurable)} onChange={event => setDialog(current => ({...current, value:{...current.value, reasons:current.value.reasons.map((row,i)=>i===index?{...row,measurable:event.target.checked}:row)}}))} /> Measurable</label>
                    {reason.measurable && <input aria-label="Measurement unit" placeholder="Unit (mm, volts…)" value={reason.units ?? ""} onChange={event => setDialog(current => ({...current, value:{...current.value, reasons:current.value.reasons.map((row,i)=>i===index?{...row,units:event.target.value}:row)}}))} />}
                    <button type="button" aria-label="Remove reason" onClick={() => setDialog(current => ({...current, value:{...current.value, reasons:current.value.reasons.filter((_,i)=>i!==index)}}))}>Remove</button>
                  </div>)}
                </div>
              </>
            )}
            {dialog.kind === "checklist" && (
              <label>
                Status
                <select
                  value={dialog.value.status}
                  onChange={(event) =>
                    setDialog((current) => ({
                      ...current,
                      value: { ...current.value, status: event.target.value },
                    }))
                  }
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            )}
            <footer>
              <button
                type="button"
                onClick={() => setDialog(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button className="mc-primary" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}
