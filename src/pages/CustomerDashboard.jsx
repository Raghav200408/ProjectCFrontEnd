import { useState } from "react";
import { confirmAction, notify } from "../components/AppFeedback.jsx";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, CarFront, ChevronRight, Clock, Lightbulb, Wrench, X } from "lucide-react";
import BookingDetailsModal from "../components/BookingDetailsModal.jsx";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import RescheduleBookingModal from "../components/RescheduleBookingModal.jsx";
import { PortalPageState, Status } from "../components/portal/PortalUi.jsx";
import { date, name } from "../components/portal/portalFormat.js";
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
  const portal = usePortalData({ resources: ["vehicles", "bookings"] });
  const [today] = useState(() => new Date().setHours(0, 0, 0, 0));
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [rescheduling, setRescheduling] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [tip, setTip] = useState(0);

  const upcoming = portal.data.bookings
    .filter((booking) => upcomingStatuses.includes(booking.status) && appointmentDate(booking) >= today)
    .sort((a, b) => appointmentDate(a) - appointmentDate(b))[0];
  const appointment = upcoming && appointmentDate(upcoming);
  const [detailsId, setDetailsId] = useState(null);
  const { vehicles, bookings } = portal.data;
  const recent = bookings
    .filter((item) => item.status === "ready_for_pickup")
    .sort((a, b) => appointmentDate(b) - appointmentDate(a))[0];

  async function cancelAppointment() {
    const reason = await confirmAction("Cancel this booking?", { confirmLabel: "Cancel booking", requireReason: true });
    if (!reason) return;
    setCancelling(true);
    try {
      await cancelBooking(upcoming.id, reason);
      notify("Booking cancelled.", "success");
      portal.refresh();
    } catch (failure) {
      notify(failure.message || "Unable to cancel the booking.", "error");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <PortalPageState {...portal}>
      <div className="customer-dashboard">
        <section className="cd-banner cd-welcome">
          <h1>{user?.firstName ? `Welcome back, ${user.firstName}!` : "Welcome back!"}</h1>
          <p>{appointment ? "Your next service is on " + appointment.toLocaleDateString("en-IN", { day: "numeric", month: "long" }) + "." : "Ready to book your next service?"}</p>
          <Link className="cd-button cd-primary" to="/book">Book a Service <ArrowRight /></Link>
        </section>


        <div className="cd-overview">
          <section className="cd-card">
            <header className="cd-heading">
              <h2>Next appointment</h2>
              {upcoming && <Status value={upcoming.status} />}
            </header>
            {upcoming ? (
              <>
                <div className="cd-appointment">
                  <time className="cd-date" dateTime={upcoming.scheduledAt || upcoming.preferredDate}>
                    <span>{appointment.toLocaleDateString("en-IN", { month: "short" })}</span>
                    <strong>{appointment.getDate()}</strong>
                  </time>
                  <div className="cd-appointment-details">
                    <h3>{name(upcoming.service)}</h3>
                    {upcoming.vehicle && <p>{upcoming.vehicle.make} {upcoming.vehicle.model} · {upcoming.vehicle.registrationNumber}</p>}
                    {(upcoming.scheduledAt || upcoming.preferredTime) && (
                      <p><Clock /> {appointment.toLocaleDateString("en-IN", { weekday: "long" })}, {upcoming.scheduledAt
                        ? appointment.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
                        : upcoming.preferredTime.replaceAll("_", " ")}</p>
                    )}
                  </div>
                </div>
                <div className="cd-booking-actions">
                  <button className="cd-button" type="button" onClick={() => setDetailsId(upcoming.id)}>View booking <ArrowRight /></button>
                  {upcoming.status !== "rescheduled" && (
                    <button type="button" className="cd-outline" disabled={cancelling} onClick={() => setRescheduling(upcoming)}>
                      Reschedule <CalendarDays aria-hidden="true" />
                    </button>
                  )}
                  {upcoming.status === "assigned" ? (
                    <><button type="button" className="cd-outline" disabled><X /> Cancel</button>
                    <span className="cd-cancel-note">A technician is assigned. Contact the manager through <Link to="/support">Support</Link> to request cancellation.</span></>
                  ) : (
                    <button type="button" className="cd-outline" disabled={cancelling} onClick={cancelAppointment}>
                      <X /> {cancelling ? "Cancelling…" : "Cancel"}
                    </button>
                  )}
                </div>
              </>
            ) : <p className="cd-empty">You have no upcoming appointments.</p>}
          </section>

          <section className="cd-card">
            <header className="cd-heading">
              <h2>My Vehicles</h2>
              <Link to="/vehicles">View all <ArrowRight /></Link>
            </header>
            {vehicles.slice(0, 2).map((vehicle) => (
              <Link key={vehicle.id} className="cd-vehicle" to="/vehicles">
                {vehicle.imageBase64
                  ? <img src={vehicle.imageBase64} alt="" />
                  : <CarFront className="cd-icon" />}
                <div>
                  <h3>{vehicle.make} {vehicle.model}</h3>
                  <p>{vehicle.registrationNumber || "Registration pending"}</p>
                </div>
                <ChevronRight />
              </Link>
            ))}
            {!vehicles.length && <button className="cd-button" type="button" onClick={() => setAddingVehicle(true)}>Add your first vehicle <ArrowRight /></button>}
          </section>

          <section className="cd-card">
            <header className="cd-heading">
              <h2>Recent service</h2>
              <Link className="cd-button" to="/history">Service history <ArrowRight /></Link>
            </header>
            {recent ? (
              <div className="cd-recent">
                <Wrench className="cd-icon" />
                <div>
                  <h3>{name(recent.service)}</h3>
                  <p>{[recent.vehicle?.make, recent.vehicle?.model].filter(Boolean).join(" ")} · {date(recent.scheduledAt || recent.preferredDate)}</p>
                </div>
                <Status value={recent.status} />
              </div>
            ) : <p className="cd-empty">Your first completed service will appear here.</p>}
          </section>

          <section className="cd-card cd-tips">
            <header className="cd-heading"><h2><Lightbulb /> Service Tips</h2></header>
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

      </div>
      {detailsId != null && <BookingDetailsModal bookingId={detailsId} customerStatus onClose={() => setDetailsId(null)} />}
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
              notify("Booking rescheduled.", "success");
              portal.refresh();
            }}
          />
        )}
    </PortalPageState>
  );
}
