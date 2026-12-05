import { useEffect, useState } from "react";
import { usePortalData } from "../components/portal/usePortalData.js";
import {
  PortalPageState,
  Empty,
  PageHeader,
} from "../components/portal/PortalUi.jsx";
import { money } from "../components/portal/portalFormat.js";
import { listMyInvoices } from "../services/invoiceService.js";

export default function Invoices() {
  const portal = usePortalData();
  const [invoices, setInvoices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    listMyInvoices()
      .then((rows) => {
        if (active) setInvoices(rows);
      })
      .catch((failure) => {
        if (active) setError(failure.message || "Unable to load invoices.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  return (
    <PortalPageState {...portal}>
      <div className="customer-portal">
        <PageHeader
          title="Invoices"
          subtitle="View finalized charges for your services."
        />
        {loading ? (
          <p>Loading invoices…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : invoices.length ? (
          <div className="cp-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Booking</th>
                  <th>Date</th>
                  <th>Vehicle</th>
                  <th>Amount</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>{invoice.invoiceNumber}</td>
                    <td>{invoice.document.bookingReference}</td>
                    <td>{invoice.document.invoiceDate}</td>
                    <td>
                      {invoice.document.vehicleName}{" "}
                      {invoice.document.vehicleRegistration}
                    </td>
                    <td>{money(invoice.grandTotal, invoice.currency)}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setSelected(invoice)}
                      >
                        View invoice
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No finalized invoices yet" />
        )}
        {selected && (
          <div
            className="invoice-view-backdrop"
            onClick={() => setSelected(null)}
          >
            <section
              className="invoice-view"
              role="dialog"
              aria-modal="true"
              aria-label="Invoice"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="invoice-view-actions">
                <button type="button" onClick={() => window.print()}>
                  Print / Save PDF
                </button>
                <button type="button" onClick={() => setSelected(null)}>
                  Close
                </button>
              </div>
              <h2>{selected.document.workshopName || "AutoCare"}</h2>
              <p>
                {selected.document.address} {selected.document.phoneEmail}
              </p>
              <p>GSTIN / Tax ID: {selected.document.gstin || "—"}</p>
              <h3>Invoice {selected.invoiceNumber}</h3>
              <p>
                Date: {selected.document.invoiceDate} · Booking:{" "}
                {selected.document.bookingReference}
              </p>
              <p>
                Customer: {selected.document.customerName} ·{" "}
                {selected.document.customerPhone}
              </p>
              <p>Customer address: {selected.document.customerAddress || "—"}</p>
              <p>
                Vehicle: {selected.document.vehicleName} ·{" "}
                {selected.document.vehicleRegistration}
              </p>
              <p>VIN: {selected.document.vin || "—"} · Odometer: {selected.document.odometer || "—"} km</p>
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
                  {(selected.document.lines || []).map((line, index) => (
                    <tr key={index}>
                      <td>{line.description}</td>
                      <td>{line.qty}</td>
                      <td>{money(line.rate, selected.currency)}</td>
                      <td>{money(line.discount, selected.currency)}</td>
                      <td>
                        {money(
                          Number(line.qty) * Number(line.rate) -
                            Number(line.discount),
                          selected.currency,
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Subtotal: {money(selected.subtotal, selected.currency)}</p>
              <p>
                CGST: {money(selected.cgstAmount, selected.currency)} · SGST:{" "}
                {money(selected.sgstAmount, selected.currency)}
              </p>
              <h3>
                Grand total: {money(selected.grandTotal, selected.currency)}
              </h3>
              <p>
                Payment: {selected.document.paymentStatus} ·{" "}
                {selected.document.paymentMode}
              </p>
              <p>Next service due: {selected.document.nextDue || "—"}</p>
              <p>{selected.document.terms}</p>
            </section>
          </div>
        )}
      </div>
      <style>{`.invoice-view-backdrop{position:fixed;inset:0;background:#0009;z-index:2000;display:flex;align-items:center;justify-content:center;padding:20px}.invoice-view{background:#fff;color:#17263b;max-width:900px;width:100%;max-height:90vh;overflow:auto;padding:28px}.invoice-view-actions{display:flex;justify-content:flex-end;gap:12px}.invoice-view table{width:100%;border-collapse:collapse}.invoice-view th,.invoice-view td{padding:8px;border-bottom:1px solid #ddd;text-align:left}@media print{body *{visibility:hidden!important}.invoice-view,.invoice-view *{visibility:visible!important}.invoice-view{position:fixed;inset:0;max-width:none;max-height:none;overflow:visible}.invoice-view-actions{display:none!important}}`}</style>
    </PortalPageState>
  );
}
