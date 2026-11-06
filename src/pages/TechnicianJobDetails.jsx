import { useCallback, useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaCalendarAlt,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaPause,
  FaTools,
  FaUser,
} from "react-icons/fa";
import { getBookingJobDetails } from "../services/bookingService.js";
import { updateTechnicianAssignmentStatus } from "../services/technicianService.js";
import TechnicianChecklistPanel from "./TechnicianChecklistPanel.jsx";
import "../styles/TechnicianJobDetails.css";

function formatStatus(status = "") {
  return (
    status
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Unknown"
  );
}

function formatScheduled(details) {
  if (!details) return "—";
  if (details.scheduledAt) {
    return new Date(details.scheduledAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
  const date = details.scheduledDate
    ? new Date(`${details.scheduledDate}T00:00:00`).toLocaleDateString(
        "en-IN",
        { dateStyle: "medium" },
      )
    : "";
  return (
    [date, formatStatus(details.scheduledTime)].filter(Boolean).join(", ") ||
    "—"
  );
}

function formatPrice(price, currency) {
  if (price == null) return "—";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
    }).format(price);
  } catch {
    return `${currency || "INR"} ${price}`;
  }
}

export default function TechnicianJobDetails({
  bookingId,
  assignment,
  onAssignmentUpdated,
  onBack,
}) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [assignmentStatus, setAssignmentStatus] = useState(
    assignment?.assignmentStatus || "assigned",
  );
  const [completing, setCompleting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [checklistOpened, setChecklistOpened] = useState(false);

  const loadDetails = useCallback(async () => {
    if (bookingId == null) {
      setError("Select a job from your jobs list first.");
      setDetails(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setDetails(await getBookingJobDetails(bookingId, assignment?.assignmentId));
    } catch (failure) {
      setError(failure.message || "Unable to load job details.");
      setDetails(null);
    } finally {
      setLoading(false);
    }
  }, [assignment?.assignmentId, bookingId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails, attempt]);

  useEffect(() => {
    setAssignmentStatus(assignment?.assignmentStatus || "assigned");
  }, [assignment?.assignmentId, assignment?.assignmentStatus]);

  const completeJob = async () => {
    if (!assignment || assignmentStatus !== "in_progress") return;
    setCompleting(true);
    setActionError("");
    try {
      const updated = await updateTechnicianAssignmentStatus(
        assignment,
        "completed",
      );
      setAssignmentStatus(updated.status);
      onAssignmentUpdated?.({
        ...assignment,
        assignmentStatus: updated.status,
      });
    } catch (failure) {
      setActionError(failure.message || "Could not complete this job.");
    } finally {
      setCompleting(false);
    }
  };

  const progress =
    assignmentStatus === "completed"
      ? 100
      : assignmentStatus === "in_progress"
        ? 60
        : 0;

  return (
    <section
      className="technician-job-details"
      aria-labelledby="job-details-heading"
    >
      <button type="button" className="tjd-back" onClick={onBack}>
        <FaArrowLeft /> Back to Jobs
      </button>

      {loading ? (
        <p role="status">Loading job details…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          {bookingId != null && (
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Try again
            </button>
          )}
        </div>
      ) : (
        details && (
          <>
            <header className="tjd-header">
              <div>
                <div className="tjd-title-row">
                  <h1 id="job-details-heading">
                    Job #{details.bookingReference || details.bookingId}
                  </h1>
                  <span className="tjd-job-status">
                    <i /> {formatStatus(assignmentStatus)}
                  </span>
                </div>
                <p>
                  {details.jobServiceType || "Service"} <b>•</b>{" "}
                  {details.vehicleMakeModel || "Vehicle"} <b>•</b>{" "}
                  {details.registrationNumber || "No registration"}
                </p>
              </div>
              <div className="tjd-header-actions">
                <button
                  type="button"
                  className="tjd-pause"
                  disabled
                  title="Pause is not supported by the assignment API."
                >
                  <FaPause /> Pause Job
                </button>
                <button
                  type="button"
                  className="tjd-complete"
                  onClick={completeJob}
                  disabled={
                    completing ||
                    assignmentStatus !== "in_progress" ||
                    !assignment
                  }
                >
                  <FaCheckCircle />{" "}
                  {completing
                    ? "Completing…"
                    : assignmentStatus === "completed"
                      ? "Job Completed"
                      : "Complete Job"}
                </button>
              </div>
            </header>

            {actionError && <p role="alert">{actionError}</p>}

            <nav className="tjd-tabs" aria-label="Job detail sections">
              <button
                type="button"
                className={activeTab === "overview" ? "active" : ""}
                onClick={() => setActiveTab("overview")}
              >
                Overview
              </button>
              <button
                type="button"
                className={activeTab === "inspection" ? "active" : ""}
                onClick={() => {
                  setChecklistOpened(true);
                  setActiveTab("inspection");
                }}
              >
                Inspection Checklist
              </button>
              <button type="button">Repair Tasks</button>
              <button type="button">Parts</button>
              <button type="button">Notes</button>
              <button type="button">Customer</button>
            </nav>

            {activeTab === "overview" && <div className="tjd-grid">
              <div className="tjd-column">
                <article className="tjd-card">
                  <h2>Vehicle Information</h2>
                  <div className="tjd-vehicle">
                    <div>
                      <strong>
                        {details.vehicleMakeModel ||
                          "Vehicle details unavailable"}
                      </strong>
                      <p>
                        {details.registrationNumber ||
                          "Registration unavailable"}
                      </p>
                      <small>
                        {details.manufacturingYear || "Year unavailable"}
                        {details.series ? ` · ${details.series}` : ""}
                        {details.variant ? ` · ${details.variant}` : ""}
                        {details.colour ? ` · ${details.colour}` : ""}
                      </small>
                    </div>
                  </div>
                </article>
                <article className="tjd-card">
                  <h2>Customer Information</h2>
                  <div className="tjd-customer">
                    <span>
                      <FaUser />
                    </span>
                    <div>
                      <strong>
                        {details.customerName || "Customer name unavailable"}
                      </strong>
                      <p>
                        {details.customerMobileNumber ||
                          "Mobile number unavailable"}
                      </p>
                      <button type="button">View History</button>
                    </div>
                  </div>
                </article>
                <article className="tjd-card">
                  <h2>Customer Concern</h2>
                  <p className="tjd-concern">
                    {details.customerConcern || "No customer concern provided."}
                  </p>
                </article>
                <article className="tjd-card">
                  <h2>Manager Concern</h2>
                  <p className="tjd-concern">
                    {details.managerConcern || "No manager concern provided."}
                  </p>
                </article>
              </div>

              <div className="tjd-column">
                <article className="tjd-card">
                  <h2>Job Information</h2>
                  <dl className="tjd-info-list">
                    <div>
                      <dt>
                        <FaTools /> Service Type
                      </dt>
                      <dd>{details.jobServiceType || "—"}</dd>
                    </div>
                    <div>
                      <dt>
                        <FaCalendarAlt /> Scheduled Time
                      </dt>
                      <dd>{formatScheduled(details)}</dd>
                    </div>
                    <div>
                      <dt>
                        <FaMapMarkerAlt /> Price
                      </dt>
                      <dd>
                        {formatPrice(details.bookingPrice, details.currency)}
                      </dd>
                    </div>
                  </dl>
                </article>
                <article className="tjd-card">
                  <h2>Work Progress</h2>
                  <div className="tjd-progress-heading">
                    <span>
                      {assignmentStatus === "completed"
                        ? "Job completed"
                        : assignmentStatus === "in_progress"
                          ? "Work in progress"
                          : "Not started"}
                    </span>
                    <strong>{progress}%</strong>
                  </div>
                  <div className="tjd-progress">
                    <i style={{ width: `${progress}%` }} />
                  </div>
                  <ul className="tjd-progress-list">
                    <li
                      className={
                        assignmentStatus !== "assigned" &&
                        assignmentStatus !== "accepted"
                          ? "complete"
                          : ""
                      }
                    >
                      Job started
                    </li>
                    <li
                      className={
                        assignmentStatus === "completed" ? "complete" : ""
                      }
                    >
                      Job completed
                    </li>
                  </ul>
                </article>
              </div>
            </div>}
            {checklistOpened && (
              <div hidden={activeTab !== "inspection"}>
                <TechnicianChecklistPanel assignment={assignment} details={details} />
              </div>
            )}
          </>
        )
      )}
    </section>
  );
}
