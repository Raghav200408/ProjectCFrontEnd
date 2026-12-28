import PopupFormHeader from "../components/PopupFormHeader.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaCalendarAlt,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaPause,
  FaPlay,
  FaRedo,
  FaTools,
  FaUser,
} from "react-icons/fa";
import { getBookingJobDetails } from "../services/bookingService.js";
import ServiceLocation from "../components/location/ServiceLocation.jsx";
import LocationMap from "../components/location/LocationMap.jsx";
import {
  COMPLETION_RESULTS,
  clearTechnicianInspectionDraft,
  getJobCompletionChecklist,
  loadSavedCompletionAnswers,
  loadSavedChecklistCompletionAnswers,
  restoreSavedChecklistDrafts,
  getTechnicianCompletionReviewItems,
  saveJobCompletionResults,
  saveChecklistCompletionAnswers,
  saveTechnicianInspectionProgress,
} from "../services/inspectionChecklistService.js";
import {
  getTechnicianDashboardAssignments,
  updateTechnicianBookingStatus,
} from "../services/technicianService.js";
import { useSessionUser } from "../services/session.js";
import TechnicianChecklistPanel from "./TechnicianChecklistPanel.jsx";
import TechnicianPartsPanel from "./TechnicianPartsPanel.jsx";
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

