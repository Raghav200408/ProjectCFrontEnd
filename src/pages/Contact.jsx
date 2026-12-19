
import React, { useState } from "react";
import { notify } from "../components/AppFeedback.jsx";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Headphones,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  PackageCheck,
  Phone,
  Send,
  ShieldCheck,
  Truck,
  User,
  Search,
  ShoppingCart,
  
} from "lucide-react";
import "../styles/Contact.css";


const contactDetails = [
  {
    icon: Phone,
    title: "Phone",
    value: "+91 98765 43210",
    note: "Mon – Sat, 9:00 AM – 7:00 PM",
    href: "tel:+919876543210",
  },
  {
    icon: Mail,
    title: "Email",
    value: "support@autoparts.com",
    note: "We reply within 24 hours",
    href: "mailto:support@autoparts.com",
  },
  {
    icon: MapPin,
    title: "Our Location",
    value: "123 Automotive Street",
    note: "Hyderabad, Telangana 500081, India",
    href: "https://www.google.com/maps/search/?api=1&query=Hyderabad+Telangana",
  },
];

const benefits = [
  {
    icon: Headphones,
    title: "Expert Support",
    description: "Real people, real help",
  },
  {
    icon: ShieldCheck,
    title: "Quality Parts",
    description: "Trusted by professionals",
  },
  {
    icon: Truck,
    title: "Fast Response",
    description: "Your time matters",
  },
];

