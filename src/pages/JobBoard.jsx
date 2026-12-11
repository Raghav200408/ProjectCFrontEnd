import { useEffect, useRef, useState } from "react";
import { FaArrowRight, FaCarSide, FaSyncAlt, FaPlus } from "react-icons/fa";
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
const PAGE_SIZE = 12;

function StagePagination({ page, busy, onPageChange }) {
  if (!page?.totalElements) return null;
  const size = page.size ?? PAGE_SIZE;
  const totalPages = page.totalPages ?? Math.ceil(page.totalElements / size);
  const firstPage = Math.max(0, Math.min(page.number - 2, totalPages - 5));
  const pages = Array.from({ length: Math.min(totalPages, 5) }, (_, index) => firstPage + index);
  const start = page.number * size + 1;
  const end = start + page.content.length - 1;

  return (
    <nav className="job-board-pager" aria-label="Workshop jobs pagination">
      <span role="status">Showing {start}–{end} of {page.totalElements} jobs</span>
      {totalPages > 1 && (
        <div>
          <button type="button" disabled={busy || page.number === 0} onClick={() => onPageChange(page.number - 1)}>‹ Previous</button>
          {pages.map((number) => (
            <button type="button" key={number} aria-label={`Page ${number + 1}`}
              aria-current={page.number === number ? "page" : undefined} disabled={busy || page.number === number}
              onClick={() => onPageChange(number)}>{number + 1}</button>
          ))}
          <button type="button" disabled={busy || page.number >= totalPages - 1} onClick={() => onPageChange(page.number + 1)}>Next ›</button>
        </div>
      )}
    </nav>
  );
}

function JobBoard() {
  const user = useSessionUser();
  const [columns, setColumns] = useState({});
  const [activeStage, setActiveStage] = useState("assigned");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [pageLoading, setPageLoading] = useState(false);
  const [columnErrors, setColumnErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [success, setSuccess] = useState("");
  const pending = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    getJobBoard(PAGE_SIZE).then((data) => {
      if (!cancelled) setColumns(Object.fromEntries(data.map((column) => [column.stage, column.jobs])));
    }).catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load workshop jobs."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  const refresh = () => {
    if (pending.current) return;
    setLoading(true); setError(""); setColumnErrors({}); setAttempt((value) => value + 1);
  };
  const loadPage = async (stage, page) => {
    if (pending.current) return;
    pending.current = true;
    setPageLoading(true);
    setColumnErrors((previous) => ({ ...previous, [stage]: "" }));
    try {
      let next = await getStageJobs(stage, page, PAGE_SIZE);
      if (page > 0 && !next.content.length) next = await getStageJobs(stage, 0, PAGE_SIZE);
      if (mounted.current) {
        setColumns((previous) => ({ ...previous, [stage]: next }));
        if (stage === activeStage) document.getElementById(`stage-${stage}`)?.focus();
      }
    } catch (failure) {
      if (mounted.current) setColumnErrors((previous) => ({ ...previous, [stage]: failure.message || "Unable to load this page." }));
    } finally {
      pending.current = false;
      if (mounted.current) setPageLoading(false);
    }
  };
  const dateTime = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
  return (
    <section className="job-board-page" aria-labelledby="job-board-heading">
      <div className="job-board-heading">
        <div>
          <h1 id="job-board-heading">Job Board</h1>
          <p>Track workshop jobs from assignment to pickup.</p>
        </div>
        <div className="job-board-toolbar-actions">
          <button type="button" className="job-board-refresh" disabled={loading || pageLoading} onClick={refresh}><FaSyncAlt aria-hidden="true" /> Refresh</button>
          <button type="button" className="job-board-create" disabled={loading || pageLoading} onClick={() => { setSuccess(""); setCreating(true); }}><FaPlus aria-hidden="true" /> Create Job</button>
        </div>
      </div>
      <div>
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
            disabled={pageLoading}
            onClick={() => {
              if (stage.id === activeStage) return;
              setActiveStage(stage.id);
              if (columns[stage.id]?.number > 0) loadPage(stage.id, 0);
            }}>{stage.label}
            <span>{columns[stage.id]?.totalElements ?? 0}</span>
          </button>)}
        </div>
        {Object.values(columns).every((column) => column.totalElements === 0) && <p className="job-board-notice" role="status">No active workshop jobs. Create a job by selecting a booking and assigning a technician.</p>}
        <div className="job-board-stage-content">
            {STAGES.filter((stage) => stage.id === activeStage).map((stage) => (
              <section key={stage.id} className={`job-board-selected-stage job-board-column--${stage.id}`} aria-labelledby={`stage-${stage.id}`}>
                <header className="job-board-column-header"><span className="job-board-stage-dot" aria-hidden="true" />
                  <h3 id={`stage-${stage.id}`} tabIndex={-1}>{stage.label}</h3><span className="job-board-stage-count" aria-label={`${columns[stage.id]?.totalElements ?? 0} jobs`}>{columns[stage.id]?.totalElements ?? 0}</span></header>
                <p className="job-board-stage-description">{stage.description}</p>
                {pageLoading && <p className="job-board-notice" role="status">Loading jobs…</p>}
                <div className="job-board-card-grid" aria-busy={pageLoading}>
                {columns[stage.id]?.content.length ? columns[stage.id].content.map((job) => <article className="job-board-card" key={job.id}>
                  <div className="job-board-card-meta">
                    <span className="job-board-reference">{job.reference}</span>
                    <span className="job-board-card-stage">{stage.label}</span>
                  </div>
                  <h4><FaCarSide aria-hidden="true" /> {job.vehicleName}</h4>
                  <p>{job.registrationNumber || "Registration not recorded"}</p>
                  <p className="job-board-service">{job.serviceName}</p>
                  <dl><div><dt>Customer</dt><dd>{job.customerName}</dd></div>
                    <div><dt>Technician</dt><dd>{job.technicians.length ? job.technicians.map((technician) => technician.name).join(", ") : "Unassigned"}</dd></div>
                    <div><dt>Checked in</dt><dd>{job.checkedInAt ? dateTime(job.checkedInAt) : "Not checked in"}</dd></div>
                    <div><dt>In this stage since</dt><dd>{dateTime(job.stageEnteredAt)}</dd></div>
                    {job.promisedAt && <div><dt>Promised completion</dt><dd>{dateTime(job.promisedAt)}</dd></div>}
                  </dl>
                  <div className="job-board-card-footer">
                    <button type="button" className="job-board-open" aria-label={`View details for job ${job.reference}`}
                      onClick={() => setSelectedJobId(job.id)}>View details <FaArrowRight aria-hidden="true" /></button>
                  </div>
                </article>) : <div className="job-board-placeholder"><FaCarSide aria-hidden="true" /><span>No jobs in this stage</span></div>}
                </div>
                {columnErrors[stage.id] && <p className="job-board-error" role="alert">{columnErrors[stage.id]}</p>}
                <StagePagination page={columns[stage.id]} busy={pageLoading}
                  onPageChange={(page) => loadPage(stage.id, page)} />
              </section>
            ))}
        </div>
        </>}
      </div>
    </section>
  );
}

export default JobBoard;
