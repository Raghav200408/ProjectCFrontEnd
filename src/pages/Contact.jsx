import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, MessageCircle, Phone, Star } from "lucide-react";
import { contactDetails, directions, mapEmbed, whatsapp } from "../services/workshop.js";
import { WhyChooseUs, HomeQuestions, CustomerStories } from "../components/HomeSections.jsx";
import WorkshopBrand from "../components/WorkshopBrand.jsx";
import { name } from "../components/portal/portalFormat.js";

const year = new Date().getFullYear();

function sendToWhatsApp(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  if (form.elements.namedItem("Publication") && !data.has("Publication")) {
    data.set("Publication", "Private feedback only");
  }
  const lines = Array.from(data, ([field, value]) => field + ": " + value.trim());
  const message = [form.getAttribute("aria-label"), ...lines].join("\n");
  window.open(whatsapp + "?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
}

export default function Contact({ services, choose }) {
  const [rating, setRating] = useState(0);
  const [phone, email, address] = contactDetails;
  return (
    <>
      <div className="vp-wrap"><WhyChooseUs /></div>
      <CustomerStories />
      <section className="vp-soft" id="feedback">
        <div className="vp-wrap vp-pair">
          <div>
            <span className="vp-label">Customer feedback</span>
            <h2>How was your visit?</h2>
            <p>Tell us what went well and what we could improve.</p>
          </div>
          <form className="vp-box" aria-label="Workshop feedback" onSubmit={sendToWhatsApp}>
            <fieldset><legend>Rate your service</legend>
              <div className="vp-stars">{[1,2,3,4,5].map(n => (
                <label key={n}>
                  <input required type="radio" name="Rating" value={n + "/5"} checked={rating === n} onChange={() => setRating(n)} aria-label={n + " out of 5"} />
                  <Star fill={rating >= n ? "currentColor" : "none"} />
                </label>
              ))}</div>
              <small>1 = Poor, 5 = Excellent</small>
            </fieldset>
            <label>Your comments<textarea name="Comments" maxLength={800} required rows={3} placeholder="What service did you book? How did it go?" /></label>
            <label className="vp-permission">
              <input type="checkbox" name="Publication" value="I agree to anonymous publication of my rating and comments on the workshop website." />
              Allow the workshop to share my rating and comments anonymously on its website.
            </label>
            <button className="vp-btn"><MessageCircle /> Continue to WhatsApp</button>
            <small>Review your message in WhatsApp and tap Send to share it with the workshop.</small>
          </form>
        </div>
      </section>
      <div className="vp-call"><div className="vp-wrap vp-row">
        <div><h2>Talk to us about your car</h2><p>Get help choosing a service or finding the right parts.</p></div>
        <div className="vp-actions"><a className="vp-btn" href={contactDetails[0].href}>Call now</a><a className="vp-btn vp-ghost" href={whatsapp}>WhatsApp</a></div>
      </div></div>
      <div className="vp-wrap"><HomeQuestions /></div>
      <section id="contact" className="vp-wrap vp-contact-area">
        <div className="vp-contact-panel">
          <div className="vp-info">
            <span className="vp-label">Contact us</span><h2>Let’s get your car sorted</h2>
            <dl>
              <dt>Address</dt><dd><a href={address.href}>{address.value}, {address.note}</a></dd>
              <dt>Phone</dt><dd><a href={phone.href}>{phone.value}</a></dd>
              <dt>WhatsApp</dt><dd><a href={whatsapp}>{phone.value}</a></dd>
              <dt>Email</dt><dd><a href={email.href}>{email.value}</a></dd>
              <dt>Hours</dt><dd>{phone.note}</dd>
            </dl>
            <details>
              <summary className="vp-directions">Get directions on Google Maps</summary>
              <iframe className="vp-map" title="Workshop area in Hyderabad" src={mapEmbed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              <a href={directions} target="_blank" rel="noreferrer">Open in Google Maps <ArrowUpRight /></a>
            </details>
            <div className="vp-actions">
              <a className="vp-btn" href={phone.href}><Phone /> Call now</a>
              <a className="vp-btn vp-whatsapp" href={whatsapp}><MessageCircle /> WhatsApp</a>
            </div>
          </div>
          <form className="vp-box" id="contact-form" aria-label="Callback request" onSubmit={sendToWhatsApp}>
            <h3>Request a call back</h3>
            <label>Your name<input name="Name" autoComplete="name" required maxLength={80} pattern=".*\S.*" /></label>
            <label>Mobile number<input name="Mobile" type="tel" autoComplete="tel" pattern="[0-9]{10}" placeholder="10-digit mobile number" required /></label>
            <label>Car make, model and year<input name="Vehicle" maxLength={100} /></label>
            <label>What does your car need?<textarea name="Request" rows={3} required maxLength={800} /></label>
            <button className="vp-btn">Continue to WhatsApp <ArrowUpRight /></button>
            <small>Tap Send in WhatsApp to request a call back.</small>
          </form>
        </div>
      </section>
      <footer className="vp-footer"><div className="vp-wrap">
        <div className="vp-footer-grid">
          <div><WorkshopBrand /><strong>Trust in Every Turn</strong>
            <p>Car servicing, repairs and parts with clear pricing and honest advice.</p>
          </div>
          <nav aria-label="Workshop services"><h3>Services</h3>
            {services.map(item => <a href="#booking" key={item.key} onClick={() => choose(item.key)}>{name(item)}</a>)}
            {!services.length && <><a href="#services">Service catalogue</a><a href="#booking">Book a service</a></>}
          </nav>
          <nav aria-label="Company"><h3>Company</h3><a href="#how">How it works</a><a href="#parts">Parts</a><a href="#faq">FAQs</a><a href="#contact">Contact</a></nav>
          <nav aria-label="Support"><h3>Support</h3><Link to="/support">Support</Link><Link to="/bookings">Track my car</Link><a href="#feedback">Feedback</a><a href={whatsapp}>WhatsApp</a></nav>
        </div>
        <div className="vp-row vp-copyright"><small>© {year} Vishwa’s Car Professional. All rights reserved.</small><a href="#workshop-top">Back to top ↑</a></div>
      </div></footer>
    </>
  );
}
