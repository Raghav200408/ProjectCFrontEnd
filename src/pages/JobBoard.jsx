import { useEffect, useRef, useState } from "react";
import { FaColumns, FaCarSide, FaSyncAlt, FaPlus } from "react-icons/fa";
import CreateWorkshopJobModal from "../components/CreateWorkshopJobModal.jsx";
import WorkshopJobDetailsModal from "../components/WorkshopJobDetailsModal.jsx";
import { getJobBoard, getStageJobs } from "../services/workshopJobService.js";
import { useSessionUser } from "../services/session.js";
import "../styles/JobBoard.css";

const STAGES = [
  { id: "assigned", label: "Assigned", description: "Jobs assigned to a technician" },
  { id: "checked_in", label: "Checked In", description: "Vehicles received at the workshop" },
  { id: "inspection", label: "Inspection", description: "Vehicle checks and diagnosis" },
  { id: "repair_in_progress", label: "Repair in Progress", description: "Service and repair work underway" },
  { id: "quality_check", label: "Quality Check", description: "Final checks before collection" },
  { id: "ready_for_pickup", label: "Ready for Pickup", description: "Vehicles awaiting customer collection" },
];

function JobBoard() {
  const user = useSessionUser();
  const [columns, setColumns] = useState({});
  const [activeStage, setActiveStage] = useState("assigned");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState({});
  const [columnErrors, setColumnErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [success, setSuccess] = useState("");
  const pending = useRef(new Set());
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    getJobBoard().then((data) => {
      if (!cancelled) setColumns(Object.fromEntries(data.map((column) => [column.stage, column.jobs])));
    }).catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load workshop jobs."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  const refresh = () => {
    if (pending.current.size) return;
    setLoading(true); setError(""); setColumnErrors({}); setAttempt((value) => value + 1);
  };
  const loadMore = async (stage) => {
    if (pending.current.has(stage)) return;
    pending.current.add(stage);
    setLoadingMore((previous) => ({ ...previous, [stage]: true }));
    setColumnErrors((previous) => ({ ...previous, [stage]: "" }));
    try {
      const next = await getStageJobs(stage, columns[stage].number + 1);
      if (mounted.current) setColumns((previous) => ({ ...previous, [stage]: {
        ...next, content: [...new Map([...previous[stage].content, ...next.content].map((job) => [job.id, job])).values()],
      } }));
    } catch (failure) {
      if (mounted.current) setColumnErrors((previous) => ({ ...previous, [stage]: failure.message || "Unable to load more jobs." }));
    } finally {
      pending.current.delete(stage);
      if (mounted.current) setLoadingMore((previous) => ({ ...previous, [stage]: false }));
    }
  };
  const dateTime = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
  return (
    <section className="job-board-page" aria-labelledby="job-board-heading">
      <div className="form-heading">
        <h2 id="job-board-heading">Job Board</h2>
        <p>View workshop jobs by their current status and assigned technician.</p>
      </div>
      <div className="job-board-panel">
        <div className="job-board-toolbar"><span className="job-board-view"><FaColumns aria-hidden="true" /> Workshop Jobs</span>
          <div className="job-board-toolbar-actions">
            <button type="button" className="job-board-refresh" disabled={loading || Object.values(loadingMore).some(Boolean)} onClick={refresh}><FaSyncAlt aria-hidden="true" /> Refresh</button>
            <button type="button" className="job-board-create" disabled={loading || Object.values(loadingMore).some(Boolean)} onClick={() => { setSuccess(""); setCreating(true); }}><FaPlus aria-hidden="true" /> Create Job</button>
          </div></div>
        {creating && <CreateWorkshopJobModal onClose={() => setCreating(false)} onCreated={(job) => {
          setCreating(false); setActiveStage("assigned"); setSuccess(`${job.vehicleName} assigned to a technician.`); refresh();
        }} managerUserId={user.userId ?? user.id} />}
        {success && <p className="customer-success" role="status">{success}</p>}
        {selectedJobId !== null && <WorkshopJobDetailsModal jobId={selectedJobId} onClose={() => setSelectedJobId(null)} />}
        {loading ? <p className="job-board-notice" role="status">Loading workshop jobs…</p> : error ? (
          <div className="job-board-error" role="alert"><p>{error}</p><button type="button" onClick={refresh}>Try again</button></div>
        ) : <>
        <div className="job-board-stage-buttons" aria-label="Filter jobs by workshop stage">
          {STAGES.map((stage) => <button type="button" key={stage.id}
            className={activeStage === stage.id ? "is-active" : ""} aria-pressed={activeStage === stage.id}
            onClick={() => setActiveStage(stage.id)}>{stage.label}
            <span>{columns[stage.id]?.totalElements ?? 0}</span>
          </button>)}
        </div>
        {Object.values(columns).every((column) => column.totalElements === 0) && <p className="job-board-notice" role="status">No active workshop jobs. Create a job by selecting a booking and assigning a technician.</p>}
        <div className="job-board-stage-content">
            {STAGES.filter((stage) => stage.id === activeStage).map((stage) => (
              <section key={stage.id} className={`job-board-selected-stage job-board-column--${stage.id}`} aria-labelledby={`stage-${stage.id}`}>
                <header className="job-board-column-header"><span className="job-board-stage-dot" aria-hidden="true" />
                  <h3 id={`stage-${stage.id}`}>{stage.label}</h3><span className="job-board-stage-count" aria-label={`${columns[stage.id]?.totalElements ?? 0} jobs`}>{columns[stage.id]?.totalElements ?? 0}</span></header>
                <p className="job-board-stage-description">{stage.description}</p>
                <div className="job-board-card-grid">
                {columns[stage.id]?.content.length ? columns[stage.id].content.map((job) => <article className="job-board-card" key={job.id}>
                  <button type="button" className="job-board-open" aria-label={`View job ${job.reference} for ${job.vehicleName}`} onClick={() => setSelectedJobId(job.id)}>{job.reference}</button>
                  <h4><FaCarSide aria-hidden="true" /> {job.vehicleName}</h4>
                  <p>{job.registrationNumber || "Registration not recorded"}</p>
                  <p className="job-board-service">{job.serviceName}</p>
                  <dl><div><dt>Customer</dt><dd>{job.customerName}</dd></div>
                    <div><dt>Technician</dt><dd>{job.technicians.length ? job.technicians.map((technician) => technician.name).join(", ") : "Unassigned"}</dd></div>
                    <div><dt>Checked in</dt><dd>{job.checkedInAt ? dateTime(job.checkedInAt) : "Not checked in"}</dd></div>
                    <div><dt>In this stage since</dt><dd>{dateTime(job.stageEnteredAt)}</dd></div>
                    {job.promisedAt && <div><dt>Promised completion</dt><dd>{dateTime(job.promisedAt)}</dd></div>}
                  </dl>
                  <button type="button" className="customer-view-button" onClick={() => setSelectedJobId(job.id)}>View Details</button>
                </article>) : <div className="job-board-placeholder"><FaCarSide aria-hidden="true" /><span>No jobs in this stage</span></div>}
                </div>
                {columnErrors[stage.id] && <p className="job-board-error" role="alert">{columnErrors[stage.id]}</p>}
                {columns[stage.id] && !columns[stage.id].last && <button type="button" className="job-board-load-more" disabled={loadingMore[stage.id]} onClick={() => loadMore(stage.id)}>
                  {loadingMore[stage.id] ? "Loading…" : "Load more"}</button>}
              </section>
            ))}
        </div>
        </>}
      </div>
    </section>
  );
}

export default JobBoard;
