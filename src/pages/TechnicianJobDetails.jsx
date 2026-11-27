import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaCalendarAlt,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaPause,
  FaPlay,
  FaTools,
  FaUser,
} from "react-icons/fa";
import { getBookingJobDetails } from "../services/bookingService.js";
import {
  clearTechnicianInspectionDraft,
  getTechnicianCompletionReviewItems,
  saveTechnicianInspectionProgress,
} from "../services/inspectionChecklistService.js";
import {
  getTechnicianDashboardAssignments,
  updateTechnicianBookingStatus,
} from "../services/technicianService.js";
import { useSessionUser } from "../services/session.js";
import TechnicianChecklistPanel from "./TechnicianChecklistPanel.jsx";
import VehicleReportPanel from "./VehicleReportPanel.jsx";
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

export default function TechnicianJobDetails() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const user = useSessionUser();
  const userId = user?.id ?? user?.userId;
  const [details, setDetails] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [assignmentStatus, setAssignmentStatus] = useState(
    assignment?.assignmentStatus || "assigned",
  );
  const [completing, setCompleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [loadingCompletionReview, setLoadingCompletionReview] = useState(false);
  const [completionReviewItems, setCompletionReviewItems] = useState(null);
  const [actionError, setActionError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [checklistOpened, setChecklistOpened] = useState(false);
  const [vehicleReportOpened, setVehicleReportOpened] = useState(false);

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
      const assignments = await getTechnicianDashboardAssignments(userId);
      const currentAssignment = assignments.find(
        (item) => String(item.bookingId) === String(bookingId),
      );
      if (!currentAssignment) {
        throw new Error(
          "This booking is not assigned to your technician account.",
        );
      }
      setAssignment(currentAssignment);
      setAssignmentStatus(
        currentAssignment.assignmentStatus ||
          currentAssignment.status ||
          "assigned",
      );
      setDetails(
        await getBookingJobDetails(bookingId, currentAssignment.assignmentId),
      );
    } catch (failure) {
      setError(failure.message || "Unable to load job details.");
      setDetails(null);
    } finally {
      setLoading(false);
    }
  }, [bookingId, userId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails, attempt]);

  const completeJob = async () => {
    if (!assignment || assignmentStatus !== "in_progress") return;
    setActionError("");
    try {
      setLoadingCompletionReview(true);
      const reviewItems = getTechnicianCompletionReviewItems(assignment);
      setCompletionReviewItems(reviewItems);
    } catch (failure) {
      setActionError(
        failure.message || "Could not load the checklist review.",
      );
    } finally {
      setLoadingCompletionReview(false);
    }
  };

  const togglePause = async () => {
    if (!assignment || !["in_progress", "paused"].includes(assignmentStatus)) return;
    const nextStatus = assignmentStatus === "paused" ? "in_progress" : "paused";
    setUpdatingStatus(true);
    setActionError("");
    try {
      await updateTechnicianBookingStatus(assignment, nextStatus);
      setAssignmentStatus(nextStatus);
      setAssignment((current) => current
        ? { ...current, status: nextStatus, bookingStatus: nextStatus, assignmentStatus: nextStatus }
        : current);
      setCompletionReviewItems(null);
    } catch (failure) {
      setActionError(failure.message || "Could not update this job's status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const confirmJobCompletion = async () => {
    if (!assignment || assignmentStatus !== "in_progress") return;
    setCompleting(true);
    setActionError("");
    try {
      await saveTechnicianInspectionProgress(assignment, {
        inspectionStatus: "completed",
      });
      const updated = await updateTechnicianBookingStatus(assignment, "completed");
      clearTechnicianInspectionDraft(assignment);
      setAssignmentStatus(updated.status);
      setAssignment((current) =>
        current
          ? {
              ...current,
              status: updated.status,
              bookingStatus: updated.status,
              assignmentStatus: updated.status,
            }
          : current,
      );
      setCompletionReviewItems(null);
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
      <button
        type="button"
        className="tjd-back"
        onClick={() => navigate("/dashboard")}
      >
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
                  onClick={togglePause}
                  disabled={updatingStatus || completing || !["in_progress", "paused"].includes(assignmentStatus)}
                >
                  {assignmentStatus === "paused" ? <FaPlay /> : <FaPause />}
                  {updatingStatus
                    ? "Updating…"
                    : assignmentStatus === "paused" ? "Resume Job" : "Pause Job"}
                </button>
                <button
                  type="button"
                  className="tjd-complete"
                  onClick={completeJob}
                  disabled={
                    completing ||
                    updatingStatus ||
                    loadingCompletionReview ||
                    assignmentStatus !== "in_progress" ||
                    !assignment
                  }
                >
                  <FaCheckCircle />{" "}
                  {loadingCompletionReview
                    ? "Loading checklist…"
                    : completing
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
                className={activeTab === "vehicle-report" ? "active" : ""}
                onClick={() => {
                  setVehicleReportOpened(true);
                  setActiveTab("vehicle-report");
                }}
              >
                Vehicle Details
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

            {activeTab === "overview" && (
              <div className="tjd-grid">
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
                      {details.customerConcern ||
                        "No customer concern provided."}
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
              </div>
            )}
            {checklistOpened && (
              <div hidden={activeTab !== "inspection"}>
                <TechnicianChecklistPanel
                  assignment={assignment}
                  details={details}
                />
              </div>
            )}
            {vehicleReportOpened && (
              <div hidden={activeTab !== "vehicle-report"}>
                <VehicleReportPanel vehicleId={details.vehicleId} />
              </div>
            )}
            {completionReviewItems !== null && (
              <div className="tjd-review-backdrop">
                <section
                  className="tjd-review-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="tjd-review-title"
                >
                  <h2 id="tjd-review-title">Checklist items to review</h2>
                  <p>Review failed or upgrade items before submitting the checklist.</p>
                  {completionReviewItems.length === 0 ? (
                    <p className="tjd-review-empty">
                      No items are marked Fail, Suggest Upgrade, or Urgent Upgrade.
                    </p>
                  ) : (
                    <ul className="tjd-review-list">
                      {completionReviewItems.map((item) => (
                        <li key={item.key}>
                          <div>
                            <strong>{item.name}</strong>
                            <small>{item.area}</small>
                            {item.notes && <p>{item.notes}</p>}
                          </div>
                          <span
                            className={`tjd-review-status ${item.status.toLowerCase().replaceAll(" ", "-")}`}
                          >
                            {item.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {actionError && <p role="alert">{actionError}</p>}
                  <div className="tjd-review-actions">
                    <button
                      type="button"
                      onClick={() => setCompletionReviewItems(null)}
                      disabled={completing}
                    >
                      Return to Job
                    </button>
                    <button
                      type="button"
                      className="tjd-review-confirm"
                      onClick={confirmJobCompletion}
                      disabled={completing}
                    >
                      {completing ? "Completing…" : "Complete Job"}
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        )
      )}
    </section>
  );
}
