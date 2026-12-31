import { useEffect, useRef, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, CheckCircle2, ClipboardCheck, MessageCircle, Phone, Wrench, Car, Menu, X, Layers, Package, CircleHelp, MapPin, ChevronRight, LogIn, UserPlus } from "lucide-react";
import WorkshopBrand from "../components/WorkshopBrand.jsx";
import Contact from "./Contact.jsx";
import hero from "../assets/landing-hero.jpg";
import photos from "../assets/landing-services.png";
import { bookingServiceOptions } from "../components/portal/BookingServicePicker.jsx";
import ServiceArtwork from "../components/portal/ServiceArtwork.jsx";
import { money, name } from "../components/portal/portalFormat.js";
import { getCatalogs, getServices } from "../services/customerPortalService.js";
import { contactDetails, whatsapp } from "../services/workshop.js";
import { useSessionUser } from "../services/session.js";
import BookingDateField from "../components/BookingDateField.jsx";
import BookingTimeField from "../components/BookingTimeField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError, bookingTimeError } from "../utils/bookingDates.js";
import FeaturedParts from "./FeaturedParts.jsx";
import "../styles/Landing.css";

const phone = contactDetails[0];
const steps = [
  [Wrench, "Choose your service", "Compare individual services and maintenance packages."],
  [CalendarDays, "Pick a time", "Request a date and time that suit you. The workshop will confirm your appointment."],
  [ClipboardCheck, "Track your booking", "Sign in and follow the progress of your service in My Bookings."],
];
const photoNames = ["engine oil and oil filter replacement", "brake system inspection", "tyre and wheel inspection", "battery health check"];
const photoIndex = item => photoNames.indexOf(name(item).trim().toLowerCase());
const displayOrder = item => photoIndex(item) < 0 ? photoNames.length : photoIndex(item);
function price(item) {
  const amount = item.type === "Package" ? item.packagePrice : item.individualPrice;
  return amount == null ? "Contact for price" : money(amount, item.currency || "INR");
}

