import { useState } from "react";
import { confirmAction, notify } from "../components/AppFeedback.jsx";
import { CalendarDays, CarFront, ChevronRight, Mail, MapPin, Phone, Plus, ReceiptText, Search, UserRound, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "../components/portal/PortalUi.jsx";
import { saveCustomerProfilePreferences, useCustomerProfilePreferences } from "../services/customerProfileService.js";
import { useSessionUser } from "../services/session.js";

const supportEmail = "support@autocare.com";

const topics = [
  { icon: CalendarDays, title: "Booking a service", description: "Choose a vehicle and service, then select a preferred appointment.", path: "/book", action: "Book a service" },
  { icon: Wrench, title: "Tracking a service", description: "Open a booking to see its current status and technician assignments.", path: "/bookings", action: "Go to My Bookings" },
  { icon: ReceiptText, title: "Payments and invoices", description: "Open a finalized invoice to review charges or save a PDF.", path: "/invoices", action: "Go to Invoices" },
  { icon: CarFront, title: "Managing vehicles", description: "See your registered vehicles and add a vehicle to your garage.", path: "/vehicles", action: "Go to My Vehicles" },
  { icon: UserRound, title: "Account and profile", description: "Update your name, email address or phone number in your profile.", path: "/profile", action: "Go to My Profile" },
];

function SupportRequests() {
  const user = useSessionUser();
  const customerId = user?.id ?? user?.userId;
  const { supportDrafts } = useCustomerProfilePreferences(customerId);
  const [editor, setEditor] = useState(null);
  const [error, setError] = useState("");

  function saveDrafts(drafts) {
    try {
      saveCustomerProfilePreferences(customerId, { supportDrafts: drafts });
      setError("");
      return true;
    } catch (failure) {
      setError(failure.message);
      return false;
    }
  }

  function save(event) {
    event.preventDefault();
    const subject = editor.subject.trim();
    const message = editor.message.trim();
    if (!subject || !message) {
      setError("Enter a subject and describe what you need help with.");
      return;
    }
    const draft = { id: editor.id ?? crypto.randomUUID(), subject, message };
    const drafts = editor.id ? supportDrafts.map((item) => item.id === editor.id ? draft : item)
      : [draft, ...supportDrafts];
    if (saveDrafts(drafts)) setEditor(null);
  }

  return <section className="cp-panel cp-support-requests" aria-labelledby="support-requests-heading">
    <div className="cp-support-request-heading">
      <div>
        <h2 id="support-requests-heading">My Support Requests</h2>
        <p>Save drafts in this browser and send them from your email app. Replies arrive in your inbox.</p>
      </div>
      {!editor && <button type="button" className="cp-primary" onClick={() => {
        setError("");
        setEditor({ subject: "", message: "" });
      }}><Plus size={16} aria-hidden="true" /> New request</button>}
    </div>
    {error && <p className="cp-inline-error" role="alert">{error}</p>}
    {editor ? <form className="cp-support-request-form" onSubmit={save}>
      <label><span>Subject<span className="required-mark" aria-hidden="true">*</span></span>
        <input required maxLength={100} value={editor.subject}
          onChange={(event) => setEditor({ ...editor, subject: event.target.value })} />
      </label>
      <label><span>Message<span className="required-mark" aria-hidden="true">*</span></span>
        <textarea required rows={4} maxLength={1000} value={editor.message}
          onChange={(event) => setEditor({ ...editor, message: event.target.value })} />
      </label>
      <div className="cp-support-request-actions">
        <button type="button" className="cp-secondary" onClick={() => { setEditor(null); setError(""); }}>Cancel</button>
        <button type="submit" className="cp-primary">Save draft</button>
      </div>
    </form> : supportDrafts.length === 0 && <div className="cp-profile-address-empty">
      <Mail size={22} aria-hidden="true" />
      <strong>No support drafts yet</strong>
    </div>}
    {supportDrafts.map((draft) => (
      <article className="cp-support-request-card" key={draft.id}>
        <h3>{draft.subject}</h3>
        <p>{draft.message}</p>
        <div className="cp-support-request-actions">
          <button type="button" className="cp-row-action" onClick={() => { setEditor(draft); setError(""); }}>Edit</button>
          <button type="button" className="cp-row-action" onClick={async () => {
            if (!(await confirmAction("Remove this draft?", { confirmLabel: "Remove" }))) return;
            if (saveDrafts(supportDrafts.filter((item) => item.id !== draft.id))) {
              if (editor?.id === draft.id) setEditor(null);
              notify("Draft removed.", "success");
            }
          }}>Remove</button>
          <a className="cp-primary" href={`mailto:${supportEmail}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.message)}`}>
            <Mail size={15} aria-hidden="true" /> Open in email
          </a>
        </div>
      </article>
    ))}
  </section>;
}

export default function Support() {
  const [query, setQuery] = useState("");
  const [showRequests, setShowRequests] = useState(false);
  const search = query.trim().toLowerCase();
  const matchingTopics = topics.filter(({ title, description }) =>
    `${title} ${description}`.toLowerCase().includes(search),
  );

  return (
    <div className="customer-portal cp-reference-page cp-support-page">
      <PageHeader title="Support & Help" subtitle="Find answers or contact our team." />
      <div className="cp-support-toolbar">
        <div className="cp-help-nav" aria-label="Support sections">
          <button type="button" aria-pressed={!showRequests} onClick={() => setShowRequests(false)}>Help Center</button>
          <button type="button" aria-pressed={showRequests} onClick={() => setShowRequests(true)}>My Support Requests</button>
        </div>
        {!showRequests && <label className="cp-help-search">
          <input type="search" aria-label="Search help articles" placeholder="Search for help articles..."
            value={query} onChange={(event) => setQuery(event.target.value)} />
          <span><Search size={16} aria-hidden="true" /></span>
        </label>}
      </div>
      <div className="cp-support-grid">
        {showRequests ? <SupportRequests /> : <section className="cp-panel">
            <h2>{search ? "Matching Topics" : "Popular Topics"}</h2>
            {matchingTopics.length === 0 && <p role="status">No matching help topics.</p>}
            {matchingTopics.map(({ icon: Icon, title, description, path, action }) => (
            <details className="cp-help-topic" key={path}>
              <summary>
                <span className="cp-help-topic-icon"><Icon size={16} aria-hidden="true" /></span>
                {title}<ChevronRight size={14} aria-hidden="true" />
              </summary>
              <p>{description}</p>
              <Link to={path}>{action}</Link>
            </details>
            ))}
        </section>}
        <section className="cp-panel cp-support-contact">
          <h2>Contact Us</h2>
          <p>Need more help? Our team is here for you.</p>
          <div className="cp-contact">
            <span className="cp-contact-icon"><Phone size={17} aria-hidden="true" /></span>
            <div><b>Call Us</b><a href="tel:+914012345678">+91 40 1234 5678</a><small>Monday–Saturday, 9:00 AM–7:00 PM</small></div>
          </div>
          <div className="cp-contact">
            <span className="cp-contact-icon"><Mail size={17} aria-hidden="true" /></span>
            <div><b>Email Us</b><a href={`mailto:${supportEmail}`}>{supportEmail}</a><small>We usually reply within 24 hours.</small></div>
          </div>
          <div className="cp-contact">
            <span className="cp-contact-icon"><MapPin size={17} aria-hidden="true" /></span>
            <div><b>Visit Us</b><a href="https://www.google.com/maps/search/?api=1&query=Hyderabad+Telangana">123 Automotive Street</a><small>Hyderabad, Telangana 500081, India</small></div>
          </div>
        </section>
      </div>
    </div>
  );
}
