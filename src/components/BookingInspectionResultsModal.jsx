import PopupFormHeader from "./PopupFormHeader.jsx";
import Skeleton from "./Skeleton.jsx";
import { useEffect, useRef, useState } from "react";
import { VideoThumbs } from "./InspectionVideos.jsx";
import { useInspectionVideos } from "../hooks/useInspectionVideos.js";
import "../styles/InspectionVideos.css";
import { LuClock3, LuPrinter } from "react-icons/lu";
import ManagerInvoiceEditor from "./ManagerInvoiceEditor.jsx";
import { addApprovedPartToInvoice, createOrLoadInvoice, listBookingInvoices } from "../services/invoiceService.js";
import BookingProgressModal from "./BookingProgressModal.jsx";
import { date, money } from "./portal/portalFormat.js";
import { getBookingInspectionResults, updateBookingInspectionResult } from "../services/bookingService.js";
import { sameData, usePolling } from "../hooks/usePolling.js";
import LiveUpdateNote from "./LiveUpdateNote.jsx";
import "../styles/Bookings.css";
import {
  addBookingParts,
  getBookingParts,
  getBookingPartOptions,
  markBookingWaitingForParts,
  updateBookingPartStatus,
} from "../services/bookingPartService.js";

const resultLabels = {
  good: "Pass",
  attention_required: "Attention",
  critical: "Fail",
  suggest_upgrade: "Suggest Upgrade",
  urgent_upgrade: "Urgent Upgrade",
  client_concern: "Client Concern",
  not_checked: "Not checked",
  not_applicable: "Not applicable",
  done: "Done",
  replaced: "Replaced",
};

const editableResults = {
  inspection: ["good", "attention_required", "critical", "suggest_upgrade", "urgent_upgrade", "client_concern", "not_applicable"],
  service: ["done", "replaced", "suggest_upgrade", "not_applicable"],
  completion: ["done", "not_applicable"],
};

const partFindingStatuses = new Set([
  "attention_required",
  "critical",
  "suggest_upgrade",
  "urgent_upgrade",
  "client_concern",
]);

const partStatuses = [
  ["requested", "Requested"],
  ["ordered", "Ordered"],
  ["arrived", "Arrived"],
  ["installed", "Installed"],
  ["cancelled", "Cancelled"],
];

const normalizedPartName = (name) => String(name ?? "").trim().toLocaleLowerCase();

const imageSource = (value) => {
  if (!value) return "";
  return value.startsWith("data:") ? value : `data:image/jpeg;base64,${value}`;
};

function measurementSummary(row) {
  return (Array.isArray(row.measurements) ? row.measurements : [])
    .filter((measurement) => measurement.measurementValue != null)
    .map((measurement) => `${measurement.reason ? `${measurement.reason}: ` : ""}${measurement.measurementValue}${measurement.measurementUnit ? ` ${measurement.measurementUnit}` : ""}`)
    .join("; ");
}

let nextPartRowId = 1;
const newPartRow = (checklistItemId = "", result = "") => ({
  rowId: nextPartRowId++,
  checklistItemId: String(checklistItemId),
  quantity: "1",
  unitPrice: "",
  result,
});

// One tab for each inspections.type. Each tab shows only the columns that type uses.
const RESULT_TABS = [
  { key: "inspection", label: "Inspection Checklist", empty: "No inspection checklist results for this job." },
  { key: "service", label: "Service Checklist", empty: "No service checklist results for this job." },
  { key: "completion", label: "Job Completion", empty: "No job completion answers for this job." },
];
const RESULT_TAB_KEYS = RESULT_TABS.map((tab) => tab.key);
const vehicleFields = [
  ["registrationNumber", "Registration"], ["registrationRegion", "State / region"],
  ["vin", "VIN"], ["manufacturingYear", "Year"], ["series", "Series"],
  ["variant", "Variant"], ["colour", "Colour"], ["buildDate", "Build date"],
  ["engine", "Engine"], ["cylinders", "Cylinders"], ["capacityCC", "Capacity (cc)"],
  ["fuel", "Fuel"], ["transmission", "Transmission"], ["driveType", "Drive type"],
  ["body", "Body"],
];