function BookingForm({ options, selected, choose }) {
  const user = useSessionUser();
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const holidays = useHolidays();
  const navigate = useNavigate();
  const error = bookingDateError(day, { customer: true, holidays });
  function proceed(event) {
    event.preventDefault();
    if (!selected || !day || !time || error || bookingTimeError(day, time)) return;
    const query = new URLSearchParams({ selection: selected.key, date: day, time });
    const destination = "/book?" + query;
    if (user) navigate(destination);
    else navigate(event.nativeEvent.submitter?.value === "register" ? "/register" : "/login", {
      state: { from: destination },
    });
  }
  return (
    <section id="booking" className="vp-wrap vp-pair">
      <div>
        <span className="vp-label">Book online</span>
        <h2>Book a service</h2>
        <p>Choose your service and preferred time. Sign in to add your vehicle, location and contact details.</p>
        <ul className="vp-checks">
          {["Review your selection and listed price", "Confirm your request in your account", "Follow updates in My Bookings"].map(text => <li key={text}><CheckCircle2 />{text}</li>)}
        </ul>
      </div>
      <form className="vp-box" onSubmit={proceed}>
        <label>1. Service
          <select required disabled={!selected} value={selected?.key || ""} onChange={e => choose(e.target.value)}>
            {!selected && <option value="">No services loaded</option>}
            {options.map(item => <option key={item.key} value={item.key}>{name(item)}</option>)}
          </select>
        </label>
        <BookingDateField customer required name="landing" label="2. Preferred date"
          holidays={holidays} value={day} onChange={e => setDay(e.target.value)} />
        <BookingTimeField label="3. Preferred time" date={day} value={time} onChange={e => setTime(e.target.value)} />
        {selected && <div className="vp-total" aria-live="polite">{name(selected)}<strong>{price(selected)}</strong></div>}
        {!selected ? <a className="vp-btn" href="#contact">Contact the workshop</a> : user ? (
          <button disabled={Boolean(error)} className="vp-btn">Continue to booking <ArrowRight /></button>
        ) : (
          <>
            <button value="register" disabled={Boolean(error)} className="vp-btn">Sign up to book <ArrowRight /></button>
            <button value="login" disabled={Boolean(error)} className="vp-btn vp-outline">Already registered? Log in</button>
          </>
        )}
        <small>No booking is submitted on this page.</small>
      </form>
    </section>
  );
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggleRef = useRef(null);
  const menuCloseRef = useRef(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = event => { if (event.key === "Escape") setMenuOpen(false); };
    menuCloseRef.current?.focus();
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      menuToggleRef.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);
  const user = useSessionUser();
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [key, choose] = useState("");
  const [expanded, expand] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getCatalogs(), getServices()]).then(([catalogs, services]) => {
      if (!active) return;
      const options = bookingServiceOptions({ catalogs, services });
      setItems(options.sort((a, b) => displayOrder(a) - displayOrder(b)));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  const selected = items?.find(item => item.key === key) || items?.[0];
  return (
    <>
      <div className="vp-strip"><div className="vp-wrap vp-row">
        <span>Get your car serviced, repaired or fitted with new parts.</span>
        <div className="vp-actions"><a href={phone.href}><Phone />{phone.value}</a><a href={whatsapp}><MessageCircle />WhatsApp us</a></div>
      </div></div>
      <header className="vp-wrap vp-row vp-header">
        <button ref={menuToggleRef} type="button" className="vp-menu-toggle" aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen} aria-controls="landing-menu" onClick={() => setMenuOpen(open => !open)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
        <WorkshopBrand />
        {menuOpen && <button type="button" className="vp-menu-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
        <div id="landing-menu" className={`vp-menu${menuOpen ? " is-open" : ""}`} onClick={event => {
          if (event.target.closest("a")) setMenuOpen(false);
        }}>
        <div className="vp-drawer-heading">
          <WorkshopBrand />
          <button ref={menuCloseRef} type="button" className="vp-menu-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <span className="vp-drawer-label">Explore</span>
        <nav aria-label="Main">
          {[["Services", "services", Layers], ["Parts", "parts", Package], ["How it works", "how", CircleHelp], ["Contact", "contact", MapPin]].map(([label, target, Icon]) => (
            <a key={target} href={`#${target}`}><Icon className="vp-drawer-icon" /><span>{label}</span><ChevronRight className="vp-drawer-chevron" /></a>
          ))}
        </nav>
        <span className="vp-drawer-label vp-drawer-account">Account</span>
        <div className="vp-actions">
          {user ? <Link to="/dashboard">Dashboard</Link> : (
            <>
              <Link to="/login"><LogIn className="vp-drawer-icon" />Log in</Link>
              <Link className="vp-signup" to="/register"><UserPlus className="vp-drawer-icon" />Sign up</Link>
            </>
          )}
          <a className="vp-btn" href="#booking">Book a service <ArrowRight /></a>
        </div>
        <div className="vp-mobile-contact">
          <span className="vp-drawer-label">Contact us</span>
          <a href={phone.href}><Phone /> <span>{phone.value}</span></a>
          <a href={whatsapp}><MessageCircle /> <span>WhatsApp us</span></a>
        </div>
        </div>
      </header>
      <main>
        <section className="vp-hero" id="top">
          <img src={hero} alt="" fetchPriority="high" />
          <div className="vp-wrap"><div className="vp-copy">
            <span className="vp-label">Trust in every turn</span>
            <h1>Expert care for every drive<span>.</span></h1>
            <p>Find the right service, check prices and book a time that works for you.</p>
            <div className="vp-actions"><a className="vp-btn" href="#services">Explore services <ArrowRight /></a><a href="#contact" className="vp-btn vp-ghost">Contact us</a></div>
            <div className="vp-actions vp-features">{["Upfront pricing","Service packages","Vehicle care","Online booking"].map(text => <span key={text}><CheckCircle2 />{text}</span>)}</div>
          </div></div>
        </section>
        <section className="vp-wrap vp-space" id="services">
          <div className="vp-row"><h2>Popular services</h2>
            {items?.length > 4 && <button className="vp-link" aria-expanded={expanded} onClick={() => expand(!expanded)}>{expanded ? "Show fewer" : "View all services"} <ArrowRight /></button>}
          </div>
          {failed ? <p role="alert">Couldn’t load the service catalogue. <button className="vp-link" onClick={() => { setFailed(false); retry(attempt + 1); }}>Try again</button></p>
            : !items ? <Skeleton variant="cards" label="Loading services" /> : !items.length && <p>Contact the workshop for available services.</p>}
          <div className="vp-grid">
            {items?.slice(0, expanded ? items.length : 4).map(item => (
              <article className="vp-card" key={item.key}>
                {photoIndex(item) >= 0 ? <div className={"vp-photo vp-photo-" + photoIndex(item)}><img src={photos} alt="" loading="lazy" /></div>
                  : <div className="vp-art"><Car /><ServiceArtwork item={item} /></div>}
                <div className="vp-card-body">
                  <h3>{name(item)}</h3><strong>{price(item)}</strong>
                  <small>{item.type}{item.estimatedDurationMinutes > 0 && " · " + item.estimatedDurationMinutes + " min"}</small>
                  {item.description && <p>{item.description}</p>}
                  <a className="vp-btn vp-outline" href="#booking" onClick={() => choose(item.key)}>Book service <ArrowRight /></a>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="vp-soft" id="how"><div className="vp-wrap vp-process">
          <h2>How it works</h2>
          {steps.map(([Icon,title,text],i) => <div key={title}><Icon /><span className="vp-label">Step {i+1}</span><h3>{title}</h3><p>{text}</p></div>)}
        </div></section>
        <BookingForm options={items || []} selected={selected} choose={choose} />
        <FeaturedParts />
      </main>
      <Contact services={items?.slice(0, 4) || []} choose={choose} />
    </>
  );
}
