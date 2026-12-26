import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaCalendarCheck, FaCar, FaClipboardCheck, FaTools } from "react-icons/fa";
import { CalendarInput } from "../components/portal/PortalUi.jsx";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { getBookingDetails, loadBookingOptions } from "../services/bookingService.js";
import { bookingStatusLabel } from "../utils/bookingStatus.js";
import "../styles/ManagerDashboard.css";

const ACTIVE = new Set(["assigned", "in_progress", "paused", "waiting_for_parts", "all_parts_arrived"]);
const UPCOMING = new Set(["confirmed", ...ACTIVE]);
const STAGES = [
  { label: "Awaiting confirmation", statuses: ["requested"] },
  { label: "Confirmed", statuses: ["confirmed"] },
  { label: "Assigned", statuses: ["assigned"] },
  { label: "Service in progress", statuses: ["in_progress", "paused"] },
  { label: "Awaiting parts", statuses: ["waiting_for_parts", "all_parts_arrived"] },
  { label: "Final review", statuses: ["completed"] },
  { label: "Ready for pickup", statuses: ["ready_for_pickup"] },
];
const SLOTS = ["Morning", "Afternoon", "Evening", "Other"];

function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function timeSlot(value) {
  const text = String(value ?? "").trim().toLowerCase();
  if (["morning", "afternoon", "evening"].includes(text)) return text[0].toUpperCase() + text.slice(1);
  const match = text.match(/^(\d{1,2})(?::\d{2})?\s*(am|pm)?$/);
  if (!match) return "Other";
  const hour = match[2]
    ? (Number(match[1]) % 12) + (match[2] === "pm" ? 12 : 0)
    : Number(match[1]);
  return hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
}

function appointmentOrder(booking) {
  return `${booking.preferredDate ?? "9999-12-31"}-${String(SLOTS.indexOf(timeSlot(booking.preferredTime))).padStart(2, "0")}`;
}

function appointmentDetails(booking, detail) {
  const vehicle = detail?.vehicle;
  const serviceNames = (detail?.services?.length ? detail.services : [detail?.service])
    .filter(Boolean).map((service) => service.name).filter(Boolean);
  const technicians = detail?.assignments
    ?.filter((assignment) => ["assigned", "accepted", "in_progress", "paused"].includes(assignment.status))
    .map((assignment) => [assignment.technician?.firstName, assignment.technician?.lastName].filter(Boolean).join(" "))
    .filter(Boolean) ?? [];
  return {
    ...booking,
    vehicleName: vehicle ? [vehicle.make, vehicle.model].filter(Boolean).join(" ") : "Vehicle unavailable",
    serviceName: serviceNames.join(", ") || "Service unavailable",
    technicianName: technicians.join(", ") || "Unassigned",
  };
}

