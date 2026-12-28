import { useEffect, useState } from "react";
import { confirmAction, notify } from "../components/AppFeedback.jsx";
import { CalendarDays, Mail, MapPin, MessageCircle, Plus, Search, Wrench, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { saveCustomerProfilePreferences, useCustomerProfilePreferences } from "../services/customerProfileService.js";
import { useSessionUser } from "../services/session.js";
import { listBookings } from "../services/bookingService.js";
import { customerBookingStatusLabel } from "../utils/bookingStatus.js";
import { contactDetails, whatsapp } from "../services/workshop.js";

const [supportPhone, supportEmailContact, supportAddress] = contactDetails;
const supportEmail = supportEmailContact.value;

const bookingStages = ["Booked", "In service", "Quality check", "Ready"];
function bookingStage(status) {
  if (["ready_for_pickup", "completed"].includes(status)) return 3;
  if (["all_parts_arrived"].includes(status)) return 2;
  if (["in_progress", "paused", "waiting_for_parts"].includes(status)) return 1;
  return 0;
}
const faqs = [
  { question: "How do I reschedule a booking?", answer: "Open My Bookings, choose the booking and select a new time. If that option is unavailable, contact us for help.", path: "/bookings", keywords: "appointment change cancel" },
  { question: "How do I track my service?", answer: "Open My Bookings and select your booking to see its current status.", path: "/bookings", keywords: "progress status car" },
  { question: "How do I download my invoice?", answer: "Open Invoices and select a finalized invoice to save a PDF.", path: "/invoices", keywords: "bill receipt" },
  { question: "How do I add a vehicle?", answer: "Open My Vehicles to add a vehicle to your garage.", path: "/vehicles", keywords: "car garage" },
  { question: "I have a payment question. What should I do?", answer: "Check your finalized invoice, then email support with the invoice reference if a charge looks wrong.", path: "/invoices", keywords: "charge refund double payment" },
  { question: "Is pickup and drop available?", answer: "Contact our team to check pickup and drop availability for your booking and location.", path: "/bookings", keywords: "pickup drop collection delivery address" },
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
  const user = useSessionUser();
  const customerId = user?.id ?? user?.userId;
  const [query, setQuery] = useState("");
  const [latestBooking, setLatestBooking] = useState(null);
  const [bookingError, setBookingError] = useState("");
  useEffect(() => {
    if (!customerId) return;
    let cancelled = false;
    listBookings({ customerId, size: 20 }).then((data) => {
      if (!cancelled) setLatestBooking([...data.content].sort((a, b) => String(b.preferredDate ?? "").localeCompare(String(a.preferredDate ?? "")))[0] ?? null);
    }).catch((error) => { if (!cancelled) setBookingError(error.message || "Unable to load booking."); });
    return () => { cancelled = true; };
  }, [customerId]);
  const search = query.trim().toLowerCase();
  const searchTerms = search.split(/\s+/).filter(Boolean);
  const matchingFaqs = faqs.filter(({ question, answer, keywords }) => searchTerms.every((term) => `${question} ${answer} ${keywords}`.toLowerCase().includes(term)));

  return (
    <div className="customer-portal cp-reference-page cp-support-page">
      <section className="cp-support-hero">
        <h1>Hi {user?.firstName || user?.name?.split(" ")[0] || "there"}, how can we help?</h1>
        <p>Find answers or reach our team.</p>
        <form className="cp-support-search-form" onSubmit={(event) => event.preventDefault()}>
          <label className="cp-help-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Search frequently asked questions" placeholder="Search: reschedule, invoice, vehicle..." value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <button type="submit" onClick={() => document.getElementById("support-search-results")?.scrollIntoView({ behavior: "smooth", block: "nearest" })}>Search</button>
        </form>
        {search && <p className="cp-support-search-count" role="status">{matchingFaqs.length} matching {matchingFaqs.length === 1 ? "question" : "questions"}</p>}
        <small>Popular: Booking · Payments · Invoices · My vehicles</small>
      </section>
      {search && <section className="cp-panel cp-support-search-results" id="support-search-results" aria-label="Search results">
        <h2>Search results for “{query.trim()}”</h2>
        {matchingFaqs.length ? matchingFaqs.map(({ question, answer, path }) => <article key={question}><strong>{question}</strong><p>{answer}</p><Link to={path}>Open related page</Link></article>) : <p>No matching help found. Try “booking”, “invoice”, “pickup”, or <a href={supportEmailContact.href}>email support</a>.</p>}
      </section>}
      <div className="cp-support-actions">
        <Link to="/bookings"><Wrench aria-hidden="true" /><strong>Track my service</strong><span>See current progress</span></Link>
        <Link to="/bookings"><CalendarDays className="support-calendar-icon" aria-hidden="true" /><strong>Reschedule or cancel</strong><span>Manage your booking</span></Link>
        <a href={supportPhone.href}><TriangleAlert aria-hidden="true" /><strong>Roadside help</strong><span>Car broke down? Call us</span></a>
        <a href="#support-requests"><MessageCircle aria-hidden="true" /><strong>Contact support</strong><span>Write an email request</span></a>
      </div>
      {latestBooking && <section className="cp-panel cp-support-booking"><div><h2>{latestBooking.vehicle?.make || "Vehicle"} {latestBooking.vehicle?.model || ""} · {latestBooking.services?.map((service) => service.name).filter(Boolean).join(", ") || "Service booking"}</h2><p>{latestBooking.bookingReference} · {customerBookingStatusLabel(latestBooking.status)} · {latestBooking.preferredDate}</p>{!["cancelled", "rejected"].includes(latestBooking.status) && <div className="cp-support-progress">{bookingStages.map((stage, index) => <span className={index <= bookingStage(latestBooking.status) ? "done" : ""} key={stage}>{stage}</span>)}</div>}</div><Link to="/bookings" className="cp-primary">Get help with this booking</Link></section>}
      {bookingError && <p role="alert">Booking unavailable: {bookingError}</p>}
      <div id="support-requests"><SupportRequests /></div>
      <div className="cp-support-grid">
        <section className="cp-panel cp-support-faq" id="support-faq"><h2>Frequently asked questions</h2>
          {matchingFaqs.length === 0 && <p role="status">No matching questions.</p>}
          {matchingFaqs.map(({ question, answer, path }, index) => <details key={question} open={!search && index === 0}><summary>{question}</summary><p>{answer} <Link to={path}>View page</Link></p></details>)}
        </section>
        <section className="cp-panel cp-support-contact">
          <h2>Contact us</h2><p className="cp-support-hours">{supportPhone.note}</p>
          <a className="cp-support-contact-primary" href={supportPhone.href}>Call {supportPhone.value}</a>
          <a className="cp-support-contact-button" href={supportEmailContact.href}>Email {supportEmailContact.value}</a>
          <a className="cp-support-contact-button" href={whatsapp} target="_blank" rel="noreferrer">Chat on WhatsApp</a>
          <p className="cp-support-address"><MapPin size={16} aria-hidden="true" /> {supportAddress.value}<br />{supportAddress.note}<br /><a href={supportAddress.href}>Get directions</a></p>
        </section>
      </div>
    </div>
  );
}
