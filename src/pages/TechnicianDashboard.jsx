import {
  FaCalendarAlt,
  FaCheck,
  FaChevronRight,
  FaEllipsisV,
  FaExclamation,
  FaPlayCircle,
  FaPlus,
} from "react-icons/fa";
import "../styles/TechnicianDashboard.css";

const jobs = [
  {
    time: "09:00 AM",
    vehicle: "Hyundai Creta",
    registration: "TS08AB1234",
    service: "Suspension inspection",
    status: "In Progress",
    action: "Resume",
    tone: "progress",
  },
  {
    time: "10:30 AM",
    vehicle: "Tata Nexon",
    registration: "TS09CD5678",
    service: "Brake service",
    status: "Checked In",
    action: "Start",
    tone: "checked",
  },
  {
    time: "01:00 PM",
    vehicle: "Kia Seltos",
    registration: "TS07EF9012",
    service: "Steering diagnosis",
    status: "Pending",
    action: "Start",
    tone: "pending",
  },
  {
    time: "03:00 PM",
    vehicle: "Mahindra XUV700",
    registration: "TS10GH3456",
    service: "General service",
    status: "Scheduled",
    action: "Start",
    tone: "scheduled",
  },
];

const overview = [
  { label: "Today's Jobs", value: "5", icon: <FaCalendarAlt />, tone: "red" },
  { label: "In Progress", value: "2", icon: <FaPlayCircle />, tone: "orange" },
  { label: "Completed", value: "2", icon: <FaCheck />, tone: "green" },
  { label: "Overdue", value: "1", icon: <FaExclamation />, tone: "rose" },
];

export default function TechnicianDashboard({ user, onOpenJob }) {
  const name = user?.firstName || "Ravi";

  return (
    <section
      className="technician-dashboard"
      aria-labelledby="technician-dashboard-heading"
    >
      <header className="technician-hero">
        <div>
          <p className="technician-kicker">Technician workspace</p>
          <h1 id="technician-dashboard-heading">Good morning, {name}!</h1>
          <p>Here are your assigned jobs for today.</p>
        </div>
      </header>

      <div className="technician-overview" aria-label="Today's job summary">
        {overview.map((item) => (
          <article className="technician-stat-card" key={item.label}>
            <span className={`technician-stat-icon ${item.tone}`}>
              {item.icon}
            </span>
            <div>
              <small>{item.label}</small>
              <strong>{item.value}</strong>
            </div>
            <FaChevronRight
              className="technician-stat-chevron"
              aria-hidden="true"
            />
          </article>
        ))}
      </div>

      <section
        className="technician-jobs-card"
        aria-labelledby="today-jobs-heading"
      >
        <header className="technician-jobs-header">
          <h2 id="today-jobs-heading">My Jobs Today</h2>
          <div>
            <select aria-label="Filter jobs by status" defaultValue="all">
              <option value="all">All Status</option>
              <option value="in-progress">In Progress</option>
              <option value="pending">Pending</option>
              <option value="scheduled">Scheduled</option>
            </select>
            <button type="button" className="technician-new-job">
              <FaPlus /> Start New Job
            </button>
          </div>
        </header>

        <div className="technician-table-wrap">
          <table className="technician-jobs-table">
            <caption className="sr-only">
              Technician jobs assigned for today
            </caption>
            <thead>
              <tr>
                <th>Time</th>
                <th>Vehicle</th>
                <th>Service</th>
                <th>Status</th>
                <th aria-label="More options" />
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.registration}>
                  <td className="technician-time">{job.time}</td>
                  <td>
                    <div className="technician-vehicle">
                      <span aria-hidden="true"></span>
                      <div>
                        <strong>{job.vehicle}</strong>
                        <small>{job.registration}</small>
                      </div>
                    </div>
                  </td>
                  <td>{job.service}</td>
                  <td>
                    <span className={`technician-status ${job.tone}`}>
                      <i />
                      {job.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="technician-more"
                      aria-label={`More options for ${job.vehicle}`}
                    >
                      <FaEllipsisV />
                    </button>
                  </td>
                  <td>
                    <button type="button" className="technician-action" onClick={onOpenJob}>
                      {job.action}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
