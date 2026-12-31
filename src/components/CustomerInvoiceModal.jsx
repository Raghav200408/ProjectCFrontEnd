import { date, money } from "./portal/portalFormat.js";

export default function CustomerInvoiceModal({ invoice, onClose }) {
  const document = invoice.document ?? {};
  return (
    <>
      <div className="invoice-view-backdrop" onClick={onClose}>
        <section
          className="invoice-view"
          role="dialog"
          aria-modal="true"
          aria-label={`Invoice ${invoice.invoiceNumber}`}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="invoice-view-actions">
            <button type="button" onClick={() => window.print()}>
              Print / Save PDF
            </button>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
          <h2>{document.workshopName || "AutoCare"}</h2>
          <p>
            {document.address} {document.phoneEmail}
          </p>
          <p>GSTIN / Tax ID: {document.gstin || "—"}</p>
          <h3>Invoice {invoice.invoiceNumber}</h3>
          <p>
            Date: {document.invoiceDate || "—"} · Booking:{" "}
            {document.bookingReference || "—"}
          </p>
          <p>
            Customer: {document.customerName || "—"} ·{" "}
            {document.customerPhone || "—"}
          </p>
          <p>Customer address: {document.customerAddress || "—"}</p>
          <p>
            Vehicle: {document.vehicleName || "—"} ·{" "}
            {document.vehicleRegistration || "—"}
          </p>
          <p>
            VIN: {document.vin || "—"} · Odometer: {document.odometer || "—"} km
          </p>
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Qty</th>
                <th>Rate</th>
                <th>Discount</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {(document.lines || []).map((line, index) => (
                <tr key={index}>
                  <td>{line.kind === "additional_charge" ? `Additional charge: ${line.description}` : line.description}</td>
                  <td>{line.qty}</td>
                  <td>{money(line.rate, invoice.currency)}</td>
                  <td>{money(line.discount, invoice.currency)}</td>
                  <td>
                    {money(
                      Number(line.qty) * Number(line.rate) -
                        Number(line.discount),
                      invoice.currency,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Subtotal: {money(invoice.subtotal, invoice.currency)}</p>
          <p>
            CGST: {money(invoice.cgstAmount, invoice.currency)} · SGST:{" "}
            {money(invoice.sgstAmount, invoice.currency)}
          </p>
          <h3>Grand total: {money(invoice.grandTotal, invoice.currency)}</h3>
          <p>
            Payment: {document.paymentStatus || "—"} ·{" "}
            {document.paymentMode || "—"}
          </p>
          <p>Next service date: {document.nextServiceDate ? date(document.nextServiceDate) : "—"}</p>
          {document.nextDue && <p>Next service due (km or notes): {document.nextDue}</p>}
          <p>{document.terms}</p>
        </section>
      </div>
      <style>{`.invoice-view-backdrop{position:fixed;inset:0;background:#0009;z-index:2000;display:flex;align-items:center;justify-content:center;padding:20px}.invoice-view{background:#fff;color:#17263b;max-width:900px;width:100%;max-height:90vh;overflow:auto;padding:28px}.invoice-view-actions{display:flex;justify-content:flex-end;gap:12px}.invoice-view table{width:100%;border-collapse:collapse}.invoice-view th,.invoice-view td{padding:8px;border-bottom:1px solid #ddd;text-align:left}@media print{body *{visibility:hidden!important}.invoice-view,.invoice-view *{visibility:visible!important}.invoice-view{position:fixed;inset:0;max-width:none;max-height:none;overflow:visible}.invoice-view-actions{display:none!important}}`}</style>
    </>
  );
}
