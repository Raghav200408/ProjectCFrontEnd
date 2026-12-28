import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";
import {
  FaCalendarAlt,
  FaCar,
  FaCheck,
  FaEllipsisV,
  FaExclamation,
  FaPlayCircle,
  FaPlus,
} from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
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
  const [bookingSearch, setBookingSearch] = useState("");
  const [page, setPage] = useState(1);
  const lastLoadedAt = useRef(0);
  const loadingRef = useRef(false);
  const [searchParams] = useSearchParams();
  const generalSearch = (searchParams.get("jobSearch") ?? "").trim().toLowerCase();
  const userId = user?.id ?? user?.userId;
  const name = user?.firstName || (managerMode ? "Manager" : "Technician");
  const activeJob = jobs.find((job) => job.assignmentStatus === "in_progress");

  const loadAssignments = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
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
      lastLoadedAt.current = Date.now();
    } catch (failure) {
      if (managerMode && failure.status === 404) setJobs([]);
      else {
        setError(failure.message || "Could not load your assigned jobs.");
        setJobs([]);
      }
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [userId, managerMode]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoadedAt.current >= 30_000) loadAssignments();
    };
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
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
        label: "Ready to start",
        value: jobs.filter((job) =>
          ["assigned", "accepted"].includes(job.assignmentStatus),
        ).length,
        icon: <FaCheck />,
        tone: "green",
      },
      {
        label: "Paused",
        value: jobs.filter((job) => job.assignmentStatus === "paused").length,
        icon: <FaExclamation />,
        tone: "rose",
      },
    ],
    [jobs],
  );

  const visibleJobs = useMemo(
    () =>
      jobs
        .filter((job) => !generalSearch || [job.bookingReference, job.bookingId, job.vehicle, job.registrationNumber, job.service, job.customerNotes, job.managerNotes].some((value) => String(value ?? "").toLowerCase().includes(generalSearch)))
        .filter((job) => !bookingSearch.trim() || [job.bookingReference, job.bookingId].some((value) => String(value ?? "").toLowerCase().includes(bookingSearch.trim().toLowerCase())))
        .filter((job) => {
          if (statusFilter === "in-progress")
            return ["in_progress", "paused"].includes(job.assignmentStatus);
          if (statusFilter === "pending")
            return ["assigned", "accepted"].includes(job.assignmentStatus);
          return true;
        })
        .sort((left, right) =>
          String(left.preferredDate ?? "9999-12-31").localeCompare(
            String(right.preferredDate ?? "9999-12-31"),
          ),
        ),
    [jobs, statusFilter, generalSearch, bookingSearch],
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(visibleJobs.length / LIST_PAGE_SIZE)));

  const handleJobAction = async (job) => {
    if (job.assignmentStatus === "in_progress") {
      setStartingId(job.assignmentId);
      setActionError("");
      try {
        await Promise.all(jobs.filter((other) => other.assignmentStatus === "in_progress"
          && other.assignmentId !== job.assignmentId)
          .map((other) => updateTechnicianBookingStatus(other, "paused", "Switched to another active job")));
        navigate(`${managerMode ? "/manager-jobs" : "/jobs"}/${job.bookingId}`);
      } catch (failure) {
        setActionError(failure.message || "Could not pause the other active jobs.");
        loadAssignments();
      } finally {
        setStartingId(null);
      }
      return;
    }
    if (activeJob && activeJob.assignmentId !== job.assignmentId) {
      setActionError("Pause or complete your current job before opening another job.");
      return;
    }
    if (["assigned", "accepted", "paused"].includes(job.assignmentStatus)) {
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
      className="technician-dashboard technician-dashboard-compact"
      aria-labelledby={managerMode ? "assigned-jobs-heading" : "technician-dashboard-heading"}
    >
      {!managerMode && <header className="technician-hero">
        <div>
          <p className="technician-kicker">{managerMode ? "Manager workspace" : "Technician workspace"}</p>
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
          <header className="technician-assigned-header">
            <div>
              <h2 id="assigned-jobs-heading">My Assigned Jobs</h2>
              {!loading && !error && <p>{jobs.length} assigned {jobs.length === 1 ? "job" : "jobs"}</p>}
            </div>
            {!managerMode && <button type="button" className="technician-new-job" onClick={() => setStatusFilter("pending")}>
              <FaPlus aria-hidden="true" /> Ready to start
            </button>}
          </header>
          <nav className="technician-assigned-filters" aria-label="Job status">
            {[["all", "All jobs"], ["pending", "Ready to start"], ["in-progress", "In progress"]].map(([value, label]) => (
              <button type="button" key={value} aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}>{label}</button>
            ))}
          </nav>

        <div className="technician-booking-search"><label htmlFor="technician-booking-ref">Search booking ID</label><input id="technician-booking-ref" type="search" placeholder="Enter booking reference or ID" value={bookingSearch} onChange={(event) => setBookingSearch(event.target.value)} /></div>

        {actionError && <p role="alert">{actionError}</p>}
        {loading ? (
          <Skeleton label="Loading your jobs" />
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
              ? "No jobs match the selected status or search."
              : managerMode ? "No jobs are assigned to you. Choose yourself in Assign Technician on a booking." : "You have no incomplete assigned jobs."}
          </div>
        ) : (
          <div>
          <ul className="technician-assigned-list">
            {visibleJobs.slice((currentPage - 1) * LIST_PAGE_SIZE, currentPage * LIST_PAGE_SIZE).map((job) => {
              const canStart = ["assigned", "accepted"].includes(job.assignmentStatus);
              const tone = statusTone(job.assignmentStatus);
              return (
                <li className="technician-assigned-row" key={job.assignmentId}>
                  <span className="technician-assigned-car"><FaCar aria-hidden="true" /></span>
                  <div className="technician-assigned-vehicle">
                    <h3>{job.vehicle}</h3>
                    <small className="technician-booking-reference">Booking: {job.bookingReference || `#${job.bookingId}`}</small>
                    <p>{[job.registrationNumber, job.service].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="technician-assigned-date">
                    <strong>{formatDate(job.preferredDate)}</strong>
                    <p>{statusLabel(job.time)}</p>
                  </div>
                  <span className={"technician-assigned-status " + tone}>
                    {canStart ? "Ready to start" : job.assignmentStatus === "in_progress" ? "In progress" : statusLabel(job.assignmentStatus)}
                  </span>
                  <button type="button" className="technician-assigned-action"
                    disabled={startingId === job.assignmentId || Boolean(activeJob && activeJob.assignmentId !== job.assignmentId && job.assignmentStatus !== "in_progress")} onClick={() => handleJobAction(job)}>
                    {startingId === job.assignmentId ? "Starting…" : canStart ? "Start job" : "Open job"}
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <ListPagination page={currentPage} total={visibleJobs.length} onPageChange={setPage} />
          </div>
        )}
      </section>
    </section>
  );
}
