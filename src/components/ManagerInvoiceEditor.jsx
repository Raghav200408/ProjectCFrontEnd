import { useMemo, useState } from "react";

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

export default function ManagerInvoiceEditor({ booking, parts = [] }) {
  const customer = booking.customer || {};
  const vehicle = booking.vehicle || {};
  const service = booking.service || {};
  const [invoiceNo, setInvoiceNo] = useState(
    `INV-${booking.bookingReference?.replace(/\W/g, "") || booking.id}`,
  );
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [odometer, setOdometer] = useState("");
  const [nextDue, setNextDue] = useState("");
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
    ...parts.map((p) => ({
      description: p.name,
      qty: String(p.quantity),
      rate: String(p.unitPrice),
      discount: "0",
    })),
  ]);
  const subtotal = useMemo(
    () =>
      lines.reduce(
        (s, l) =>
          s +
          Math.max(0, Number(l.qty) || 0) * Math.max(0, Number(l.rate) || 0) -
          Math.max(0, Number(l.discount) || 0),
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
  return (
    <div className="mi-wrap">
      <div className="mi-toolbar">
        <strong>Editable invoice preview</strong>
        <button
          type="button"
          onClick={() =>
            setLines((current) => [
              ...current,
              { description: "", qty: "1", rate: "0", discount: "0" },
            ])
          }
        >
          Add line
        </button>
        <button type="button" onClick={() => window.print()}>
          Print invoice
        </button>
      </div>
      <article className="mi-paper">
        <h2>{field("Workshop / service center", "AutoCare", () => {})}</h2>
        <div className="mi-grid">
          {field("Address", address, setAddress)}
          {field("Phone / Email", "", () => {})}
          {field("GSTIN / Tax ID", gstin, setGstin)}
        </div>
        <hr />
        <div className="mi-grid">
          {field("Invoice No.", invoiceNo, setInvoiceNo)}
          {field(
            "Invoice Date",
            new Date().toISOString().slice(0, 10),
            () => {},
            "date",
          )}
          {field("RO / Job Card No.", booking.bookingReference, () => {})}
          {field("Service Type", "Paid", () => {})}
        </div>
        <hr />
        <div className="mi-grid">
          <section>
            <h3>Customer details</h3>
            <p>
              {[customer.firstName, customer.lastName]
                .filter(Boolean)
                .join(" ")}
            </p>
            <p>{customer.phone || "Phone not recorded"}</p>
            {field("Customer address", address, setAddress)}
          </section>
          <section>
            <h3>Vehicle details</h3>
            <p>{vehicle.registrationNumber || "Registration not recorded"}</p>
            <p>
              {vehicle.make} {vehicle.model} {vehicle.manufacturingYear || ""}
            </p>
            {field("VIN / Chassis No.", vehicle.vin || "", () => {})}
            {field("Odometer (km)", odometer, setOdometer, "number")}
          </section>
        </div>
        <div className="mi-lines">
          <table>
            <thead>
              <tr>
                <th>Sr.</th>
                <th>Item / service description</th>
                <th>Qty</th>
                <th>Rate</th>
                <th>Discount</th>
                <th>Amount</th>
                <th className="mi-no-print"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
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
        <div className="mi-totals">
          <p>
            Subtotal: <b>{money(subtotal, booking.currency)}</b>
          </p>
          <p>
            CGST ({cgst}%):{" "}
            <input
              type="number"
              value={cgst}
              onChange={(e) => setCgst(e.target.value)}
            />{" "}
            {money(cgstAmount, booking.currency)}
          </p>
          <p>
            SGST ({sgst}%):{" "}
            <input
              type="number"
              value={sgst}
              onChange={(e) => setSgst(e.target.value)}
            />{" "}
            {money(sgstAmount, booking.currency)}
          </p>
          <h3>
            Grand total:{" "}
            {money(subtotal + cgstAmount + sgstAmount, booking.currency)}
          </h3>
        </div>
        <hr />
        <div className="mi-grid">
          {field("Next service due (date / km)", nextDue, setNextDue)}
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
            Payment mode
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
          Terms & notes
          <textarea defaultValue="Warranty applies as per manufacturer/workshop terms. Vehicles are tested/driven at owner's risk." />
        </label>
        <div className="mi-signatures">
          <span>Authorized signatory</span>
          <span>Customer signature</span>
        </div>
      </article>
      <style>{`.mi-wrap{max-height:65vh;overflow:auto}.mi-toolbar{display:flex;gap:10px;justify-content:flex-end;align-items:center;margin:12px 0}.mi-toolbar strong{margin-right:auto}.mi-toolbar button{padding:9px 14px}.mi-paper{background:white;color:#17263b;border:1px solid #d9e1eb;padding:24px;font-size:14px}.mi-paper h2{margin:0 0 10px}.mi-paper h3{margin:8px 0}.mi-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}.mi-field{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600}.mi-field input,.mi-field textarea,.mi-field select,.mi-lines input{border:1px solid #cbd5e1;padding:7px;background:white;color:#17263b;min-width:0}.mi-lines{overflow:auto}.mi-lines table{width:100%;border-collapse:collapse}.mi-lines th,.mi-lines td{padding:6px;border-bottom:1px solid #d9e1eb;text-align:left}.mi-lines input{width:100%;max-width:120px}.mi-totals{margin:12px 0 12px auto;width:min(320px,100%);text-align:right}.mi-totals input{width:55px}.mi-signatures{display:flex;justify-content:space-between;margin-top:42px;padding-top:8px;border-top:1px solid #738095}.mi-paper hr{border:0;border-top:1px solid #738095;margin:14px 0}@media print{@page{size:A4;margin:12mm}body *{visibility:hidden!important}.booking-results-modal[open]{position:static!important;display:block!important;inset:auto!important;margin:0!important;padding:0!important;width:100%!important;max-width:none!important;max-height:none!important;overflow:visible!important;border:0!important;box-shadow:none!important}.booking-modal-header,.booking-results-tabs,.booking-modal-actions,.mi-toolbar{display:none!important}.mi-wrap{position:static!important;display:block!important;max-height:none!important;overflow:visible!important}.mi-paper,.mi-paper *{visibility:visible!important}.mi-paper{position:static!important;display:block!important;inset:auto!important;width:100%!important;max-height:none!important;overflow:visible!important;border:0!important;padding:0!important;font-size:10pt!important;color:#000!important}.mi-paper input,.mi-paper textarea,.mi-paper select{border:0!important;padding:0!important;appearance:none!important;color:#000!important;background:transparent!important}.mi-grid{display:grid!important;grid-template-columns:1fr 1fr!important;break-inside:avoid}.mi-lines{overflow:visible!important}.mi-lines table{display:table!important}.mi-lines thead{display:table-header-group!important}.mi-lines tbody{display:table-row-group!important}.mi-lines tr{break-inside:avoid}.mi-lines th,.mi-lines td{padding:4px!important}.mi-lines input{max-width:none!important;width:100%!important}.mi-no-print{display:none!important}.mi-signatures{break-inside:avoid}}`}</style>
    </div>
  );
}
