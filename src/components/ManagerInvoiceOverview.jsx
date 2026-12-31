import { LuCarFront, LuClock3, LuLockKeyhole, LuPrinter } from "react-icons/lu";
import { date, money } from "./portal/portalFormat.js";
import "../styles/ManagerInvoiceOverview.css";

export default function ManagerInvoiceOverview({ invoice, booking }) {
  const details = invoice.document;
  const currency = invoice.currency || booking.currency || "INR";
  const paymentStatus = details.paymentStatus?.toLowerCase();
  const vehicle = [details.vehicleName, details.vehicleRegistration].filter(Boolean).join(" · ");
  const taxes = Number(invoice.cgstAmount ?? 0) + Number(invoice.sgstAmount ?? 0);
  const workshopDetails = [
    ["Workshop", details.workshopName || "AutoCare"],
    ["Service type", details.serviceType],
    ["RO / Job Card No.", details.bookingReference || booking.bookingReference],
    ["Workshop address", details.address],
    ["Workshop contact", details.phoneEmail],
    ["GSTIN / Tax ID", details.gstin],
    ["Customer phone", details.customerPhone],
    ["Customer address", details.customerAddress],
    ["VIN / Chassis No.", details.vin],
    ["Odometer", details.odometer != null && details.odometer !== "" ? `${details.odometer} km` : null],
    ["Next service date", details.nextServiceDate && date(details.nextServiceDate)],
    ["Next service due (km or notes)", details.nextDue],
    ["Terms & notes", details.terms],
  ].filter(([, value]) => value != null && String(value).trim() !== "");

  return (
    <section className="manager-invoice-overview" aria-labelledby="manager-invoice-title">
      <header className="manager-invoice-hero">
        <div>
          <p className="manager-invoice-final"><LuLockKeyhole aria-hidden="true" /> Finalized</p>
          <h2 id="manager-invoice-title">Service invoice</h2>
          <p>{invoice.invoiceNumber}</p>
          {details.invoiceDate && <p>Issued {date(details.invoiceDate)}</p>}
        </div>
        <div>
          <p className="manager-invoice-status" data-status={paymentStatus}>
            {paymentStatus === "pending" && <LuClock3 aria-hidden="true" />}
            {paymentStatus ? `Payment ${paymentStatus}` : "Payment status unavailable"}
          </p>
          <p className="manager-invoice-amount" aria-label={`Grand total ${money(invoice.grandTotal, currency)}`}>
            {money(invoice.grandTotal, currency)}
          </p>
          {details.paymentMode && <p>Payment method · {details.paymentMode}</p>}
        </div>
      </header>
      {(vehicle || details.customerName) && (
        <div className="manager-invoice-vehicle">
          <LuCarFront aria-hidden="true" />
          <div>
            {vehicle && <strong>{vehicle}</strong>}
            {details.customerName && <p>{details.customerName}</p>}
          </div>
        </div>
      )}
      <ul className="manager-invoice-lines" aria-label="Invoice line items">
        {(details.lines ?? []).map((line, index) => {
          const quantity = Math.max(0, Number(line.qty) || 0);
          const rate = Math.max(0, Number(line.rate) || 0);
          const discount = Math.max(0, Number(line.discount) || 0);
          return (
            <li key={index}>
              <div>
                <strong>{line.kind === "additional_charge" ? `Additional charge: ${line.description}` : line.description}</strong>
                <p>{quantity} × {money(rate, currency)} · {discount ? `Discount ${money(discount, currency)}` : "No discount"}</p>
              </div>
              <strong>{money(Math.max(0, quantity * rate - discount), currency)}</strong>
            </li>
          );
        })}
      </ul>
      <details open>
        <summary>Tax breakdown <span>{money(taxes, currency)}</span></summary>
        <dl className="manager-invoice-taxes">
          <div><dt>Subtotal</dt><dd>{money(invoice.subtotal, currency)}</dd></div>
          <div><dt>CGST</dt><dd>{money(invoice.cgstAmount, currency)}</dd></div>
          <div><dt>SGST</dt><dd>{money(invoice.sgstAmount, currency)}</dd></div>
        </dl>
      </details>
      <details open>
        <summary>Workshop and job card</summary>
        <dl className="manager-invoice-workshop">
          {workshopDetails.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </details>
      <footer className="manager-invoice-footer">
        <button type="button" onClick={() => window.print()}><LuPrinter aria-hidden="true" /> Print invoice</button>
      </footer>
      <div className="manager-invoice-signatures">
        <span>Authorized signatory</span><span>Customer signature</span>
      </div>
    </section>
  );
}
