import { useState } from "react";
import { LuChevronDown, LuHeadset, LuMail, LuPhone, LuSearch } from "react-icons/lu";
import { Link } from "react-router-dom";
import { PageHeader } from "../components/portal/PortalUi.jsx";
import "../styles/CustomerSupport.css";

const supportEmail = "support@autocare.com";
const questions = [
  {
    question: "How do I book a service?",
    answer: "Select a vehicle and the services you need, choose your preferred date and time, then review and submit your request.",
    link: "/book",
    action: "Book a Service",
  },
  {
    question: "Can I reschedule or cancel my booking?",
    answer: "Open the booking’s Actions menu in My Bookings. The available options depend on the current booking status.",
    link: "/bookings",
    action: "Go to My Bookings",
  },
  {
    question: "How do I check my service progress?",
    answer: "Open My Bookings and select View Progress when it appears. For a completed service or one ready for pickup, select View Result.",
    link: "/bookings",
    action: "Go to My Bookings",
  },
  {
    question: "How do I save or print my invoice?",
    answer: "Once your invoice is finalized, select View invoice from the Invoices tab. Use Print / Save PDF in the statement to print it or save a copy.",
    link: "/invoices",
    action: "Go to Invoices",
  },
  {
    question: "How do I add a vehicle?",
    answer: "Open My Vehicles, select Add Vehicle, and enter your vehicle details. You can also upload a photo.",
    link: "/vehicles",
    action: "Go to My Vehicles",
  },
  {
    question: "Where can I update my account details?",
    answer: "Open Profile to review your personal information and update your account details.",
    link: "/profile",
    action: "Go to Profile",
  },
];

export default function Support() {
  const [search, setSearch] = useState("");
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = questions.filter(({ question, answer, action }) => {
    const content = `${question} ${answer} ${action}`.toLowerCase();
    return terms.every((term) => content.includes(term));
  });

  return (
    <div className="customer-portal customer-support">
      <PageHeader title="Support & Help" subtitle="Find answers to common questions or contact our support team." />

      <div className="support-search" role="search">
        <label htmlFor="support-search">Search help topics</label>
        <div>
          <LuSearch aria-hidden="true" />
          <input
            id="support-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Try booking, invoice, or vehicle"
          />
        </div>
      </div>

      <div className="support-content">
        <section className="support-panel" aria-labelledby="support-faq-title">
          <h2 id="support-faq-title">Frequently Asked Questions</h2>
          {terms.length > 0 && (
            <p className="support-results" role="status">
              {matches.length === 0 ? "No matching questions. Try a different search." :
                `${matches.length} ${matches.length === 1 ? "question" : "questions"} found`}
            </p>
          )}
          <div className="support-questions">
            {matches.map(({ question, answer, link, action }) => (
              <details key={question} name="support-questions">
                <summary>{question}<LuChevronDown aria-hidden="true" /></summary>
                <div>
                  <p>{answer}</p>
                  <Link to={link}>{action}</Link>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="support-panel support-contact" aria-labelledby="support-contact-title">
          <h2 id="support-contact-title"><LuHeadset aria-hidden="true" /> Contact Support</h2>
          <p>Need more help? Call or email our team.</p>
          <dl>
            <div>
              <dt><LuPhone aria-hidden="true" /> Customer care</dt>
              <dd><a href="tel:+914012345678">+91 40 1234 5678</a></dd>
              <dd>Monday–Saturday, 9:00 AM–7:00 PM</dd>
            </div>
            <div>
              <dt><LuMail aria-hidden="true" /> Email support</dt>
              <dd><a href={`mailto:${supportEmail}`}>{supportEmail}</a></dd>
              <dd>We usually reply within 24 hours.</dd>
            </div>
          </dl>
          <a className="cp-primary support-email" href={`mailto:${supportEmail}`}>
            <LuMail aria-hidden="true" /> Email Support
          </a>
        </section>
      </div>
    </div>
  );
}