export default function Contact() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });

  const [status, setStatus] = useState("");

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setStatus("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    // Frontend demonstration only. Connect your backend or email service
    // here to deliver messages to your support team.
    setStatus(
      "Your message is ready! Connect your backend to send it to our team."
    );
  };

  return (
    <main className="contact-page">
     

      {/* Hero */}
      <section className="contact-hero">
        <div className="contact-hero-overlay" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="red-line" />
              GET IN TOUCH
            </span>

            <h1>
              Contact <span>Us</span>
            </h1>

            <p>
              Have a question, need assistance, or looking for the right
              parts? We’re here to help! Reach out to our team and we’ll
              get back to you as soon as possible.
            </p>

            <div className="hero-benefits">
              {benefits.map(({ icon: Icon, title, description }) => (
                <div className="benefit" key={title}>
                  <Icon className="benefit-icon" size={29} strokeWidth={1.7} />
                  <div>
                    <strong>{title}</strong>
                    <span>{description}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="hero-stripes" />
      </section>

      {/* Contact information and form */}
      <section className="contact-main" id="contact-form">
        <div className="contact-layout">
          <aside className="contact-info">
            <span className="eyebrow dark-eyebrow">
              <span className="red-line" />
              CONTACT INFORMATION
            </span>

            <h2>
              We’re Here
              <br />
              to Help <span>You</span>
            </h2>

            <p className="info-intro">
              Whether you need product advice, have a technical question,
              or want to place an order, our team is ready to assist you.
            </p>

            <div className="contact-detail-list">
              {contactDetails.map(({ icon: Icon, title, value, note, href }) => (
                <a
                  className="contact-detail"
                  href={href}
                  key={title}
                  target={title === "Our Location" ? "_blank" : undefined}
                  rel={title === "Our Location" ? "noreferrer" : undefined}
                >
                  <span className="detail-icon">
                    <Icon size={20} />
                  </span>
                  <span className="detail-copy">
                    <strong>{title}</strong>
                    <span>{value}</span>
                    <small>{note}</small>
                  </span>
                  <ArrowUpRight className="detail-arrow" size={16} />
                </a>
              ))}
            </div>

            <a
              className="whatsapp-link"
              href="https://wa.me/919876543210"
              target="_blank"
              rel="noreferrer"
            >
              <span className="whatsapp-icon">
                <MessageCircle size={21} />
              </span>
              <span>
                <strong>Chat With Us</strong>
                <small>Get instant support on WhatsApp</small>
              </span>
              <ArrowRight size={17} />
            </a>

            <p className="signature">Your Ride, Our Priority.</p>
          </aside>

          <div className="contact-form-card">
            <span className="eyebrow dark-eyebrow">
              <span className="red-line" />
              SEND US A MESSAGE
            </span>

            <h2>Fill Out the Form</h2>
            <p className="form-intro">
              We’ll get back to you shortly with the best solution.
            </p>

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <label className="form-field">
                  <span>Full Name</span>
                  <div className="input-wrap">
                    <User size={17} />
                    <input
                      type="text"
                      name="name"
                      placeholder="Enter your name"
                      value={form.name}
                      onChange={handleChange}
                      autoComplete="name"
                      required
                    />
                  </div>
                </label>

                <label className="form-field">
                  <span>Email Address</span>
                  <div className="input-wrap">
                    <Mail size={17} />
                    <input
                      type="email"
                      name="email"
                      placeholder="Enter your email"
                      value={form.email}
                      onChange={handleChange}
                      autoComplete="email"
                      required
                    />
                  </div>
                </label>

                <label className="form-field">
                  <span>Phone Number</span>
                  <div className="input-wrap">
                    <Phone size={17} />
                    <input
                      type="tel"
                      name="phone"
                      placeholder="Enter your phone number"
                      value={form.phone}
                      onChange={handleChange}
                      autoComplete="tel"
                      required
                    />
                  </div>
                </label>

                <label className="form-field">
                  <span>Subject<span className="required-mark" aria-hidden="true">*</span></span>
                  <select
                    name="subject"
                    value={form.subject}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select a subject</option>
                    <option value="Product enquiry">Product enquiry</option>
                    <option value="Order support">Order support</option>
                    <option value="Returns and refunds">
                      Returns and refunds
                    </option>
                    <option value="Technical assistance">
                      Technical assistance
                    </option>
                    <option value="Other">Other</option>
                  </select>
                </label>
              </div>

              <label className="form-field message-field">
                <span>Your Message<span className="required-mark" aria-hidden="true">*</span></span>
                <textarea
                  name="message"
                  placeholder="Tell us how we can help you..."
                  value={form.message}
                  onChange={handleChange}
                  rows={5}
                  required
                />
              </label>

              <button type="submit" className="send-button">
                <Send size={17} />
                Send Message
                <ArrowRight size={17} />
              </button>

              {status && (
                <p className="form-status" role="status">
                  <CheckCircle2 size={18} />
                  {status}
                </p>
              )}

              <p className="privacy-note">
                <ShieldCheck size={14} />
                Your information is kept private and secure.
              </p>
            </form>
          </div>
        </div>
      </section>

      {/* Store location */}
      <section className="store-section">
        <div className="store-copy">
          <span className="eyebrow">
            <span className="red-line" />
            VISIT OUR STORE
          </span>

          <h2>
            We’re Located
            <br />
            in <span>Hyderabad</span>
          </h2>

          <p>
            Explore our range of high-quality automotive parts and
            accessories. Our team will be happy to assist you in person.
          </p>

          <a
            className="directions-button"
            href="https://www.google.com/maps/search/?api=1&query=Automotive+parts+store+Hyderabad"
            target="_blank"
            rel="noreferrer"
          >
            <MapPin size={17} />
            Get Directions
            <ArrowRight size={17} />
          </a>
        </div>

        <div className="store-map">
          <iframe
            title="Map of Hyderabad"
            src="https://maps.google.com/maps?q=Hyderabad%2C%20Telangana&t=&z=12&ie=UTF8&iwloc=&output=embed"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <div className="map-location-card">
            <span className="map-pin">
              <MapPin size={22} />
            </span>
            <span>
              <strong>AutoParts Store</strong>
              <small>Hyderabad, Telangana, India</small>
            </span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="contact-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <a href="/" className="contact-logo">
              <span className="logo-mark">
                <i />
                <i />
                <i />
              </span>
              <span>Auto<span className="logo-red">Parts</span></span>
            </a>

            <p>Performance Parts. Better Journeys.</p>

            </div>

          <div className="footer-column">
            <h3>Quick Links</h3>
            <a href="/">Home</a>
            <a href="/shop">Shop</a>
            <a href="/about">About Us</a>
            <a href="/book">Book a Service</a>
            <a href="/contact">Contact</a>
          </div>

          <div className="footer-column">
            <h3>Customer Care</h3>
            <a href="/faq">FAQs</a>
            <a href="/shipping">Shipping</a>
            <a href="/returns">Returns</a>
            <a href="/track-order">Track Order</a>
            <a href="/support">Support</a>
          </div>

          <div className="footer-newsletter">
            <h3>Stay in the Fast Lane</h3>
            <p>Get product updates, new arrivals, and automotive tips.</p>
            <form
              className="newsletter-form"
              onSubmit={(event) => {
                event.preventDefault();
                notify("Connect your newsletter service to subscribe.", "info");
              }}
            >
              <input
                type="email"
                placeholder="Enter your email address"
                aria-label="Newsletter email"
                required
              />
              <button type="submit" aria-label="Subscribe">
                <Send size={17} />
              </button>
            </form>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} AutoParts. All rights reserved.</span>
          <div>
            <a href="/privacy">Privacy Policy</a>
            <span>|</span>
            <a href="/terms">Terms &amp; Conditions</a>
          </div>
        </div>
      </footer>
    </main>
  );
}