export default function ManagerDashboard() {
  const [todayKey, setTodayKey] = useState(localDateKey);
  const [activityDate, setActivityDate] = useState(localDateKey);
  const [bookings, setBookings] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const records = await loadBookingOptions("/api/bookings");
        const currentDate = localDateKey();
        const next = records.filter((booking) => UPCOMING.has(booking.status) && booking.preferredDate >= currentDate)
          .sort((a, b) => appointmentOrder(a).localeCompare(appointmentOrder(b)) || a.id - b.id)
          .slice(0, 5);
        const details = await Promise.allSettled(next.map((booking) => getBookingDetails(booking.id)));
        if (!active) return;
        setBookings(records);
        setAppointments(next.map((booking, index) => appointmentDetails(
          booking, details[index].status === "fulfilled" ? details[index].value : null,
        )));
        setTodayKey(currentDate);
        setError("");
      } catch (failure) {
        if (active) setError(failure.message || "Could not load the workshop overview.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [revision]);

  const todayBookings = useMemo(() => bookings.filter((booking) => booking.preferredDate === todayKey
    && !["cancelled", "rejected"].includes(booking.status)), [bookings, todayKey]);
  const overdue = useMemo(() => bookings.filter((booking) => booking.preferredDate < todayKey
    && ACTIVE.has(booking.status)).length, [bookings, todayKey]);
  const attention = [
    { label: "Overdue jobs", count: overdue, description: "Active work with an appointment date in the past.", urgent: true, path: "/bookings?status=overdue" },
    { label: "Bookings to confirm", count: bookings.filter((booking) => booking.status === "requested").length,
      description: "New customer requests awaiting confirmation.", path: "/bookings?status=requested" },
    { label: "Completed jobs to review", count: bookings.filter((booking) => booking.status === "completed").length,
      description: "Review results before marking ready for pickup.", path: "/bookings?status=completed" },
  ];
  const stages = STAGES.map((stage) => ({ ...stage, count: bookings.filter((booking) => stage.statuses.includes(booking.status)).length }));
  const workshopTotal = stages.reduce((sum, stage) => sum + stage.count, 0);
  const largestStage = Math.max(1, ...stages.map((stage) => stage.count));
  const metrics = [
    { label: "Appointments today", value: todayBookings.length, detail: "Scheduled for today", icon: FaCalendarCheck, tone: "red", path: "/bookings?status=today" },
    { label: "Active jobs", value: bookings.filter((booking) => ACTIVE.has(booking.status)).length,
      detail: `${overdue} overdue`, icon: FaTools, tone: "orange", path: "/bookings?status=active" },
    { label: "Awaiting confirmation", value: attention[1].count, detail: "Customer requests", icon: FaClipboardCheck, tone: "blue", path: "/bookings?status=requested" },
    { label: "Ready for pickup", value: bookings.filter((booking) => booking.status === "ready_for_pickup").length,
      detail: "Awaiting customer pickup", icon: FaCar, tone: "green", path: "/bookings?status=ready_for_pickup" },
  ];
  const activity = SLOTS.map((slot) => ({ time: slot, value: bookings.filter((booking) => booking.preferredDate === activityDate
    && !["cancelled", "rejected"].includes(booking.status) && timeSlot(booking.preferredTime) === slot).length }));
  const activityTotal = activity.reduce((sum, point) => sum + point.value, 0);
  const activityAverage = activityTotal / activity.length;
  const peakActivity = activity.reduce((peak, point) => point.value > peak.value ? point : peak, activity[0]);
  const chartStep = Math.max(1, Math.ceil(peakActivity.value / 3));
  const chartMax = chartStep * 3;

  return (
    <section className="manager-dashboard">
      <header className="manager-dashboard-header">
        <div><h1>Workshop overview</h1><p>{new Date(`${todayKey}T12:00:00`).toLocaleDateString("en-IN", { dateStyle: "full" })}</p></div>
        <button className="manager-dashboard-refresh" type="button" onClick={refresh} disabled={loading}>Refresh</button>
      </header>

      {error && <div className="manager-dashboard-error" role="alert">{error} <button type="button" onClick={refresh}>Try again</button></div>}
      {loading ? <Skeleton variant="cards" rows={4} label="Loading workshop overview" /> : <>
        <div className="manager-dashboard-metrics">
          {metrics.map(({ icon: Icon, ...metric }) => (
            <Link className="manager-metric-card" to={metric.path} key={metric.label}>
              <span className={`manager-metric-icon manager-metric-icon--${metric.tone}`}><Icon aria-hidden="true" /></span>
              <div className="manager-metric-content"><span>{metric.label}</span><strong>{metric.value}</strong>
                <small className={`manager-metric-change manager-metric-change--${metric.tone}`}>{metric.detail}</small></div>
              <FaArrowRight className="manager-metric-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>

        <div className="manager-dashboard-insights">
          <section className="manager-dashboard-panel">
            <div className="manager-panel-heading"><h2>Needs attention</h2>
              <Link className="manager-text-link" to="/bookings">Open bookings <FaArrowRight aria-hidden="true" /></Link></div>
            <ul className="manager-attention-list">{attention.map((item) => (
              <li key={item.label} data-urgent={item.urgent}><Link className="manager-attention-link" to={item.path}><span className="manager-attention-count">{item.count}</span>
                <div><strong>{item.label}</strong><p>{item.description}</p></div></Link></li>
            ))}</ul>
          </section>
          <section className="manager-dashboard-panel">
            <div className="manager-panel-heading"><h2>Live booking status</h2><p>{workshopTotal} open bookings</p></div>
            <ul className="manager-job-status-list">{stages.map((stage) => (
              <li key={stage.label}><Link className="manager-job-status-row" to={`/bookings?status=${stage.statuses[0]}`} data-largest={stage.count > 0 && stage.count === largestStage}>
                <span>{stage.label}</span><div className="manager-job-status-track" aria-hidden="true">
                  <i style={{ width: `${stage.count / largestStage * 100}%` }} /></div><strong>{stage.count}</strong>
              </Link></li>
            ))}</ul>
          </section>
        </div>

        <section className="manager-dashboard-panel manager-activity-panel">
          <div className="manager-panel-heading"><div><h2>Workshop activity</h2><p>Appointments by preferred time of day</p></div>
            <div className="manager-activity-date"><CalendarInput type="date" value={activityDate} max={todayKey}
              onChange={(event) => setActivityDate(event.target.value)} aria-label="Workshop activity date" /></div></div>
          <dl className="manager-activity-summary"><div><dt>Total appointments</dt><dd>{activityTotal}</dd></div>
            <div><dt>Busiest period</dt><dd>{activityTotal ? peakActivity.time : "None"}</dd></div></dl>
          <div className="manager-activity-chart" role="img"
            aria-label={`${activityDate}: ${activity.map((point) => `${point.time} ${point.value}`).join(", ")} appointments`}>
            <div className="manager-chart-grid" aria-hidden="true">{[3, 2, 1, 0].map((tick) => (
              <span key={tick} style={{ bottom: `${tick / 3 * 100}%` }}>{tick * chartStep}</span>
            ))}</div>
            <div className="manager-chart-bars" aria-hidden="true">
              {activityTotal > 0 && <div className="manager-chart-average" style={{ bottom: `${activityAverage / chartMax * 100}%` }}>
                <span>Average {activityAverage.toFixed(1)}</span></div>}
              {activity.map((point) => (
                <div className="manager-chart-column" key={point.time} data-peak={activityTotal > 0 && point === peakActivity}>
                  <div className="manager-chart-bar" style={{ height: `${point.value / chartMax * 100}%` }}
                    title={`${point.time}: ${point.value} appointments`}>{point.value > 0 && <b>{point.value}</b>}</div>
                  <span>{point.time}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="manager-dashboard-panel manager-schedule-panel">
          <div className="manager-panel-heading"><h2>Next appointments</h2>
            <Link className="manager-text-link" to="/bookings?status=upcoming">View bookings <FaArrowRight aria-hidden="true" /></Link></div>
          <ReusableAgGrid label="Next appointments" className="manager-schedule-table"
            headers={["Date and time", "Vehicle", "Service", "Technician", "Status"]}
            emptyMessage="No upcoming appointments."
            rows={appointments.map((appointment) => ({
              id: appointment.id,
              cells: [
                <Link key="time" to={`/bookings?query=${encodeURIComponent(appointment.bookingReference || appointment.id)}`}>
                  {appointment.preferredDate} · {appointment.preferredTime || "Time not set"}</Link>,
                <strong key="vehicle">{appointment.vehicleName}</strong>,
                appointment.serviceName,
                appointment.technicianName,
                <span key="status" className="manager-schedule-status" data-unassigned={appointment.technicianName === "Unassigned"}>
                  {bookingStatusLabel(appointment.status)}</span>,
              ],
            }))} />
        </section>
      </>}
    </section>
  );
}
