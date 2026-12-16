import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaCalendarAlt,
  FaCar,
  FaCheck,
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
import ServiceLocation from "../components/location/ServiceLocation.jsx";
import "../styles/TechnicianDashboard.css";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";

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

  if (job.preferredDate) {
    const due = new Date(`${job.preferredDate}T23:59:59`);
    const timeMatch = String(job.time ?? "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (timeMatch) {
      let hour = Number(timeMatch[1]) % 12;
      if (timeMatch[3].toUpperCase() === "PM") hour += 12;
      due.setHours(hour, Number(timeMatch[2]), 0, 0);
    } else if (job.time === "morning") {
      due.setHours(12, 0, 0, 0);
    } else if (job.time === "afternoon") {
      due.setHours(17, 0, 0, 0);
    }
    return due.getTime() < now.getTime();
  }

  // Preferred-time bookings have no exact time, so use the end of the selected slot.
  const dueHour =
    job.time === "morning" ? 12 : job.time === "afternoon" ? 17 : null;
  if (dueHour == null) return false;
  const due = new Date(now);
  due.setHours(dueHour, 0, 0, 0);
  return now >= due;
}

function formatDate(value) {
  if (!value) return "Date not set";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function jobProgress(status = "") {
  if (status === "completed") return 100;
  if (status === "in_progress") return 60;
  return 0;
}

function localDateKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function TechnicianDashboard({ managerMode = false }) {
  const user = useSessionUser();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [startingId, setStartingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const userId = user?.id ?? user?.userId;
  const name = user?.firstName || (managerMode ? "Manager" : "Technician");

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getTechnicianDashboardAssignments(userId, true);
      setJobs(Array.isArray(result)
        ? result.filter((job) =>
            !["completed", "ready_for_pickup"].includes(job.assignmentStatus) &&
            !["completed", "ready_for_pickup"].includes(job.bookingStatus),
          )
        : []);
    } catch (failure) {
      if (managerMode && failure.status === 404) setJobs([]);
      else {
        setError(failure.message || "Could not load your assigned jobs.");
        setJobs([]);
      }
    } finally {
      setLoading(false);
    }
  }, [userId, managerMode]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const overview = useMemo(
    () => [
      {
        label: "Assigned Jobs",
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
        label: "Pending",
        value: jobs.filter((job) =>
          ["assigned", "accepted", "paused"].includes(job.assignmentStatus),
        ).length,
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
      jobs
        .filter((job) => {
          if (statusFilter === "in-progress")
            return job.assignmentStatus === "in_progress";
          if (statusFilter === "pending")
            return ["assigned", "accepted", "paused"].includes(job.assignmentStatus);
          if (statusFilter === "scheduled")
            return ["assigned", "accepted"].includes(job.assignmentStatus) &&
              Boolean(job.preferredDate) && job.preferredDate > localDateKey();
          return true;
        })
        .sort((left, right) =>
          String(left.preferredDate ?? "9999-12-31").localeCompare(
            String(right.preferredDate ?? "9999-12-31"),
          ),
        ),
    [jobs, statusFilter],
  );

  const handleJobAction = async (job) => {
    if (["assigned", "accepted"].includes(job.assignmentStatus)) {
      setStartingId(job.assignmentId);
      setActionError("");
      try {
        await updateTechnicianBookingStatus(job, "in_progress");
        navigate(`${managerMode ? "/manager-jobs" : "/jobs"}/${job.bookingId}`);
      } catch (failure) {
        setActionError(failure.message || "Could not start this job.");
      } finally {
        setStartingId(null);
      }
      return;
    }
    navigate(`${managerMode ? "/manager-jobs" : "/jobs"}/${job.bookingId}`);
  };

  return (
    <section
      className={managerMode ? "technician-dashboard" : "technician-dashboard technician-dashboard-compact"}
      aria-labelledby={managerMode ? "assigned-jobs-heading" : "technician-dashboard-heading"}
    >
      {!managerMode && <header className="technician-hero">
        <div>
          <p className="technician-kicker">Technician workspace</p>
          <h1 id="technician-dashboard-heading">Good morning, {name}!</h1>
          <p>Here are all your assigned jobs that are not completed.</p>
        </div>
      </header>}

      {!managerMode && <div className="technician-overview" aria-label="Outstanding job summary">
        {overview.map((item) => (
          <article className="technician-stat-card" key={item.label}>
            <span className={`technician-stat-icon ${item.tone}`}>
              {item.icon}
            </span>
            <div>
              <small>{item.label}</small>
              <strong>{item.value}</strong>
            </div>
          </article>
        ))}
      </div>}

      <section
        className="technician-jobs-card"
        aria-labelledby="assigned-jobs-heading"
      >
        {managerMode ? <header className="technician-jobs-header">
          <h2 id="assigned-jobs-heading"><span />My Assigned Jobs</h2>
          <div>
            <nav className="technician-job-tabs" aria-label="Job status tabs">
              <button type="button" className={statusFilter === "all" ? "is-active" : ""} onClick={() => setStatusFilter("all")}>All Jobs</button>
              <button type="button" className={statusFilter === "in-progress" ? "is-active" : ""} onClick={() => setStatusFilter("in-progress")}>In Progress</button>
              <button type="button" className={statusFilter === "pending" ? "is-active" : ""} onClick={() => setStatusFilter("pending")}>Pending</button>
              <button type="button" className={statusFilter === "scheduled" ? "is-active" : ""} onClick={() => setStatusFilter("scheduled")}>Scheduled</button>
            </nav>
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
        </header> : <>
          <header className="technician-assigned-header">
            <div>
              <h2 id="assigned-jobs-heading">My Assigned Jobs</h2>
              {!loading && !error && <p>{jobs.length} assigned {jobs.length === 1 ? "job" : "jobs"}</p>}
            </div>
            <button type="button" className="technician-new-job" onClick={() => setStatusFilter("pending")}>
              <FaPlus aria-hidden="true" /> Start New Job
            </button>
          </header>
          <nav className="technician-assigned-filters" aria-label="Job status">
            {[["all", "All jobs"], ["in-progress", "In progress"], ["pending", "Pending"], ["scheduled", "Scheduled"]].map(([value, label]) => (
              <button type="button" key={value} aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}>{label}</button>
            ))}
          </nav>
        </>}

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
          <div className={managerMode ? "text-center mb-4" : "technician-assigned-empty"} role="status">
            {jobs.length
              ? "No jobs match this status."
              : managerMode ? "No jobs are assigned to you. Choose yourself in Assign Technician on a booking." : "You have no incomplete assigned jobs."}
          </div>
        ) : !managerMode ? (
          <ul className="technician-assigned-list">
            {visibleJobs.map((job) => {
              const canStart = ["assigned", "accepted"].includes(job.assignmentStatus);
              const tone = statusTone(job.assignmentStatus);
              return (
                <li className="technician-assigned-row" key={job.assignmentId}>
                  <span className="technician-assigned-car"><FaCar aria-hidden="true" /></span>
                  <div className="technician-assigned-vehicle">
                    <h3>{job.vehicle}</h3>
                    <p>{[job.registrationNumber, job.service].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="technician-assigned-date">
                    <strong>{formatDate(job.preferredDate)}</strong>
                    <p>{statusLabel(job.time)}</p>
                  </div>
                  <span className={"technician-assigned-status " + tone}>
                    {canStart ? "Pending" : job.assignmentStatus === "in_progress" ? "In progress" : statusLabel(job.assignmentStatus)}
                  </span>
                  <button type="button" className="technician-assigned-action"
                    disabled={startingId === job.assignmentId} onClick={() => handleJobAction(job)}>
                    {startingId === job.assignmentId ? "Starting…" : canStart ? "Start job" : "Open job"}
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="technician-table-wrap">
            <ReusableAgGrid
              label={managerMode ? "Jobs assigned to this manager" : "Incomplete jobs assigned to this technician"}
              captionClassName="sr-only"
              className="technician-jobs-table"
              headers={["Date & Time", "Vehicle", "Location", "Service", "Job Notes", "Status", "More options", "Actions"]}
              rows={visibleJobs.map((job) => ({
                    id: job.assignmentId,
                    cells: [
                      <div key="cell-0" className="technician-time"><strong>{formatDate(job.preferredDate)}</strong>
                      <small>{statusLabel(job.time)}</small></div>,
                      <div key="cell-1"><div className="technician-vehicle">
                        <span aria-hidden="true"><FaCar /></span>
                        <div>
                          <strong>{job.vehicle}</strong>
                          <small>{job.registrationNumber}</small>
                        </div>
                      </div></div>,
                      <div key="cell-location" className="technician-location-cell">
                        <ServiceLocation location={job.location} directions empty="No location given" />
                      </div>,
                      job.service,
                      <div key="cell-3" className="technician-notes-cell"><div className="technician-job-notes">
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
                      </div></div>,
                      <div key="cell-4"><div className="technician-status-wrap"><span
                        className={`technician-status ${statusTone(job.assignmentStatus)}`}
                      >
                        <i />
                        {statusLabel(job.assignmentStatus)}
                      </span><div className="technician-progress"><div><small>{job.assignmentStatus === "in_progress" ? "Work in progress" : job.assignmentStatus === "completed" ? "Job completed" : "Not started"}</small><b>{jobProgress(job.assignmentStatus)}%</b></div><span><i style={{ width: `${jobProgress(job.assignmentStatus)}%` }} /></span></div></div></div>,
                      <div key="cell-5"><button
                        type="button"
                        className="technician-more"
                        aria-label={`More options for ${job.vehicle}`}
                      >
                        <FaEllipsisV />
                      </button></div>,
                      <div key="cell-6"><button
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
                      </button></div>,
                    ],
                  }))}
            />
          </div>
        )}
      </section>
    </section>
  );
}
