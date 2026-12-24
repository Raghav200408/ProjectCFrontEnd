import { useEffect, useRef, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import { LuClock3, LuPrinter, LuX } from "react-icons/lu";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import {
  PortalPageState,
  Empty,
  PageHeader,
} from "../components/portal/PortalUi.jsx";
import { date, money } from "../components/portal/portalFormat.js";
import { listMyInvoices } from "../services/invoiceService.js";
import "../styles/Bookings.css";
import "../styles/Invoices.css";

const invoiceHeaders = ["Invoice", "Booking", "Date", "Vehicle", "Amount", "Actions"];

function InvoiceStatement({ invoice, onClose }) {
  const dialogRef = useRef(null);
  const { document: details, currency } = invoice;
  const paymentStatus = details.paymentStatus?.toLowerCase();
  const additionalDetails = [
    ["Workshop address", details.address],
    ["Workshop contact", details.phoneEmail],
    ["GSTIN / Tax ID", details.gstin],
    ["Customer phone", details.customerPhone],
    ["Customer address", details.customerAddress],
    ["VIN", details.vin],
    ["Odometer", details.odometer != null && details.odometer !== "" ? `${details.odometer} km` : null],
    ["Next service due", details.nextDue],
    ["Terms", details.terms],
  ].filter(([, value]) => value != null && String(value).trim() !== "");

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="invoice-statement"
      aria-labelledby="invoice-statement-title"
      closedby="any"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="invoice-statement-heading">
        <div>
          <p className="invoice-statement-brand">
            {details.workshopName && details.workshopName !== "AutoCare"
              ? details.workshopName
              : <>Auto<span>Care</span></>}
          </p>
          <h2 id="invoice-statement-title">Service invoice</h2>
          <p className="invoice-statement-reference">{invoice.invoiceNumber}</p>
        </div>
        <button className="invoice-statement-close" type="button" aria-label="Close invoice" onClick={onClose}>
          <LuX aria-hidden="true" />
        </button>
      </header>
      <dl className="invoice-statement-facts">
        <div>
          <dt>Billed to</dt><dd>{details.customerName || "—"}</dd>
          <dt>Date issued</dt><dd>{date(details.invoiceDate)}</dd>
        </div>
        <div>
          <dt>Vehicle</dt><dd>{[details.vehicleName, details.vehicleRegistration].filter(Boolean).join(" · ") || "—"}</dd>
          <dt>Booking reference</dt><dd>{details.bookingReference || "—"}</dd>
        </div>
      </dl>
      <table aria-label="Service charges">
        <thead><tr><th scope="col">Service</th><th scope="col">Qty</th><th scope="col">Rate</th><th scope="col">Discount</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          {(details.lines || []).map((line, index) => (
            <tr key={index}>
              <th scope="row">{line.kind === "additional_charge" ? `Additional charge: ${line.description}` : line.description}</th>
              <td data-label="Qty">{line.qty}</td>
              <td data-label="Rate">{money(line.rate, currency)}</td>
              <td data-label="Discount">{money(line.discount, currency)}</td>
              <td>{money(Number(line.qty) * Number(line.rate) - Number(line.discount), currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="invoice-statement-footer">
        <div className="invoice-statement-actions">
          <p className="invoice-statement-status" data-status={paymentStatus}>
            {paymentStatus === "pending" && <LuClock3 aria-hidden="true" />}
            {paymentStatus ? `Payment ${paymentStatus}` : "Payment status unavailable"}
          </p>
          {details.paymentMode && <p className="invoice-statement-method">Payment method · {details.paymentMode}</p>}
          <button type="button" onClick={() => window.print()}><LuPrinter aria-hidden="true" /> Print / Save PDF</button>
        </div>
        <dl className="invoice-statement-totals">
          <div><dt>Subtotal</dt><dd>{money(invoice.subtotal, currency)}</dd></div>
          <div><dt>CGST</dt><dd>{money(invoice.cgstAmount, currency)}</dd></div>
          <div><dt>SGST</dt><dd>{money(invoice.sgstAmount, currency)}</dd></div>
          <div><dt>Grand total</dt><dd>{money(invoice.grandTotal, currency)}</dd></div>
        </dl>
      </footer>
      {additionalDetails.length > 0 && (
        <details className="invoice-statement-additional">
          <summary>Additional invoice details</summary>
          <dl>{additionalDetails.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </details>
      )}
    </dialog>
  );
}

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
      <div className="customer-portal bookings-page">
        <PageHeader
          title="Invoices"
          subtitle="View finalized charges for your services."
        />
        {loading ? (
          <Skeleton label="Loading invoices" />
        ) : error ? (
          <p role="alert">{error}</p>
        ) : invoices.length ? (
          <div className="bookings-card">
            <div className="bookings-table-wrap">
              <ReusableAgGrid
                label="Your service invoices"
                captionClassName="bookings-table-caption"
                className="bookings-table"
                headers={invoiceHeaders}
                rows={invoices.map((invoice) => ({
                  id: invoice.id,
                  cells: [
                    <div key="invoice" className="booking-reference">{invoice.invoiceNumber}</div>,
                    invoice.document.bookingReference,
                    invoice.document.invoiceDate,
                    [invoice.document.vehicleName, invoice.document.vehicleRegistration].filter(Boolean).join(" "),
                    money(invoice.grandTotal, invoice.currency),
                    <button
                      key="view"
                      className="booking-view-result-button"
                      type="button"
                      aria-label={`View invoice ${invoice.invoiceNumber}`}
                      onClick={() => setSelected(invoice)}
                    >
                      View invoice
                    </button>,
                  ],
                }))}
              />
            </div>
          </div>
        ) : (
          <Empty text="No finalized invoices yet" />
        )}
        {selected && <InvoiceStatement invoice={selected} onClose={() => setSelected(null)} />}
      </div>
    </PortalPageState>
  );
}
