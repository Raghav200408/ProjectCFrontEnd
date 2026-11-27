import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaCalendarAlt,
  FaCheck,
  FaChevronRight,
  FaEllipsisV,
  FaExclamation,
  FaPlayCircle,
  FaPlus,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import {
  getTechnicianDashboardAssignments,
  updateTechnicianBookingStatus,
} from "../services/technicianService.js";
import { useSessionUser } from "../services/session.js";
import "../styles/TechnicianDashboard.css";

function statusLabel(status = "") {
  return (
    status
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Unknown"
  );
}

function statusTone(status = "") {
  if (status === "in_progress") return "progress";
  if (status === "completed") return "scheduled";
  if (["assigned", "accepted", "paused"].includes(status)) return "pending";
  return "scheduled";
}

function isOverdue(job, now = new Date()) {
  if (["completed", "cancelled", "rejected"].includes(job.assignmentStatus))
    return false;
  if (job.scheduledAt)
    return new Date(job.scheduledAt).getTime() < now.getTime();

  // Preferred-time bookings have no exact time, so use the end of the selected slot.
  const dueHour =
    job.time === "morning" ? 12 : job.time === "afternoon" ? 17 : null;
  if (dueHour == null) return false;
  const due = new Date(now);
  due.setHours(dueHour, 0, 0, 0);
  return now >= due;
}

export default function TechnicianDashboard() {
  const user = useSessionUser();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [startingId, setStartingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const userId = user?.id ?? user?.userId;
  const name = user?.firstName || "Technician";

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getTechnicianDashboardAssignments(userId);
      setJobs(Array.isArray(result) ? result : []);
    } catch (failure) {
      setError(failure.message || "Could not load your assigned jobs.");
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const overview = useMemo(
    () => [
      {
        label: "Today's Jobs",
        value: jobs.length,
        icon: <FaCalendarAlt />,
        tone: "red",
      },
      {
        label: "In Progress",
        value: jobs.filter((job) => job.assignmentStatus === "in_progress")
          .length,
        icon: <FaPlayCircle />,
        tone: "orange",
      },
      {
        label: "Completed",
        value: jobs.filter((job) => job.assignmentStatus === "completed")
          .length,
        icon: <FaCheck />,
        tone: "green",
      },
      {
        label: "Overdue",
        value: jobs.filter((job) => isOverdue(job)).length,
        icon: <FaExclamation />,
        tone: "rose",
      },
    ],
    [jobs],
  );

  const visibleJobs = useMemo(
    () =>
      jobs.filter((job) => {
        if (statusFilter === "in-progress")
          return job.assignmentStatus === "in_progress";
        if (statusFilter === "pending")
          return ["assigned", "accepted"].includes(job.assignmentStatus);
        if (statusFilter === "scheduled")
          return !["in_progress", "completed", "assigned", "accepted"].includes(
            job.assignmentStatus,
          );
        return true;
      }),
    [jobs, statusFilter],
  );

  const handleJobAction = async (job) => {
    if (["assigned", "accepted"].includes(job.assignmentStatus)) {
      setStartingId(job.assignmentId);
      setActionError("");
      try {
        await updateTechnicianBookingStatus(job, "in_progress");
        navigate(`/jobs/${job.bookingId}`);
      } catch (failure) {
        setActionError(failure.message || "Could not start this job.");
      } finally {
        setStartingId(null);
      }
      return;
    }
    navigate(`/jobs/${job.bookingId}`);
  };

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
            <select
              aria-label="Filter jobs by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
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

        {actionError && <p role="alert">{actionError}</p>}
        {loading ? (
          <div role="status">Loading your jobs…</div>
        ) : error ? (
          <div role="alert">
            <p>{error}</p>
            <button type="button" onClick={loadAssignments}>
              Try again
            </button>
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="text-center mb-4" role="status">
            {jobs.length
              ? "No jobs match this status."
              : "No jobs are assigned to you for today."}
          </div>
        ) : (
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
                  <th>Job Notes</th>
                  <th>Status</th>
                  <th aria-label="More options" />
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleJobs.map((job) => (
                  <tr key={job.assignmentId}>
                    <td className="technician-time">{statusLabel(job.time)}</td>
                    <td>
                      <div className="technician-vehicle">
                        <span aria-hidden="true"></span>
                        <div>
                          <strong>{job.vehicle}</strong>
                          <small>{job.registrationNumber}</small>
                        </div>
                      </div>
                    </td>
                    <td>{job.service}</td>
                    <td className="technician-notes-cell">
                      <div className="technician-job-notes">
                        <div>
                          <strong>Client notes</strong>
                          <span>
                            {job.customerNotes?.trim() ||
                              "No client notes provided."}
                          </span>
                        </div>
                        <div>
                          <strong>Manager notes</strong>
                          <span>
                            {job.managerNotes?.trim() || "No manager notes."}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`technician-status ${statusTone(job.assignmentStatus)}`}
                      >
                        <i />
                        {statusLabel(job.assignmentStatus)}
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
                      <button
                        type="button"
                        className="technician-action"
                        disabled={startingId === job.assignmentId}
                        onClick={() => handleJobAction(job)}
                      >
                        {startingId === job.assignmentId
                          ? "Starting…"
                          : ["assigned", "accepted"].includes(
                                job.assignmentStatus,
                              )
                            ? "Start"
                            : "Open job"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
