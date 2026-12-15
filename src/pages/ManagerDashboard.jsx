import { useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaCalendarCheck, FaCar, FaClipboardCheck, FaPlus, FaTools } from "react-icons/fa";
import { CalendarInput } from "../components/portal/PortalUi.jsx";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import "../styles/ManagerDashboard.css";

const ACTIVITY = [
  { time: "8 am", value: 2 },
  { time: "10 am", value: 4 },
  { time: "12 pm", value: 6 },
  { time: "2 pm", value: 5 },
  { time: "4 pm", value: 4 },
  { time: "6 pm", value: 2 },
  { time: "8 pm", value: 1 },
];

const JOB_STATUSES = [
  { label: "Assigned", count: 4 },
  { label: "Checked in", count: 3 },
  { label: "Inspection", count: 3 },
  { label: "Repair in progress", count: 6 },
  { label: "Quality check", count: 2 },
  { label: "Ready for pickup", count: 4 },
];

const ATTENTION = [
  { label: "Overdue jobs", count: 3, description: "Review work that missed its promised completion.", urgent: true },
  { label: "Approvals to follow up", count: 2, description: "Confirm estimates awaiting a customer response." },
  { label: "Upcoming check-ins", count: 4, description: "Appointments due in the next hour." },
];

const SCHEDULE = [
  { time: "10:30 am", vehicle: "Toyota Innova", service: "Brake system inspection", technician: "Neha Shah", status: "Scheduled" },
  { time: "11:00 am", vehicle: "Hyundai Creta", service: "Suspension inspection", technician: "Ravi Kumar", status: "Scheduled" },
  { time: "11:30 am", vehicle: "Tata Nexon", service: "Oil and filter replacement", technician: "Unassigned", status: "Needs assignment" },
];

const activityTotal = ACTIVITY.reduce((sum, point) => sum + point.value, 0);
const activityAverage = activityTotal / ACTIVITY.length;
const peakActivity = ACTIVITY.reduce((peak, point) => point.value > peak.value ? point : peak);
const chartStep = Math.max(1, Math.ceil(peakActivity.value / 3));
const chartMax = chartStep * 3;
const workshopTotal = JOB_STATUSES.reduce((sum, status) => sum + status.count, 0);
const largestStage = Math.max(...JOB_STATUSES.map((status) => status.count));
const METRICS = [
  { label: "Bookings today", value: 24, detail: "+12% vs yesterday", icon: FaCalendarCheck, tone: "red", path: "/bookings" },
  { label: "Active jobs", value: 18, detail: `${ATTENTION[0].count} overdue`, icon: FaTools, tone: "orange", path: "/manager-jobs" },
  { label: "Awaiting approval", value: 6, detail: "2 estimates", icon: FaClipboardCheck, tone: "blue", path: "/bookings" },
  { label: "Ready for pickup", value: 4, detail: "2 today", icon: FaCar, tone: "green", path: "/bookings" },
];

