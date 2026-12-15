import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowRight, FaBell, FaCalendarAlt, FaCar, FaClock, FaFileInvoice,
  FaHeadset, FaLightbulb, FaTimes, FaTools,
} from "react-icons/fa";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import RescheduleBookingModal from "../components/RescheduleBookingModal.jsx";
import { PortalPageState, Status } from "../components/portal/PortalUi.jsx";
import { name } from "../components/portal/portalFormat.js";
import { usePortalData } from "../components/portal/usePortalData.js";
import { cancelBooking } from "../services/bookingService.js";
import { useSessionUser } from "../services/session.js";
import "../styles/Bookings.css";
import "../styles/CustomerDashboard.css";

const tips = [
  "Check your tyre pressure at least once a month for better fuel efficiency and safety.",
  "Check your oil level regularly and follow the service interval in your owner’s manual.",
  "Replace worn wiper blades when they leave streaks or reduce visibility.",
  "Check your headlights, brake lights and indicators regularly.",
];

const appointmentDate = (booking) => new Date(
  booking.scheduledAt || `${booking.preferredDate}T00:00:00`,
);
const upcomingStatuses = ["requested", "confirmed", "assigned", "rescheduled"];

export default function CustomerDashboard() {
  const user = useSessionUser();
  const portal = usePortalData();
  const [today] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [rescheduling, setRescheduling] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [tip, setTip] = useState(0);

  const upcoming = portal.data.bookings
    .filter((booking) => upcomingStatuses.includes(booking.status) && appointmentDate(booking) >= today)
    .sort((a, b) => appointmentDate(a) - appointmentDate(b))[0];
  const appointment = upcoming && appointmentDate(upcoming);
  const vehicle = upcoming?.vehicle ?? portal.data.vehicles[0];

  async function cancelAppointment() {
    if (!window.confirm("Cancel this booking?")) return;
    setCancelling(true);
    setMessage("");
    setError("");
    try {
      await cancelBooking(upcoming.id);
      setMessage("Booking cancelled.");
      portal.refresh();
    } catch (failure) {
      setError(failure.message || "Unable to cancel the booking.");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <PortalPageState {...portal}>
      <div className="customer-dashboard">
        <section className="cd-banner cd-welcome">
          <h1>{user?.firstName ? `Welcome back, ${user.firstName}!` : "Welcome back!"}</h1>
          <p>Keep your vehicle in top condition with AutoCare</p>
          <Link className="cd-button cd-primary" to="/book">Book a Service <FaArrowRight /></Link>
        </section>

        {message && <p className="cd-feedback" role="status">{message}</p>}
        {error && <p className="cd-feedback cd-error" role="alert">{error}</p>}

        <div className="cd-overview">
          <section className="cd-card cd-vehicle-card">
            <header className="cd-heading">
              <h2><FaCar /> Your Vehicle</h2>
              {vehicle && <Link className="cd-button cd-neutral" to="/vehicles">View Details <FaArrowRight /></Link>}
            </header>
            {vehicle ? (
              <div className="cd-vehicle">
                <div className="cd-vehicle-art">
                  {vehicle.imageBase64 ? <img src={vehicle.imageBase64} alt="" /> : <FaCar aria-hidden="true" />}
                </div>
                <div>
                  <h3>{vehicle.make} {vehicle.model}</h3>
                  <p>{vehicle.registrationNumber || "Registration pending"}</p>
                  <p className="cd-muted">{[vehicle.manufacturingYear, vehicle.variant].filter(Boolean).join(" · ")}</p>
                </div>
              </div>
            ) : <p className="cd-empty">Add a vehicle to see its details here.</p>}
          </section>

          <section className="cd-card cd-appointments-card">
            <header className="cd-heading cd-dark">
              <h2><FaCalendarAlt /> Upcoming Appointments</h2>
              <Link to="/bookings">View All <FaArrowRight /></Link>
            </header>
            {upcoming ? (
              <>
                <div className="cd-appointment">
                  <time className="cd-date" dateTime={upcoming.scheduledAt || upcoming.preferredDate}>
                    <span>{appointment.toLocaleDateString("en-IN", { month: "short" })}</span>
                    <strong>{appointment.getDate()}</strong>
                    <small>{appointment.toLocaleDateString("en-IN", { weekday: "short" })}</small>
                  </time>
                  <div className="cd-appointment-details">
                    <h3>{name(upcoming.service)}</h3>
                    {(upcoming.scheduledAt || upcoming.preferredTime) && (
                      <p><FaClock /> {upcoming.scheduledAt
                        ? appointment.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
                        : upcoming.preferredTime.replaceAll("_", " ")}</p>
                    )}
                    {upcoming.bookingReference && <p className="cd-muted">{upcoming.bookingReference}</p>}
                  </div>
                  <Status value={upcoming.status} />
                </div>
                <div className="cd-booking-actions">
                  {upcoming.status !== "rescheduled" && (
                    <button type="button" className="cd-button cd-outline" disabled={cancelling} onClick={() => setRescheduling(upcoming)}>
                      <FaCalendarAlt /> Reschedule
                    </button>
                  )}
                  <button type="button" className="cd-button cd-primary" disabled={cancelling} onClick={cancelAppointment}>
                    <FaTimes /> {cancelling ? "Cancelling…" : "Cancel Booking"}
                  </button>
                </div>
              </>
            ) : <p className="cd-empty">You have no upcoming appointments.</p>}
          </section>

          <section className="cd-card cd-reminder">
            <FaBell aria-hidden="true" />
            <div>
              <h2>Service Reminders</h2>
              <p>{upcoming
                ? `Your next appointment is on ${appointment.toLocaleDateString("en-IN", { dateStyle: "long" })}.`
                : "Check your owner’s manual for your vehicle’s next service interval."}</p>
              <Link className="cd-button cd-outline" to={upcoming ? "/bookings" : "/book"}>
                {upcoming ? "View Booking" : "Book Now"} <FaArrowRight />
              </Link>
            </div>
          </section>

          <section className="cd-card cd-quick-card">
            <header className="cd-heading"><h2><FaTools /> Quick Actions</h2></header>
            <div className="cd-quick">
              <Link to="/book"><FaCalendarAlt /> Book a Service</Link>
              <button type="button" onClick={() => setAddingVehicle(true)}><FaCar /> Add Vehicle</button>
              <Link to="/invoices"><FaFileInvoice /> View Invoices</Link>
              <Link to="/support"><FaHeadset /> Get Help</Link>
            </div>
          </section>
        </div>

        <div className="cd-extras">
          <section className="cd-banner cd-promo">
            <h2>Drive Worry-Free<br />with AutoCare</h2>
            <p>Expert service. Genuine parts. Trusted care.</p>
            <Link className="cd-button cd-primary" to="/services">Explore Services <FaArrowRight /></Link>
          </section>
          <section className="cd-card cd-tips">
            <header className="cd-heading"><h2><FaLightbulb /> Service Tips</h2></header>
            <div className="cd-tip-content" aria-live="polite" aria-atomic="true">
              <p key={tip}>{tips[tip]}</p>
            </div>
            <div className="cd-tip-controls">
              {tips.map((item, index) => (
                <button key={item} type="button" aria-label={`Show tip ${index + 1}`} aria-pressed={tip === index} onClick={() => setTip(index)} />
              ))}
            </div>
          </section>
        </div>

        {addingVehicle && (
          <AddVehicleModal
            customer={{ id: user?.id ?? user?.userId, firstName: user?.firstName, lastName: user?.lastName }}
            onClose={() => setAddingVehicle(false)}
            onCreated={() => { setAddingVehicle(false); portal.refresh(); }}
          />
        )}
        {rescheduling && (
          <RescheduleBookingModal
            booking={rescheduling}
            onClose={() => setRescheduling(null)}
            onRescheduled={() => {
              setRescheduling(null);
              setError("");
              setMessage("Booking rescheduled.");
              portal.refresh();
            }}
          />
        )}
      </div>
    </PortalPageState>
  );
}