function formatPartPrice(value, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);
  } catch {
    return `${currency} ${value}`;
  }
}

function BookingInspectionResultsModal({
  booking,
  onClose,
  initialTab = "inspection",
  canAddParts = false,
  onPartsAdded,
  onPartStatusChanged,
  showCustomerInvoice = false,
  showManagerInvoice = false,
  canEditResults = false,
  onConfirmReadyForPickup,
  showFinalInvoiceOverview = false,
  showProgress = false,
  customerProgressOnly = false,
  customerInvoice = null,
  customerInvoiceLoading = false,
}) {
  const media = useInspectionVideos(booking.id);

  const dialogRef = useRef(null);
  const photoDialogRef = useRef(null);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [invoiceCount, setInvoiceCount] = useState(null);
  const [invoiceRows, setInvoiceRows] = useState([]);
  const [invoiceRevision, setInvoiceRevision] = useState(0);
  useEffect(() => {
    if (!(canAddParts || showManagerInvoice)) return;
    let active = true;
    listBookingInvoices(booking.id).then((rows) => {
      if (active) { setInvoiceCount(rows.length); setInvoiceRows(rows); }
    }).catch(() => {});
    return () => { active = false; };
  }, [booking.id, canAddParts, showManagerInvoice]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resultSaveError, setResultSaveError] = useState("");
  const [savingResultId, setSavingResultId] = useState(null);
  const [confirmingReady, setConfirmingReady] = useState(false);
  const [readyError, setReadyError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [partOptions, setPartOptions] = useState([]);
  const [partOptionsLoaded, setPartOptionsLoaded] = useState(false);
  const [partsOptionsAttempt, setPartsOptionsAttempt] = useState(0);
  const [linkedParts, setLinkedParts] = useState([]);
  const [linkedPartsLoaded, setLinkedPartsLoaded] = useState(false);
  const [linkedPartsLoading, setLinkedPartsLoading] = useState(false);
  const [linkedPartsError, setLinkedPartsError] = useState("");
  const [linkedPartsAttempt, setLinkedPartsAttempt] = useState(0);
  const [updatingPartId, setUpdatingPartId] = useState(null);
  const [partStatusError, setPartStatusError] = useState("");
  const [partsLoading, setPartsLoading] = useState(false);
  const [partsLoadError, setPartsLoadError] = useState("");
  const [partsDraft, setPartsDraft] = useState([newPartRow()]);
  const [partsError, setPartsError] = useState("");
  const [partsSuccess, setPartsSuccess] = useState("");
  const [partsSubmitting, setPartsSubmitting] = useState(false);
  const [partsSaved, setPartsSaved] = useState(false);
  const [partsSubmitted, setPartsSubmitted] = useState(false);
  const [partsAutofilled, setPartsAutofilled] = useState(false);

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

  // Live updates while the dialog is open: new checklist results appear by themselves.
  const resultsUpdated = usePolling(async () => {
    const rows = await getBookingInspectionResults(booking.id, booking.completedTechnicianProfileIds);
    setResults((current) => (sameData(current, rows) ? current : rows));
  }, { interval: 15_000, enabled: !loading && !error && savingResultId === null });

  const changeResult = async (row, result) => {
    setSavingResultId(row.id);
    setResultSaveError("");
    try {
      await updateBookingInspectionResult(row.id, result);
      setResults((current) => current.map((item) => item.id === row.id ? { ...item, result } : item));
    } catch (failure) {
      setResultSaveError(failure.message || "Unable to update checklist result.");
    } finally {
      setSavingResultId(null);
    }
  };

  useEffect(() => {
    if (!canAddParts || activeTab !== "parts" || partOptionsLoaded) return undefined;
    let cancelled = false;
    setPartsLoading(true);
    setPartsLoadError("");
    getBookingPartOptions()
      .then((options) => {
        if (!cancelled) {
          setPartOptions(options);
          setPartOptionsLoaded(true);
        }
      })
      .catch((failure) => {
        if (!cancelled) setPartsLoadError(failure.message || "Unable to load inspection items.");
      })
      .finally(() => {
        if (!cancelled) setPartsLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeTab, canAddParts, partOptionsLoaded, partsOptionsAttempt]);

  useEffect(() => {
    if (!(canAddParts || showManagerInvoice)
      || !["parts", "invoice"].includes(activeTab)) return undefined;
    let cancelled = false;
    setLinkedPartsLoading(true);
    setLinkedPartsError("");
    getBookingParts(booking.id)
      .then((parts) => {
        if (!cancelled) {
          setLinkedParts(parts);
          setLinkedPartsLoaded(true);
        }
      })
      .catch((failure) => {
        if (!cancelled) setLinkedPartsError(failure.message || "Unable to load parts linked to this booking.");
      })
      .finally(() => {
        if (!cancelled) setLinkedPartsLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeTab, booking.id, canAddParts, linkedPartsAttempt, showManagerInvoice]);

  useEffect(() => {
    if (!canAddParts || activeTab !== "parts" || partsAutofilled || loading || error
      || !partOptionsLoaded || !linkedPartsLoaded || linkedPartsError) return;

    const optionsById = new Map(partOptions.map((option) => [String(option.id), option]));
    const linkedNames = new Set(linkedParts.map((part) => normalizedPartName(part.name)));
    const foundIds = new Set();
    const suggestedRows = results.flatMap((result) => {
      const itemId = String(result.checklistItemId ?? "");
      const option = optionsById.get(itemId);
      if (!partFindingStatuses.has(result.result) || !option || foundIds.has(itemId)
        || linkedNames.has(normalizedPartName(option.name))) return [];
      foundIds.add(itemId);
      return [newPartRow(itemId, result.result)];
    });

    if (suggestedRows.length > 0) {
      setPartsDraft((current) => [
        ...suggestedRows.filter((suggestion) => !current.some((row) => row.checklistItemId === suggestion.checklistItemId)),
        ...current.filter((row) => row.checklistItemId || row.unitPrice || row.quantity !== "1"),
      ]);
    }
    setPartsAutofilled(true);
  }, [activeTab, canAddParts, error, linkedParts, linkedPartsError, linkedPartsLoaded,
    loading, partOptions, partOptionsLoaded, partsAutofilled, results]);

  const closePhoto = () => setSelectedPhoto(null);
  // A row without a result is shown only when the technician attached something to it.
  const hasAttachment = (row) => Boolean(row.imageBase64 || row.technicianNotes || measurementSummary(row)
    || (row.checklistItemId != null && media.byItem(row.checklistItemId).length > 0));
  const visibleResults = results.filter((row) => row.result !== "not_checked" || hasAttachment(row));
  const hasMultipleTechnicians = new Set(visibleResults.map((row) => row.technicianProfileId).filter(Boolean)).size > 1;
  const isResultTab = RESULT_TAB_KEYS.includes(activeTab);
  const activeResultTab = RESULT_TABS.find((tab) => tab.key === activeTab);
  const tabRows = visibleResults.filter((row) => (row.inspectionType ?? "inspection") === activeTab);
  const isCompletionTab = activeTab === "completion";
  // Old rows can have an area that is not the checklist name. Show the column only then.
  const showArea = !isCompletionTab && tabRows.some((row) => row.area && row.area !== row.checklistName);
  const tabCount = (key) => visibleResults.filter((row) => (row.inspectionType ?? "inspection") === key).length;

  const updatePartRow = (rowId, field, value) => {
    setPartsDraft((current) => current.map((row) =>
      row.rowId === rowId
        ? { ...row, [field]: value, ...(field === "checklistItemId" ? { result: "" } : {}) }
        : row,
    ));
  };

  const changePartStatus = async (part, status) => {
    setUpdatingPartId(part.id);
    setPartStatusError("");
    try {
      const saved = await updateBookingPartStatus(part.id, status);
      setLinkedParts((current) => current.map((row) => row.id === part.id ? saved : row));
      setPartsSuccess(`${part.name} status updated to ${partStatuses.find(([value]) => value === status)?.[1] || status}.`);
      onPartStatusChanged?.();
    } catch (failure) {
      setPartStatusError(failure.message || "Unable to update the part status.");
    } finally {
      setUpdatingPartId(null);
    }
  };

  const addPartToInvoice = async (part) => {
    setUpdatingPartId(part.id);
    setPartStatusError("");
    try {
      let rows = await listBookingInvoices(booking.id);
      if (!rows.some((row) => row.status === "draft")) {
        if (rows.length) throw new Error("Create a new invoice draft in the Invoice tab first.");
        await createOrLoadInvoice(booking.id);
      }
      await addApprovedPartToInvoice(booking.id, part.id);
      rows = await listBookingInvoices(booking.id);
      setInvoiceRows(rows);
      setInvoiceCount(rows.length);
      setInvoiceRevision((value) => value + 1);
    } catch (failure) {
      setPartStatusError(failure.message || "Unable to add this part to the invoice.");
    } finally {
      setUpdatingPartId(null);
    }
  };

  const submitParts = async (event) => {
    event.preventDefault();
    if (partsSubmitting || partsSubmitted) return;
    setPartsSubmitting(true);
    setPartsError("");
    setPartsSuccess("");
    let savedParts = partsSaved;
    try {
      if (!savedParts) {
        const parts = partsDraft.map((part) => ({
          checklistItemId: Number(part.checklistItemId),
          quantity: Number(part.quantity),
          unitPrice: Number(part.unitPrice),
        }));
        if (partsDraft.some((part) => part.unitPrice === "")
          || parts.some((part) => !part.checklistItemId || !Number.isInteger(part.quantity)
          || part.quantity < 1 || !Number.isFinite(part.unitPrice) || part.unitPrice < 0)) {
          throw new Error("Select a part and enter a valid quantity and price for every row.");
        }
        const createdParts = await addBookingParts(booking.id, parts);
        if (Array.isArray(createdParts)) {
          setLinkedParts((current) => [...current, ...createdParts]);
        }
        savedParts = true;
        setPartsSaved(true);
      }

      await markBookingWaitingForParts(booking.id);
      setPartsSubmitted(true);
      setPartsSuccess("Parts added to the booking. Add each part to an invoice after customer approval.");
      setActiveTab("invoice");
      onPartsAdded?.();
    } catch (failure) {
      setPartsError(savedParts
        ? "Parts were saved, but the booking status could not be updated. Retry to update the status."
        : failure.message || "Unable to add failed parts.");
    } finally {
      setPartsSubmitting(false);
    }
  };

  return (
    <>
      <dialog closedby="any"
        ref={dialogRef}
        className="booking-modal booking-results-modal"
        aria-labelledby="booking-results-title"
        onCancel={(event) => {
          event.preventDefault();
          onClose();
        }}
      >
        <PopupFormHeader title={activeTab === "progress" ? "Booking Progress" : "Booking Results"}
          subtitle={<>{booking.bookingReference}{!customerProgressOnly && <> · <LiveUpdateNote lastUpdated={resultsUpdated} /></>}</>}
          titleId="booking-results-title" closeLabel="Close inspection results" onClose={onClose} />

        <div className="booking-results-tabs" role="tablist" aria-label="Booking result sections">
          {!customerProgressOnly && <button type="button" role="tab" aria-selected={activeTab === "vehicle"}
            className={activeTab === "vehicle" ? "is-active" : ""}
            onClick={() => setActiveTab("vehicle")}>Vehicle Details</button>}
          {showProgress && <button type="button" role="tab" aria-selected={activeTab === "progress"}
            className={activeTab === "progress" ? "is-active" : ""}
            onClick={() => setActiveTab("progress")}>{customerProgressOnly ? "Progress" : "Live Progress"}</button>}
          {!customerProgressOnly && RESULT_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={activeTab === tab.key ? "is-active" : ""}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
              {!loading && !error && <span className="booking-results-tab-count">{tabCount(tab.key)}</span>}
            </button>
          ))}
          {showCustomerInvoice && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "customer-invoice"}
              className={activeTab === "customer-invoice" ? "is-active" : ""}
              onClick={() => setActiveTab("customer-invoice")}
            >
              Invoice
            </button>
          )}
          {canAddParts && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "parts"}
              className={activeTab === "parts" ? "is-active" : ""}
              onClick={() => setActiveTab("parts")}
            >
              {booking.status === "completed" || booking.status === "ready_for_pickup" ? "Manage Parts" : "Add Parts"}
            </button>
          )}
          {(canAddParts || showManagerInvoice) && (
            <button type="button" role="tab" aria-selected={activeTab === "invoice"} className={activeTab === "invoice" ? "is-active" : ""} onClick={() => setActiveTab("invoice")}>Invoice {invoiceCount !== null && <span className="booking-results-tab-count">{invoiceCount}</span>}</button>
          )}
        </div>

        {activeTab === "vehicle" ? (
          booking.vehicle ? <section className="booking-result-vehicle" aria-label="Vehicle details">
            <h3>{[booking.vehicle.make, booking.vehicle.model].filter(Boolean).join(" ") || "Vehicle"}</h3>
            <div className="booking-result-vehicle-grid">
              {vehicleFields.map(([key, label]) => booking.vehicle[key] !== null && booking.vehicle[key] !== undefined && booking.vehicle[key] !== "" &&
                <div key={key}><span>{label}</span><strong>{booking.vehicle[key]}</strong></div>)}
            </div>
            <h4>Ride heights (mm)</h4>
            <div className="booking-result-ride-grid">
              {[["Front LH", "frontRideHeightLhMm"], ["Front RH", "frontRideHeightRhMm"],
                ["Rear LH", "rearRideHeightLhMm"], ["Rear RH", "rearRideHeightRhMm"]].map(([label, key]) =>
                <div key={key}><span>{label}</span><strong>{booking.vehicle[key] ?? "—"}</strong></div>)}
            </div>
            <h4>Tyres and rims</h4>
            <div className="booking-result-vehicle-grid">
              {[["Front tyre width", "frontTyreWidth"], ["Front tyre profile", "frontTyreProfile"],
                ["Front rim size", "frontRimSize"], ["Front load rating", "frontTyreLoadRating"],
                ["Rear tyre width", "rearTyreWidth"], ["Rear tyre profile", "rearTyreProfile"],
                ["Rear rim size", "rearRimSize"], ["Rear load rating", "rearTyreLoadRating"]]
                .map(([label, key]) => <div key={key}><span>{label}</span><strong>{booking.vehicle[key] ?? "—"}</strong></div>)}
            </div>
            {booking.vehicle.description && <p className="booking-result-vehicle-note"><strong>Notes:</strong> {booking.vehicle.description}</p>}
          </section> : <p className="booking-results-empty">Vehicle details are unavailable for this booking.</p>
        ) : activeTab === "progress" ? (
          <BookingProgressModal booking={booking} customerSummary={customerProgressOnly} />
        ) : isResultTab ? (
          loading ? (
            <Skeleton label="Loading inspection results" />
          ) : error ? (
            <div className="booking-form-error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
            </div>
          ) : tabRows.length === 0 ? (
            <p className="booking-results-empty" role="status">{activeResultTab.empty}</p>
          ) : (
            <div className="booking-results-table-wrap">
              {resultSaveError && <p className="booking-form-error" role="alert">{resultSaveError}</p>}
              <table className="booking-results-table">
                <thead>
                  <tr>
                    {!isCompletionTab && <th scope="col">Inspection / service</th>}
                    {!isCompletionTab && <th scope="col">Checklist</th>}
                    {showArea && <th scope="col">Area</th>}
                    <th scope="col">Item</th>
                    <th scope="col">Result</th>
                    {!isCompletionTab && <th scope="col">Measurements</th>}
                    {!isCompletionTab && <th scope="col">Technician Notes</th>}
                    {!isCompletionTab && <th scope="col">Photo</th>}
                    {!isCompletionTab && media.videos.length > 0 && <th scope="col">Video</th>}
                    {hasMultipleTechnicians && <th scope="col">Technician</th>}
                  </tr>
                </thead>
                <tbody>
                  {tabRows.map((row) => {
                    const source = imageSource(row.imageBase64);
                    const label = resultLabels[row.result] ?? row.result ?? "Not checked";
                    const measurements = measurementSummary(row);
                    return (
                      <tr key={`${row.technicianProfileId ?? "tech"}:${row.bookingInspectionId ?? "saved"}:${row.id}`}>
                        {!isCompletionTab && <td><strong>{row.inspectionName || (activeTab === "service" ? "Service checklist" : "Inspection checklist")}</strong></td>}
                        {!isCompletionTab && <td>{row.checklistName || "Checklist"}</td>}
                        {showArea && <td>{row.area || "—"}</td>}
                        <td>{row.checkName || `Checklist item #${row.checklistItemId ?? "—"}`}</td>
                        <td>{canEditResults && row.id != null && row.editable !== false && editableResults[activeTab]?.includes(row.result) ? (
                          <select aria-label={`Result for ${row.checkName || "checklist item"}`} value={row.result}
                            disabled={savingResultId !== null} onChange={(event) => changeResult(row, event.target.value)}>
                            {editableResults[activeTab].map((value) => <option key={value} value={value}>{resultLabels[value]}</option>)}
                          </select>
                        ) : <span className={`booking-result-status booking-result-status--${String(row.result ?? "not_checked").toLowerCase()}`}>{label}</span>}</td>
                        {!isCompletionTab && <td>{measurements || "—"}</td>}
                        {!isCompletionTab && <td className="booking-result-notes">{row.technicianNotes || "—"}</td>}
                        {!isCompletionTab && <td>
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
                        </td>}
                        {!isCompletionTab && media.videos.length > 0 && <td>
                          {row.checklistItemId != null && media.byItem(row.checklistItemId).length > 0
                            ? <VideoThumbs videos={media.byItem(row.checklistItemId)} />
                            : "—"}
                        </td>}
                        {hasMultipleTechnicians
                          && <td>{row.technicianEmployeeCode || `Technician #${row.technicianProfileId}`}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === "customer-invoice" ? (
          customerInvoiceLoading ? (
            <Skeleton variant="form" label="Loading invoice" />
          ) : customerInvoice ? (
            <section className="customer-result-invoice" aria-labelledby="customer-result-invoice-title">
              <header className="customer-result-invoice-header">
                <div>
                  <p className="customer-result-invoice-brand">
                    {customerInvoice.document?.workshopName && customerInvoice.document.workshopName !== "AutoCare"
                      ? customerInvoice.document.workshopName
                      : <>Auto<span>Care</span></>}
                  </p>
                  <h2 id="customer-result-invoice-title">Service invoice</h2>
                  <p className="customer-result-invoice-vehicle">
                    {[customerInvoice.document?.vehicleName, customerInvoice.document?.vehicleRegistration].filter(Boolean).join(" · ") || "—"}
                  </p>
                  <dl className="customer-result-invoice-details">
                    <div><dt>Invoice number</dt><dd>{customerInvoice.invoiceNumber}</dd></div>
                    <div><dt>Date issued</dt><dd>{date(customerInvoice.document?.invoiceDate)}</dd></div>
                  </dl>
                  <p className="customer-result-invoice-booking">Booking {customerInvoice.document?.bookingReference || booking.bookingReference}</p>
                </div>
                <div className="customer-result-invoice-payment">
                  <p className="customer-result-invoice-status" data-status={customerInvoice.document?.paymentStatus?.toLowerCase()}>
                    {customerInvoice.document?.paymentStatus?.toLowerCase() === "pending" && <LuClock3 aria-hidden="true" />}
                    {customerInvoice.document?.paymentStatus ? `Payment ${customerInvoice.document.paymentStatus.toLowerCase()}` : "Payment status unavailable"}
                  </p>
                  <p className="customer-result-invoice-amount">{money(customerInvoice.grandTotal, customerInvoice.currency)}</p>
                  <p className="customer-result-invoice-method">Payment method · {customerInvoice.document?.paymentMode || "—"}</p>
                </div>
              </header>
              <table className="customer-result-invoice-table">
                <thead>
                  <tr><th scope="col">Service</th><th scope="col">Qty</th><th scope="col">Rate</th><th scope="col">Discount</th><th scope="col">Amount</th></tr>
                </thead>
                <tbody>
                  {(customerInvoice.document?.lines || []).map((line, index) => (
                    <tr key={index}>
                      <th scope="row">{line.kind === "additional_charge" ? `Additional charge: ${line.description}` : line.description}</th>
                      <td data-label="Qty">{line.qty}</td>
                      <td data-label="Rate">{money(line.rate, customerInvoice.currency)}</td>
                      <td data-label="Discount">{money(line.discount, customerInvoice.currency)}</td>
                      <td data-label="Amount">{money(Number(line.qty) * Number(line.rate) - Number(line.discount), customerInvoice.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <footer className="customer-result-invoice-footer">
                <div className="customer-result-invoice-actions">
                  {customerInvoice.document?.nextDue && <p>Next service due · {customerInvoice.document.nextDue}</p>}
                  <button type="button" onClick={() => window.print()}><LuPrinter aria-hidden="true" /> Print / Save PDF</button>
                </div>
                <dl className="customer-result-invoice-totals">
                  <div><dt>Subtotal</dt><dd>{money(customerInvoice.subtotal, customerInvoice.currency)}</dd></div>
                  <div><dt>CGST</dt><dd>{money(customerInvoice.cgstAmount, customerInvoice.currency)}</dd></div>
                  <div><dt>SGST</dt><dd>{money(customerInvoice.sgstAmount, customerInvoice.currency)}</dd></div>
                  <div><dt>Grand total</dt><dd>{money(customerInvoice.grandTotal, customerInvoice.currency)}</dd></div>
                </dl>
              </footer>
            </section>
          ) : (
            <p className="booking-results-empty" role="status">No finalized invoice is available for this booking.</p>
          )
        ) : activeTab === "parts" ? (
          <form className="booking-parts-form" onSubmit={submitParts}>
            <section className="booking-linked-parts" aria-labelledby="booking-linked-parts-heading">
              <h3 id="booking-linked-parts-heading">Parts already linked to this booking</h3>
              {linkedPartsLoading ? (
                <Skeleton label="Loading linked parts" />
              ) : linkedPartsError ? (
                <div className="booking-form-error" role="alert">
                  <p>{linkedPartsError}</p>
                  <button type="button" onClick={() => setLinkedPartsAttempt((value) => value + 1)}>Try again</button>
                </div>
              ) : linkedParts.length === 0 ? (
                <p className="booking-results-empty" role="status">No parts are linked to this booking yet.</p>
              ) : (
                <div className="booking-linked-parts-table-wrap">
                  <table className="booking-linked-parts-table">
                    <thead>
                      <tr><th scope="col">Part</th><th scope="col">Quantity</th><th scope="col">Price per item</th><th scope="col">Customer approval</th><th scope="col">Status</th><th scope="col">Invoice</th></tr>
                    </thead>
                    <tbody>
                      {linkedParts.map((part) => (
                        <tr key={part.id}>
                          <td>{part.name}</td>
                          <td>{part.quantity}</td>
                          <td>{formatPartPrice(part.unitPrice, booking.currency || "INR")}</td>
                          <td>{part.customerApproval === "approved" ? "Approved for order and installation" : part.customerApproval === "declined" ? "Declined" : "Awaiting approval"}</td>
                          <td>
                            <select
                              aria-label={`Status for ${part.name}`}
                              value={part.status || "requested"}
                              disabled={updatingPartId === part.id}
                              onChange={(event) => changePartStatus(part, event.target.value)}
                            >
                              {partStatuses.map(([value, label]) => <option key={value} value={value}
                                disabled={!['requested', 'cancelled'].includes(value) && part.customerApproval !== 'approved'}>{label}</option>)}
                            </select>
                          </td>
                          <td>
                            <button type="button" className="booking-part-invoice-add"
                              aria-label={`Add ${part.name} to invoice`}
                              title={part.customerApproval !== "approved" ? "Customer approval required" : "Add to invoice"}
                              disabled={part.customerApproval !== "approved" || part.status === "cancelled" || updatingPartId === part.id || invoiceRows.some((row) => row.document?.lines?.some((line) => String(line.bookingPartId) === String(part.id)))}
                              onClick={() => addPartToInvoice(part)}>+</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {partStatusError && <p className="booking-form-error" role="alert">{partStatusError}</p>}
            </section>
            <div>
              <h3>Add parts from inspection findings</h3>
              <p>Items needing attention, marked failed, or flagged for an upgrade or customer concern are selected automatically. Review the list and enter each price before saving.</p>
            </div>
            {partsLoading ? (
              <Skeleton label="Loading inspection items" />
            ) : partsLoadError ? (
              <div className="booking-form-error" role="alert">
                <p>{partsLoadError}</p>
                <button type="button" onClick={() => setPartsOptionsAttempt((value) => value + 1)}>Try again</button>
              </div>
            ) : partOptions.length === 0 ? (
              <p className="booking-results-empty" role="status">No inspection checklist items are available.</p>
            ) : (
              <>
                <div className="booking-part-rows">
                  {partsDraft.map((part, index) => (
                    <div className="booking-part-row" key={part.rowId}>
                      <label>
                        Part {part.result && <span className="booking-part-finding">{resultLabels[part.result] || part.result}</span>}
                        <select
                          required
                          value={part.checklistItemId}
                          disabled={partsSaved}
                          onChange={(event) => updatePartRow(part.rowId, "checklistItemId", event.target.value)}
                        >
                          <option value="">Choose inspection item</option>
                          {partOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.checklistName} · {option.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        <span>Quantity<span className="required-mark" aria-hidden="true">*</span></span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={part.quantity}
                          disabled={partsSaved}
                          onChange={(event) => updatePartRow(part.rowId, "quantity", event.target.value)}
                        />
                      </label>
                      <label>
                        <span>Price per item<span className="required-mark" aria-hidden="true">*</span></span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          required
                          value={part.unitPrice}
                          disabled={partsSaved}
                          onChange={(event) => updatePartRow(part.rowId, "unitPrice", event.target.value)}
                        />
                      </label>
                      {partsDraft.length > 1 && !partsSaved && (
                        <button
                          type="button"
                          className="booking-part-remove"
                          aria-label={`Remove part row ${index + 1}`}
                          onClick={() => setPartsDraft((current) => current.filter((row) => row.rowId !== part.rowId))}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {!partsSaved && (
                  <button type="button" className="booking-part-add" onClick={() => setPartsDraft((current) => [...current, newPartRow()])}>
                    Add another part
                  </button>
                )}
              </>
            )}
            {partsError && <p className="booking-form-error" role="alert">{partsError}</p>}
            {partsSuccess && <p className="booking-success" role="status">{partsSuccess}</p>}
            <div className="booking-modal-actions booking-parts-actions">
              <button type="button" onClick={onClose}>Close</button>
              <button type="submit" className="booking-view-result-button" disabled={partsLoading || partOptions.length === 0 || partsSubmitting || partsSubmitted}>
                {partsSubmitting
                  ? "Adding parts…"
                  : partsSubmitted
                    ? "Parts Added"
                    : partsSaved
                      ? "Retry Status Update"
                      : "Add Parts"}
              </button>
            </div>
          </form>
        ) : (
          <>
            {partsSuccess && <p className="booking-success" role="status">{partsSuccess}</p>}
            <ManagerInvoiceEditor key={invoiceRevision} booking={booking} parts={linkedParts} showFinalInvoiceOverview={showFinalInvoiceOverview} onCountChange={setInvoiceCount} />
          </>
        )}
        {(isResultTab || activeTab === "customer-invoice") && (
          <div className="booking-modal-actions">
            {onConfirmReadyForPickup && booking.status === "completed" && <>
              {readyError && <p role="alert" className="booking-form-error">{readyError}</p>}
              <button type="button" className="booking-view-result-button" disabled={confirmingReady}
                onClick={async () => {
                  setConfirmingReady(true);
                  setReadyError("");
                  try { await onConfirmReadyForPickup(booking); }
                  catch (failure) { setReadyError(failure.message || "Unable to confirm pickup readiness."); }
                  finally { setConfirmingReady(false); }
                }}>
                {confirmingReady ? "Confirming…" : "Confirm ready for pickup"}
              </button>
            </>}
            <button type="button" onClick={onClose}>Close</button>
          </div>
        )}
      </dialog>

      <dialog closedby="any"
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