function ManagerDashboard() {
  const [today] = useState(() => new Date());
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const [activityDate, setActivityDate] = useState(todayKey);

  return (
    <section className="manager-dashboard">
      <header className="manager-dashboard-header">
        <div>
          <h1>Workshop overview</h1>
          <p>{today.toLocaleDateString("en-IN", { dateStyle: "full" })}</p>
        </div>
        <Link className="manager-add-booking" to="/book"><FaPlus aria-hidden="true" /> New booking</Link>
      </header>

      <div className="manager-dashboard-metrics">
        {METRICS.map(({ icon: Icon, ...metric }) => (
          <Link className="manager-metric-card" to={metric.path} key={metric.label}>
            <span className={`manager-metric-icon manager-metric-icon--${metric.tone}`}><Icon aria-hidden="true" /></span>
            <div className="manager-metric-content">
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
              <small className={`manager-metric-change manager-metric-change--${metric.tone}`}>{metric.detail}</small>
            </div>
            <FaArrowRight className="manager-metric-arrow" aria-hidden="true" />
          </Link>
        ))}
      </div>

      <div className="manager-dashboard-insights">
        <section className="manager-dashboard-panel">
          <div className="manager-panel-heading">
            <h2>Needs attention</h2>
            <Link className="manager-text-link" to="/manager-jobs">Open my jobs <FaArrowRight aria-hidden="true" /></Link>
          </div>
          <ul className="manager-attention-list">
            {ATTENTION.map((item) => (
              <li key={item.label} data-urgent={item.urgent}>
                <span className="manager-attention-count">{item.count}</span>
                <div><strong>{item.label}</strong><p>{item.description}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <section className="manager-dashboard-panel">
          <div className="manager-panel-heading">
            <h2>Live job status</h2>
            <p>{workshopTotal} vehicles</p>
          </div>
          <ul className="manager-job-status-list">
            {JOB_STATUSES.map((status) => (
              <li className="manager-job-status-row" key={status.label} data-largest={status.count === largestStage}>
                <span>{status.label}</span>
                <div className="manager-job-status-track" aria-hidden="true">
                  <i style={{ width: `${status.count / largestStage * 100}%` }} />
                </div>
                <strong>{status.count}</strong>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="manager-dashboard-panel manager-activity-panel">
        <div className="manager-panel-heading">
          <div>
            <h2>Workshop activity</h2>
            <p>Bookings by time of day</p>
          </div>
          <div className="manager-activity-date">
            <CalendarInput type="date" value={activityDate} max={todayKey}
              onChange={(event) => setActivityDate(event.target.value)}
              aria-label="Workshop activity date" aria-describedby="manager-overview-data-note" />
          </div>
        </div>
        <dl className="manager-activity-summary">
          <div><dt>Total bookings</dt><dd>{activityTotal}</dd></div>
          <div><dt>Busiest time</dt><dd>{peakActivity.time}</dd></div>
        </dl>
        <div className="manager-activity-chart" role="img"
          aria-label={`Sample workshop activity. ${ACTIVITY.map((point) => `${point.time}: ${point.value} bookings`).join(", ")}. Average: ${activityAverage.toFixed(1)} bookings per time slot.`}>
          <div className="manager-chart-grid" aria-hidden="true">
            {[3, 2, 1, 0].map((tick) => (
              <span key={tick} style={{ bottom: `${tick / 3 * 100}%` }}>{tick * chartStep}</span>
            ))}
          </div>
          <div className="manager-chart-bars" aria-hidden="true">
            <div className="manager-chart-average" style={{ bottom: `${activityAverage / chartMax * 100}%` }}>
              <span>Average {activityAverage.toFixed(1)}</span>
            </div>
            {ACTIVITY.map((point) => (
              <div className="manager-chart-column" key={point.time} data-peak={point === peakActivity}>
                <div className="manager-chart-bar" style={{ height: `${point.value / chartMax * 100}%` }}
                  title={`${point.time}: ${point.value} bookings`}>
                  <b>{point.value}</b>
                </div>
                <span>{point.time}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="manager-dashboard-panel manager-schedule-panel">
        <div className="manager-panel-heading">
          <h2>Next appointments</h2>
          <Link className="manager-text-link" to="/bookings">View schedule <FaArrowRight aria-hidden="true" /></Link>
        </div>
        <ReusableAgGrid
          label="Next appointments"
          className="manager-schedule-table"
          headers={["Time", "Vehicle", "Service", "Technician", "Status"]}
          rows={SCHEDULE.map((appointment) => ({
            id: appointment.time,
            cells: [
              <strong key="time">{appointment.time}</strong>,
              <strong key="vehicle">{appointment.vehicle}</strong>,
              appointment.service,
              appointment.technician,
              <span key="status" className="manager-schedule-status" data-unassigned={appointment.technician === "Unassigned"}>
                {appointment.status}
              </span>,
            ],
          }))}
        />
      </section>

      <p className="manager-dashboard-note" id="manager-overview-data-note">
        Sample dashboard data. Changing the date does not load historical bookings.
      </p>
    </section>
  );
}

export default ManagerDashboard;
