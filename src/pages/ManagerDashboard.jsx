import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaCalendarCheck,
  FaCar,
  FaClipboardCheck,
  FaMapMarkerAlt,
  FaPlus,
  FaTools,
} from "react-icons/fa";
import "../styles/ManagerDashboard.css";
import { useSessionUser } from "../services/session.js";

const today = new Date();
const TODAY = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

const METRICS = [
  {
    label: "Bookings today",
    value: "24",
    change: "+12% vs yesterday",
    icon: <FaCalendarCheck />,
    tone: "red",
    section: "bookings",
  },
  {
    label: "Active jobs",
    value: "18",
    change: "3 overdue",
    icon: <FaTools />,
    tone: "orange",
    section: "job-board",
  },
  {
    label: "Awaiting approval",
    value: "6",
    change: "2 estimates",
    icon: <FaClipboardCheck />,
    tone: "blue",
    section: "bookings",
  },
  {
    label: "Ready for pickup",
    value: "4",
    change: "2 today",
    icon: <FaCar />,
    tone: "green",
    section: "job-board",
  },
];

const ACTIVITY = [
  { time: "8 AM", value: 28 },
  { time: "10 AM", value: 48 },
  { time: "12 PM", value: 82 },
  { time: "2 PM", value: 68 },
  { time: "4 PM", value: 74 },
  { time: "6 PM", value: 38 },
  { time: "8 PM", value: 22 },
];

const JOB_STATUSES = [
  { label: "Checked in", count: 5, value: 45 },
  { label: "Inspection", count: 4, value: 36 },
  { label: "Repair in progress", count: 7, value: 76 },
  { label: "Quality check", count: 2, value: 24 },
  { label: "Ready for pickup", count: 4, value: 43 },
];

const SCHEDULE = [
  {
    time: "09:00 AM",
    vehicle: "Hyundai Creta",
    registration: "TS09AB1234",
    service: "Suspension inspection",
    technician: "Ravi K.",
    status: "In progress",
    tone: "progress",
  },
  {
    time: "10:20 AM",
    vehicle: "Tata Nexon",
    registration: "TS09CD5678",
    service: "Brake service",
    technician: "Ajay M.",
    status: "Checked in",
    tone: "checked",
  },
  {
    time: "11:00 AM",
    vehicle: "Kia Seltos",
    registration: "TS09EF9012",
    service: "Steering diagnosis",
    technician: "Priya S.",
    status: "Awaiting approval",
    tone: "approval",
  },
  {
    time: "01:30 PM",
    vehicle: "Maruti Baleno",
    registration: "TS09GH3456",
    service: "Periodic maintenance",
    technician: "Ravi K.",
    status: "Scheduled",
    tone: "scheduled",
  },
];

function ManagerDashboard() {
  const user = useSessionUser();
  const navigate = useNavigate();
  const [activityDate, setActivityDate] = useState(TODAY);

  return (
    <section className="manager-dashboard">
      <header className="manager-dashboard-header">
        <div>
          <p className="manager-dashboard-eyebrow">
            <FaMapMarkerAlt /> Hyderabad Central
          </p>
          <h1>Welcome, {user?.firstName || "Manager"}</h1>
          <p>Here&apos;s what&apos;s happening at your workshop today.</p>
        </div>
        <div className="manager-dashboard-date">Today&apos;s overview</div>
      </header>

      <div className="manager-dashboard-metrics">
        {METRICS.map((metric) => (
          <button
            type="button"
            className="manager-metric-card"
            key={metric.label}
            onClick={() => navigate(`/${metric.section}`)}
            aria-label={`${metric.label}: ${metric.value}. Open ${metric.section === "bookings" ? "bookings" : "workshop jobs"}`}
          >
            <span
              className={`manager-metric-icon manager-metric-icon--${metric.tone}`}
            >
              {metric.icon}
            </span>
            <div className="manager-metric-content">
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
              <small
                className={`manager-metric-change manager-metric-change--${metric.tone}`}
              >
                {metric.change}
              </small>
            </div>
          </button>
        ))}
      </div>

      <div className="manager-dashboard-insights">
        <section className="manager-dashboard-panel manager-activity-panel">
          <div className="manager-panel-heading">
            <div>
              <h2>Workshop activity</h2>
              <p>Bookings throughout the day</p>
            </div>
            <label className="manager-activity-date">
              <input
                type="date"
                value={activityDate}
                max={TODAY}
                onChange={(event) => setActivityDate(event.target.value)}
                aria-label="Filter workshop activity by date"
              />
            </label>
          </div>
          <div
            className="manager-activity-chart"
            role="img"
            aria-label={`Workshop activity for ${activityDate}`}
          >
            <div className="manager-chart-grid" aria-hidden="true">
              <span>30</span>
              <span>20</span>
              <span>10</span>
              <span>0</span>
            </div>
            <div className="manager-chart-bars">
              {ACTIVITY.map((point) => (
                <div className="manager-chart-column" key={point.time}>
                  <div
                    className="manager-chart-bar"
                    style={{ height: `${point.value}%` }}
                    title={`${point.time}: ${point.value} bookings`}
                  />
                  <span>{point.time}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="manager-dashboard-panel manager-job-status-panel">
          <div className="manager-panel-heading">
            <div>
              <h2>Live job status</h2>
              <p>Current workshop floor</p>
            </div>
            <button
              type="button"
              className="manager-text-link"
              onClick={() => navigate("/job-board")}
            >
              Job board <FaArrowRight />
            </button>
          </div>
          <div className="manager-job-status-list">
            {JOB_STATUSES.map((status) => (
              <div className="manager-job-status-row" key={status.label}>
                <span>{status.label}</span>
                <div className="manager-job-status-track" aria-hidden="true">
                  <i style={{ width: `${status.value}%` }} />
                </div>
                <strong>{status.count}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="manager-dashboard-panel manager-schedule-panel">
        <div className="manager-panel-heading">
          <div>
            <h2>Today&apos;s schedule</h2>
            <p>Upcoming workshop appointments</p>
          </div>
          <button
            type="button"
            className="manager-add-booking"
            onClick={() => navigate("/bookings")}
          >
            <FaPlus /> View bookings
          </button>
        </div>
        <div className="manager-schedule-table-wrap">
          <table className="manager-schedule-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Vehicle</th>
                <th>Registration</th>
                <th>Service</th>
                <th>Technician</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {SCHEDULE.map((appointment) => (
                <tr key={`${appointment.time}-${appointment.registration}`}>
                  <td>{appointment.time}</td>
                  <td className="manager-schedule-vehicle">
                    {appointment.vehicle}
                  </td>
                  <td>{appointment.registration}</td>
                  <td>{appointment.service}</td>
                  <td>{appointment.technician}</td>
                  <td>
                    <span
                      className={`manager-schedule-status manager-schedule-status--${appointment.tone}`}
                    >
                      {appointment.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="manager-dashboard-note">
        Dashboard figures and schedule are sample data for preview purposes.
      </p>
    </section>
  );
}

export default ManagerDashboard;
