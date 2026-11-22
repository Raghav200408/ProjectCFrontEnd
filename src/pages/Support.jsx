import { FaArrowRight, FaCheckCircle, FaFileInvoiceDollar, FaHeadset } from "react-icons/fa";
import { PageHeader } from "../components/portal/PortalUi.jsx";

export default function Support() {
  return <div className="customer-portal"><SupportContent /></div>;
}

function SupportContent() {
  return (
    <>
      <PageHeader title="Support & Help" subtitle="Get help, track requests, or contact our team." />
      <div className="cp-support-grid">
        <section className="cp-panel">
          <h2>Popular topics</h2>
          {["Booking a service", "Service process", "Payments and invoices", "Vehicle care tips", "Account and profile"].map((topic) => (
            <div className="cp-topic" key={topic}><FaCheckCircle />{topic}<FaArrowRight /></div>
          ))}
        </section>
        <section className="cp-panel">
          <h2>Contact us</h2>
          <div className="cp-contact"><FaHeadset /><div><b>Customer care</b><span>+91 40 1234 5678</span><small>Monday–Saturday, 9:00 AM–7:00 PM</small></div></div>
          <div className="cp-contact"><FaFileInvoiceDollar /><div><b>Email support</b><span>support@autocare.com</span><small>We usually reply within 24 hours.</small></div></div>
          <p className="cp-note">Support-ticket submission will be enabled when its backend module is available.</p>
        </section>
      </div>
    </>
  );
}
