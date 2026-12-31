import { useEffect, useMemo, useState } from "react";
import Skeleton from "./Skeleton.jsx";
import { createOrLoadInvoice, createNewInvoice, listBookingInvoices, saveInvoice, finalizeInvoice } from "../services/invoiceService.js";
import ManagerInvoiceOverview from "./ManagerInvoiceOverview.jsx";
import PortalSearch from "./portal/PortalSearch.jsx";
import "../styles/ManagerInvoiceEditor.css";

const field = (label, value, onChange, type = "text") => (
  <label className="mi-field">
    {label}
    <input
      type={type}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    />
  </label>
);
const money = (value, currency) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currency || "INR",
  }).format(Number(value) || 0);

export default function ManagerInvoiceEditor({ booking, parts = [], showFinalInvoiceOverview = false, onCountChange }) {
  const [invoice, setInvoice] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [workshopName, setWorkshopName] = useState("AutoCare");
  const [phoneEmail, setPhoneEmail] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceType, setServiceType] = useState("Paid");
  const [vin, setVin] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [vehicleName, setVehicleName] = useState("");
  const [vehicleRegistration, setVehicleRegistration] = useState("");
  const [terms, setTerms] = useState("Warranty applies as per manufacturer/workshop terms. Vehicles are tested/driven at owner's risk.");
  const service = booking.service || {};
  const [invoiceNo, setInvoiceNo] = useState(
    `INV-${booking.bookingReference?.replace(/\W/g, "") || booking.id}`,
  );
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [odometer, setOdometer] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("Pending");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [cgst, setCgst] = useState("9");
  const [sgst, setSgst] = useState("9");
  const [lines, setLines] = useState(() => [
    {
      description: service.name || "Service",
      qty: "1",
      rate: String(booking.bookingPrice ?? 0),
      discount: "0",
    },
  ]);
  const displayInvoice = (saved) => {
      setInvoice(saved);
      const d = saved.document;
      setInvoiceNo(saved.invoiceNumber);
      setWorkshopName(d.workshopName ?? "AutoCare");
      setAddress(d.address ?? "");
      setPhoneEmail(d.phoneEmail ?? "");
      setGstin(d.gstin ?? "");
      setInvoiceDate(d.invoiceDate ?? "");
      setServiceType(d.serviceType ?? "Paid");
      setVin(d.vin ?? "");
      setCustomerAddress(d.customerAddress ?? "");
      setCustomerName(d.customerName ?? "");
      setCustomerPhone(d.customerPhone ?? "");
      setVehicleName(d.vehicleName ?? "");
      setVehicleRegistration(d.vehicleRegistration ?? "");
      setOdometer(d.odometer ?? "");
      setNextDue(d.nextDue ?? "");
      setNextServiceDate(d.nextServiceDate ?? "");
      setPaymentStatus(d.paymentStatus ?? "Pending");
      setPaymentMode(d.paymentMode ?? "UPI");
      setCgst(String(d.cgst ?? 9));
      setSgst(String(d.sgst ?? 9));
      setTerms(d.terms ?? "");
      setLines(d.lines ?? []);
  };
  useEffect(() => {
    let active = true;
    setInvoice(null);
    setError("");
    listBookingInvoices(booking.id).then(async (rows) => {
      if (!active) return;
      let available = rows;
      if (available.length === 0) {
        const created = await createOrLoadInvoice(booking.id);
        available = [created];
      }
      if (!active) return;
      setInvoices(available);
      onCountChange?.(available.length);
      displayInvoice(available.find((row) => row.status === "draft") || available.at(-1));
    }).catch((failure) => { if (active) setError(failure.message || "Unable to load invoices."); });
    return () => { active = false; };
  }, [booking.id]);
  const addInvoice = async () => {
    if (busy || invoices.some((row) => row.status === "draft")) return;
    setBusy(true);
    setError("");
    try {
      const created = await createNewInvoice(booking.id);
      const updated = [...invoices, created];
      setInvoices(updated);
      onCountChange?.(updated.length);
      displayInvoice(created);
    } catch (failure) {
      setError(failure.message || "Unable to create invoice.");
    } finally { setBusy(false); }
  };
  const document = () => ({ ...invoice.document, workshopName, address, phoneEmail, gstin,
    invoiceDate, serviceType, vin, customerAddress, customerName, customerPhone,
    vehicleName, vehicleRegistration, odometer, nextDue, nextServiceDate, paymentStatus,
    paymentMode, cgst: Number(cgst), sgst: Number(sgst), terms, lines });
  const persist = async (finalize = false) => {
    if (!invoice || busy) return;
    setBusy(true);
    setError("");
    try {
      let saved = await saveInvoice(invoice.id, document());
      if (finalize) saved = await finalizeInvoice(saved.id);
      setInvoice(saved);
      setInvoices((current) => current.map((row) => row.id === saved.id ? saved : row));
      setLines(saved.document.lines ?? []);
    } catch (failure) {
      setError(failure.message || "Unable to save invoice.");
    } finally { setBusy(false); }
  };
  const subtotal = useMemo(
    () =>
      lines.reduce(
        (s, l) =>
          s + Math.max(0, Math.max(0, Number(l.qty) || 0) * Math.max(0, Number(l.rate) || 0) - Math.max(0, Number(l.discount) || 0)),
        0,
      ),
    [lines],
  );
  const cgstAmount = (subtotal * (Number(cgst) || 0)) / 100;
  const sgstAmount = (subtotal * (Number(sgst) || 0)) / 100;
  const update = (i, key, value) =>
    setLines((current) =>
      current.map((line, index) =>
        index === i ? { ...line, [key]: value } : line,
      ),
    );
  const query = search.trim().toLowerCase();
  const matchingInvoices = invoices.filter((row) =>
    [row.invoiceNumber, row.status === "final" ? "Final" : "Draft", row.document?.invoiceDate]
      .join(" ").toLowerCase().includes(query));
  const selectedInvoiceId = matchingInvoices.some((row) => row.id === invoice?.id) ? invoice.id : "";

  return (
    <div className="mi-wrap">
      {error && <p role="alert" className="booking-form-error">{error}</p>}
      {!invoice && !error && <Skeleton variant="form" label="Loading invoice" />}
      {invoices.length > 1 && <PortalSearch label="Find an invoice" placeholder="Search by invoice number, date, or status" value={search} onChange={setSearch} />}
      {query && !matchingInvoices.length && <p role="status">No invoices match your search.</p>}
      <div className="mi-selection">
        <div className="mi-selection-summary"><strong>Invoices for this booking</strong><span>{booking.bookingReference} · {invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}</span></div>
        <label className="mi-select-label">Invoice to view <select value={selectedInvoiceId} disabled={!matchingInvoices.length} onChange={(event) => displayInvoice(invoices.find((row) => String(row.id) === event.target.value))}>
          <option value="" disabled>Select an invoice</option>
          {matchingInvoices.map((row) => <option key={row.id} value={row.id}>{row.invoiceNumber} · {row.status === "final" ? "Final" : "Draft"}</option>)}
        </select></label>
        <button type="button" disabled={busy || invoices.some((row) => row.status === "draft")} onClick={addInvoice}>Create another invoice</button>
      </div>
      <div className="mi-toolbar">
        <strong>{invoice?.status === "final" ? "Finalized invoice · view only" : "Invoice draft · editable"}</strong>
        <button type="button" disabled={!invoice || busy || invoice.status === "final"} onClick={() => persist(false)}>Save draft</button>
        <button type="button" disabled={!invoice || busy || invoice.status === "final"} onClick={() => persist(true)}>Finalize and lock invoice</button>
        <button
          type="button"
          disabled={!invoice || invoice.status === "final"}
          onClick={() =>
            setLines((current) => [
              ...current,
              { description: "", qty: "1", rate: "0", discount: "0" },
            ])
          }
        >
          Add service or part
        </button>
        <button
          type="button"
          disabled={!invoice || busy || invoice.status === "final"}
          onClick={() => setLines((current) => [
            ...current,
            { kind: "additional_charge", description: "", qty: "1", rate: "0", discount: "0" },
          ])}
        >
          Add additional charge
        </button>
        <button type="button" disabled={invoice?.status !== "final"} onClick={() => window.print()}>
          Print invoice
        </button>
      </div>
      {showFinalInvoiceOverview && invoice?.status === "final" ? <ManagerInvoiceOverview invoice={invoice} booking={booking} /> : (
      <article className="mi-paper" inert={invoice?.status === "final"}>
        <h2>{field("Workshop name", workshopName, setWorkshopName)}</h2>
        <div className="mi-grid">
          {field("Workshop address", address, setAddress)}
          {field("Workshop phone or email", phoneEmail, setPhoneEmail)}
          {field("Workshop GSTIN or tax ID (if applicable)", gstin, setGstin)}
        </div>
        <hr />
        <div className="mi-grid">
          <p><strong>Invoice number</strong><br />{invoiceNo}</p>
          {field(
            "Invoice date",
            invoiceDate,
            setInvoiceDate,
            "date",
          )}
          <p><strong>Booking / job reference</strong><br />{booking.bookingReference}</p>
          {field("Service category", serviceType, setServiceType)}
        </div>
        <hr />
        <div className="mi-grid">
          <section>
            <h3>Customer details</h3>
            {field("Customer name", customerName, setCustomerName)}
            {field("Customer phone", customerPhone, setCustomerPhone)}
            {field("Customer address", customerAddress, setCustomerAddress)}
          </section>
          <section>
            <h3>Vehicle details</h3>
            {field("Registration number", vehicleRegistration, setVehicleRegistration)}
            {field("Vehicle", vehicleName, setVehicleName)}
            {field("VIN / Chassis No.", vin, setVin)}
            {field("Odometer (km)", odometer, setOdometer, "number")}
          </section>
        </div>
        <div className="mi-lines">
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Service or part description</th>
                <th>Quantity</th>
                <th>Unit price (₹)</th>
                <th>Discount (₹)</th>
                <th>Line total (₹)</th>
                <th className="mi-no-print"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
                if (l.kind === "additional_charge") return null;
                const amount = Math.max(
                  0,
                  (Number(l.qty) || 0) * (Number(l.rate) || 0) -
                    (Number(l.discount) || 0),
                );
                return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      <input
                        value={l.description}
                        onChange={(e) =>
                          update(i, "description", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={l.qty}
                        onChange={(e) => update(i, "qty", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={l.rate}
                        onChange={(e) => update(i, "rate", e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={l.discount}
                        onChange={(e) => update(i, "discount", e.target.value)}
                      />
                    </td>
                    <td>{money(amount, booking.currency)}</td>
                    <td className="mi-no-print">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((rows) => rows.filter((_, n) => n !== i))
                        }
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <section className="mi-additional-charges">
          <h3>Additional charges</h3>
          {lines.every((line) => line.kind !== "additional_charge") ? (
            <p>No additional charges added.</p>
          ) : (
            <div className="mi-lines">
              <table>
                <thead><tr><th>Charge description</th><th>Cost</th><th className="mi-no-print">Action</th></tr></thead>
                <tbody>
                  {lines.map((line, index) => line.kind === "additional_charge" && (
                    <tr key={index}>
                      <td><input aria-label={`Additional charge ${index + 1} description`} placeholder="What was charged?" value={line.description} onChange={(event) => update(index, "description", event.target.value)} /></td>
                      <td><input aria-label={`Additional charge ${index + 1} cost`} type="number" min="0" step="0.01" value={line.rate} onChange={(event) => update(index, "rate", event.target.value)} /></td>
                      <td className="mi-no-print"><button type="button" aria-label={`Remove additional charge ${index + 1}`} onClick={() => setLines((current) => current.filter((_, row) => row !== index))}>×</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p>Additional charges total: <strong>{money(lines.filter((line) => line.kind === "additional_charge").reduce((total, line) => total + (Number(line.rate) || 0), 0), booking.currency)}</strong></p>
        </section>
        <div className="mi-totals">
          <p>
            Subtotal before tax: <b>{money(subtotal, booking.currency)}</b>
          </p>
          <p>
            CGST rate (%):{" "}
            <input
              type="number"
              value={cgst}
              onChange={(e) => setCgst(e.target.value)}
            />{" "}
            {money(cgstAmount, booking.currency)}
          </p>
          <p>
            SGST rate (%):{" "}
            <input
              type="number"
              value={sgst}
              onChange={(e) => setSgst(e.target.value)}
            />{" "}
            {money(sgstAmount, booking.currency)}
          </p>
          <h3>
            Total amount payable:{" "}
            {money(subtotal + cgstAmount + sgstAmount, booking.currency)}
          </h3>
        </div>
        <hr />
        <div className="mi-grid">
          {field("Next service date", nextServiceDate, setNextServiceDate, "date")}
          {field("Next service due (km or notes)", nextDue, setNextDue)}
          <label className="mi-field">
            Payment status
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
            >
              <option>Pending</option>
              <option>Paid</option>
            </select>
          </label>
          <label className="mi-field">
            Payment method
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
            >
              {["UPI", "Cash", "Card", "Bank transfer", "Other"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="mi-field">
          Invoice terms and notes
          <textarea value={terms} onChange={(event) => setTerms(event.target.value)} />
        </label>
        <div className="mi-signatures">
          <span>Authorized signatory</span>
          <span>Customer signature</span>
        </div>
      </article>
      )}
      <style>{`.mi-wrap{max-height:65vh;overflow:auto}.mi-toolbar{display:flex;gap:10px;justify-content:flex-end;align-items:center;margin:12px 0}.mi-toolbar strong{margin-right:auto}.mi-toolbar button{padding:9px 14px}.mi-paper{background:white;color:#17263b;border:1px solid #d9e1eb;padding:24px;font-size:14px}.mi-paper h2{margin:0 0 10px}.mi-paper h3{margin:8px 0}.mi-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}.mi-field{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600}.mi-field input,.mi-field textarea,.mi-field select,.mi-lines input{border:1px solid #cbd5e1;padding:7px;background:white;color:#17263b;min-width:0}.mi-lines{overflow:auto}.mi-lines table{width:100%;border-collapse:collapse}.mi-lines th,.mi-lines td{padding:6px;border-bottom:1px solid #d9e1eb;text-align:left}.mi-lines input{width:100%;max-width:120px}.mi-totals{margin:12px 0 12px auto;width:min(320px,100%);text-align:right}.mi-totals input{width:55px}.mi-signatures{display:flex;justify-content:space-between;margin-top:42px;padding-top:8px;border-top:1px solid #738095}.mi-paper hr{border:0;border-top:1px solid #738095;margin:14px 0}@media print{@page{size:A4;margin:12mm}body *{visibility:hidden!important}.booking-results-modal[open]{position:static!important;display:block!important;inset:auto!important;margin:0!important;padding:0!important;width:100%!important;max-width:none!important;max-height:none!important;overflow:visible!important;border:0!important;box-shadow:none!important}.popup-form-header,.booking-results-tabs,.booking-modal-actions,.mi-toolbar{display:none!important}.mi-wrap{position:static!important;display:block!important;max-height:none!important;overflow:visible!important}.mi-paper,.mi-paper *{visibility:visible!important}.mi-paper{position:static!important;display:block!important;inset:auto!important;width:100%!important;max-height:none!important;overflow:visible!important;border:0!important;padding:0!important;font-size:10pt!important;color:#000!important}.mi-paper input,.mi-paper textarea,.mi-paper select{border:0!important;padding:0!important;appearance:none!important;color:#000!important;background:transparent!important}.mi-grid{display:grid!important;grid-template-columns:1fr 1fr!important;break-inside:avoid}.mi-lines{overflow:visible!important}.mi-lines table{display:table!important}.mi-lines thead{display:table-header-group!important}.mi-lines tbody{display:table-row-group!important}.mi-lines tr{break-inside:avoid}.mi-lines th,.mi-lines td{padding:4px!important}.mi-lines input{max-width:none!important;width:100%!important}.mi-no-print{display:none!important}.mi-signatures{break-inside:avoid}}`}</style>
    </div>
  );
}