export default function TechnicianJobDetails({ managerMode = false }) {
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
  const [completionSuccess, setCompletionSuccess] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);
  const [leaveAfterPause, setLeaveAfterPause] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [loadingCompletionReview, setLoadingCompletionReview] = useState(false);
  const [completionReviewItems, setCompletionReviewItems] = useState(null);
  const [checklistCompletionAnswers, setChecklistCompletionAnswers] = useState({});
  const [completionItems, setCompletionItems] = useState([]);
  const [completionAnswers, setCompletionAnswers] = useState({});
  const [progressMessage, setProgressMessage] = useState("");
  const [restoreError, setRestoreError] = useState("");
  const [actionError, setActionError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [checklistOpened, setChecklistOpened] = useState(false);
  const [serviceChecklistOpened, setServiceChecklistOpened] = useState(false);
  const [vehicleReportOpened, setVehicleReportOpened] = useState(false);
  const vehicleReportRef = useRef(null);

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
      const assignments = await getTechnicianDashboardAssignments(userId, true);
      const currentAssignment = assignments.find(
        (item) => String(item.bookingId) === String(bookingId),
      );
      if (!currentAssignment) {
        throw new Error(
          "This booking is not assigned to your account.",
        );
      }
      const otherActiveJobs = assignments.filter((item) => item.assignmentStatus === "in_progress"
        && item.assignmentId !== currentAssignment.assignmentId);
      if (otherActiveJobs.length && currentAssignment.assignmentStatus === "in_progress") {
        await Promise.all(otherActiveJobs.map((item) =>
          updateTechnicianBookingStatus(item, "paused", "Switched to another active job")));
      } else if (otherActiveJobs.length) {
        throw new Error("Pause or complete your current job before opening another job.");
      }
      if (currentAssignment.assignmentStatus === "paused") {
        await updateTechnicianBookingStatus(currentAssignment, "in_progress");
        currentAssignment.assignmentStatus = "in_progress";
        currentAssignment.status = "in_progress";
      }
      // Show answers saved earlier (another tab, browser, or day) before the panels open.
      setRestoreError("");
      try {
        await restoreSavedChecklistDrafts(currentAssignment);
      } catch (failure) {
        setRestoreError(
          `Your saved checklist answers could not be loaded: ${failure.message || "unknown error"}`,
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
      const reviewItems = await getTechnicianCompletionReviewItems(assignment);
      const jobCompletionItems = await getJobCompletionChecklist();
      const savedAnswers = await loadSavedCompletionAnswers(assignment, jobCompletionItems);
      const savedChecklistAnswers = await loadSavedChecklistCompletionAnswers(assignment, reviewItems);
      setCompletionItems(jobCompletionItems);
      setCompletionAnswers(savedAnswers);
      setChecklistCompletionAnswers(savedChecklistAnswers);
      setCompletionReviewItems(reviewItems);
    } catch (failure) {
      setActionError(
        failure.message || "Could not load the checklist review.",
      );
    } finally {
      setLoadingCompletionReview(false);
    }
  };

  // Pause <-> Resume, and Completed -> In Progress (Reopen) so the technician can change answers and complete again.
  const togglePause = async (reason) => {
    if (!assignment || !["in_progress", "paused", "completed"].includes(assignmentStatus)) return;
    const nextStatus = assignmentStatus === "in_progress" ? "paused" : "in_progress";
    if (nextStatus === "paused" && !reason?.trim()) {
      setActionError("Enter a reason before pausing the job.");
      return;
    }
    setUpdatingStatus(true);
    setActionError("");
    try {
      await updateTechnicianBookingStatus(assignment, nextStatus, reason?.trim());
      setPauseDialogOpen(false);
      setPauseReason("");
      if (nextStatus === "paused" && leaveAfterPause) {
        setLeaveAfterPause(false);
        navigate(managerMode ? "/manager-jobs" : "/dashboard", { replace: true });
      }
      setAssignmentStatus(nextStatus);
      setAssignment((current) => current
        ? { ...current, status: nextStatus, bookingStatus: nextStatus, assignmentStatus: nextStatus }
        : current);
      setCompletionReviewItems(null);
      setProgressMessage(assignmentStatus === "completed"
        ? "Job reopened. Change your answers, then select Complete Job again."
        : "");
      // The drafts were cleared at completion: load the saved answers again.
      if (assignmentStatus === "completed") {
        await restoreSavedChecklistDrafts({ ...assignment, assignmentStatus: nextStatus }).catch(() => {});
      }
    } catch (failure) {
      setActionError(failure.message || "Could not update this job's status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const leaveJob = async () => {
    if (assignmentStatus === "in_progress" && assignment) {
      setLeaveAfterPause(true);
      setPauseDialogOpen(true);
      return;
    }
    navigate(managerMode ? "/manager-jobs" : "/dashboard");
  };

  useEffect(() => {
    if (assignmentStatus !== "in_progress" || !assignment) return undefined;
    window.history.pushState({ jobGuard: true }, "", window.location.href);
    const pauseOnBrowserBack = () => {
      window.history.pushState({ jobGuard: true }, "", window.location.href);
      setLeaveAfterPause(true);
      setPauseDialogOpen(true);
    };
    window.addEventListener("popstate", pauseOnBrowserBack);
    return () => window.removeEventListener("popstate", pauseOnBrowserBack);
  }, [assignment, assignmentStatus]);

  useEffect(() => {
    if (!completionSuccess) return undefined;
    const timer = window.setTimeout(() => navigate(managerMode ? "/manager-jobs" : "/dashboard", { replace: true }), 2200);
    return () => window.clearTimeout(timer);
  }, [completionSuccess, managerMode, navigate]);

  const confirmJobCompletion = async () => {
    if (!assignment || assignmentStatus !== "in_progress") return;
    setCompleting(true);
    setActionError("");
    try {
      if (!vehicleReportRef.current?.validateRequired()) {
        setVehicleReportOpened(true);
        setActiveTab("vehicle-report");
        return;
      }
      await vehicleReportRef.current.flush();
      if (vehicleReportOpened) await vehicleReportRef.current?.flush();
      await saveTechnicianInspectionProgress(assignment, {
        inspectionStatus: "completed",
      });
      await saveJobCompletionResults(assignment, completionItems, completionAnswers);
      await saveChecklistCompletionAnswers(assignment, completionReviewItems, checklistCompletionAnswers);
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
      setCompletionSuccess(true);
    } catch (failure) {
      setActionError(failure.message || "Could not complete this job.");
    } finally {
      setCompleting(false);
    }
  };

  const completionAnswered = completionItems.every((item) => completionAnswers[item.key])
    && (completionReviewItems ?? []).every((item) => checklistCompletionAnswers[item.key]);

  const jobStatus = details?.bookingStatus || assignmentStatus;
  const finished = ["completed", "ready_for_pickup"].includes(assignmentStatus) || ["completed", "ready_for_pickup"].includes(jobStatus);
  const started = finished || ["in_progress", "paused", "waiting_for_parts", "all_parts_arrived"].includes(assignmentStatus);
  const progress = finished ? 100 : Number.isFinite(details?.progressPercent)
    ? Math.max(0, Math.min(100, details.progressPercent)) : null;

  return (
    <section
      className="technician-job-details technician-job-details--active"
      aria-labelledby="job-details-heading"
    >
      {completionSuccess && <div className="tjd-review-backdrop tjd-completion-success" role="status">
        <div className="tjd-review-dialog" role="dialog" aria-modal="true" aria-labelledby="tjd-success-title">
          <FaCheckCircle aria-hidden="true" />
          <h2 id="tjd-success-title">Job completed successfully</h2>
          <p>Your work has been saved. Returning to My Jobs…</p>
          <button type="button" className="tjd-review-confirm" onClick={() => navigate(managerMode ? "/manager-jobs" : "/dashboard", { replace: true })}>Back to My Jobs</button>
        </div>
      </div>}
      <button
        type="button"
        className="tjd-back"
        onClick={leaveJob}
      >
        <FaArrowLeft /> {managerMode ? "Back to My Jobs" : "Back to Jobs"}
      </button>

      {loading ? (
        <Skeleton variant="form" label="Loading job details" />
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
                  onClick={() => assignmentStatus === "in_progress"
                    ? setPauseDialogOpen(true) : togglePause()}
                  disabled={updatingStatus || completing || !["in_progress", "paused", "completed"].includes(assignmentStatus)}
                >
                  {assignmentStatus === "completed" ? <FaRedo /> : assignmentStatus === "paused" ? <FaPlay /> : <FaPause />}
                  {updatingStatus
                    ? "Updating…"
                    : assignmentStatus === "completed" ? "Reopen Job"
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
            {restoreError && <p role="alert">{restoreError}</p>}
            {progressMessage && <p role="status" className="tjd-progress-message">{progressMessage}</p>}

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
              <button
                type="button"
                className={activeTab === "service" ? "active" : ""}
                onClick={() => {
                  setServiceChecklistOpened(true);
                  setActiveTab("service");
                }}
              >
                Service Checklist
              </button>
              <button type="button" className={activeTab === "repair-tasks" ? "active" : ""}
                onClick={() => setActiveTab("repair-tasks")}>Repair Tasks</button>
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
                    <h2>Service Location</h2>
                    <div className="tjd-location">
                      <ServiceLocation location={details} directions empty="The customer did not give a location for this booking." />
                      <LocationMap location={details} />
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
                      <div><dt>Booking reference</dt><dd>{details.bookingReference || bookingId}</dd></div>
                      <div><dt>Job status</dt><dd>{formatStatus(assignmentStatus)}</dd></div>
                      <div>
                        <dt>
                          <FaTools /> Service Type
                        </dt>
                        <dd>{details.jobServiceType || "—"}</dd>
                      </div>
                      <div>
                        <dt>
                          Scheduled Time <FaCalendarAlt aria-hidden="true" />
                        </dt>
                        <dd>{formatScheduled(details)}</dd>
                      </div>
                    </dl>
                  </article>
                  <article className="tjd-card">
                    <h2>Work Progress</h2>
                    <div className="tjd-progress-heading">
                      <span>
                        {finished
                          ? "Job completed"
                          : assignmentStatus === "paused" ? "Job paused"
                          : assignmentStatus === "in_progress"
                            ? "Work in progress"
                            : "Not started"}
                      </span>
                      {progress !== null && <strong>{progress}%</strong>}
                    </div>
                    {progress !== null && <div className="tjd-progress">
                      <i style={{ width: `${progress}%` }} />
                    </div>}
                    <ul className="tjd-progress-list">
                      <li
                        className={
                          started
                            ? "complete"
                            : ""
                        }
                      >
                        Job started
                      </li>
                      <li
                        className={
                          finished ? "complete" : ""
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
            {serviceChecklistOpened && (
              <div hidden={activeTab !== "service"}>
                <TechnicianChecklistPanel
                  assignment={assignment}
                  details={details}
                  type="service"
                />
              </div>
            )}
            {activeTab === "repair-tasks" && <TechnicianPartsPanel bookingId={bookingId}
              assignmentStatus={assignmentStatus} readyOnly />}
            {vehicleReportOpened && (
              <div hidden={activeTab !== "vehicle-report"}>
                <VehicleReportPanel ref={vehicleReportRef} vehicleId={details.vehicleId} />
              </div>
            )}
            {pauseDialogOpen && (
              <div className="tjd-review-backdrop">
                <form className="tjd-review-dialog tjd-pause-dialog" role="dialog" aria-modal="true"
                  aria-labelledby="tjd-pause-title" onSubmit={(event) => {
                    event.preventDefault();
                    togglePause(pauseReason);
                  }}>
                  <h2 id="tjd-pause-title">{leaveAfterPause ? "Pause before leaving" : "Pause job"}</h2>
                  <p>{leaveAfterPause ? "Enter a reason to pause this job before going back." : "Tell the manager why this booking is paused."}</p>
                  <label htmlFor="tjd-pause-reason">Reason<span className="required-mark" aria-hidden="true">*</span></label>
                  <textarea id="tjd-pause-reason" required maxLength={2000} rows={4}
                    value={pauseReason} onChange={(event) => setPauseReason(event.target.value)}
                    placeholder="Describe what is blocking the job" />
                  <div className="tjd-review-actions">
                    <button type="button" onClick={() => { setPauseDialogOpen(false); setPauseReason(""); setLeaveAfterPause(false); }}
                      disabled={updatingStatus}>Cancel</button>
                    <button type="submit" className="tjd-review-confirm"
                      disabled={updatingStatus || !pauseReason.trim()}>
                      {updatingStatus ? "Pausing…" : leaveAfterPause ? "Pause and go back" : "Pause Job"}
                    </button>
                  </div>
                </form>
              </div>
            )}
            {completionReviewItems !== null && (
              <div
                className="tjd-review-backdrop"
                onClick={(event) => {
                  if (event.target === event.currentTarget && !completing) {
                    setCompletionReviewItems(null);
                  }
                }}
              >
                <section
                  className="tjd-review-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="tjd-review-title"
                >
                  <PopupFormHeader title="Job completion review" titleId="tjd-review-title"
                    subtitle="Mark each checklist and final check Done or Not Applicable."
                    disabled={completing} onClose={() => setCompletionReviewItems(null)} />
                  <fieldset className="tjd-completion">
                    <legend>Job Completion</legend>
                  {completionReviewItems.length === 0 ? (
                    <p className="tjd-review-empty">
                      No inspection or service checklists are available.
                    </p>
                  ) : (
                    <ul className="tjd-completion-list">
                      {completionReviewItems.map((item) => (
                        <li key={item.key}>
                          <span id={`tjd-completion-${item.key}`}>{item.name}</span>
                          <div className="tjd-completion-options" role="radiogroup" aria-labelledby={`tjd-completion-${item.key}`}>
                            {COMPLETION_RESULTS.map((option) => (
                              <label key={option.value}>
                                <input type="radio" name={`tjd-completion-${item.key}`}
                                  value={option.value}
                                  checked={checklistCompletionAnswers[item.key] === option.value}
                                  onChange={() => setChecklistCompletionAnswers((current) => ({ ...current, [item.key]: option.value }))}
                                  disabled={completing} />
                                {option.label}
                              </label>
                            ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {completionItems.length > 0 && (
                    <section className="tjd-completion-checklist">
                      <h3>Final checks</h3>
                      <p>Select Done or Not Applicable for each item before you complete the job.</p>
                      <ul className="tjd-completion-list">
                        {completionItems.map((item) => (
                          <li key={item.key}>
                            <span id={`tjd-completion-${item.key}`}>{item.itemName}</span>
                            <div
                              className="tjd-completion-options"
                              role="radiogroup"
                              aria-labelledby={`tjd-completion-${item.key}`}
                            >
                              {COMPLETION_RESULTS.map((option) => (
                                <label key={option.value}>
                                  <input
                                    type="radio"
                                    name={`tjd-completion-${item.key}`}
                                    value={option.value}
                                    checked={completionAnswers[item.key] === option.value}
                                    onChange={() => setCompletionAnswers((current) => ({
                                      ...current,
                                      [item.key]: option.value,
                                    }))}
                                    disabled={completing}
                                  />
                                  {option.label}
                                </label>
                              ))}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  </fieldset>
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
                      disabled={completing || !completionAnswered}
                      title={completionAnswered ? undefined : "Answer every checklist and final check first."}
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
