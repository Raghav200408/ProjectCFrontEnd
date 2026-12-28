import { CalendarInput } from "../components/portal/PortalUi.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { useEffect, useRef, useState } from "react";
import { getJobHistory } from "../services/jobHistoryService.js";
import { useSessionUser } from "../services/session.js";
import "./JobHistory.css";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";
import ListPagination, { LIST_PAGE_SIZE } from "../components/ListPagination.jsx";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const fmt = (iso) => {
  const [y, m, d] = iso.split("-");
  return `${d} ${MONTHS[+m - 1]} ${y}`;
};

const STATUSES = [
  "All Status",
  "Assigned",
  "Accepted",
  "In Progress",
  "Completed",
  "Rejected",
  "Cancelled",
];

// One definition drives the table header, the table cells and the details popup.
const COLUMNS = [
  { key: "id", label: "Job #" },
  { key: "vehicle", label: "Vehicle" },
  { key: "service", label: "Service" },
  { key: "completedOn", label: "Job Date", render: fmt },
  {
    key: "status",
    label: "Status",
    render: (v) => <span className="jh-badge">{v}</span>,
  },
];

const ICONS = {
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" />,
};
const Icon = ({ name, className }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

// Button + dropdown panel, closes on outside click. Used by both filters.
function FilterPill({ icon, label, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (event) => {
      if (!(event.target instanceof Element) || ref.current?.contains(event.target)) return;
      const calendar = event.target.closest(".calendar-popover");
      const triggers = ref.current?.querySelectorAll('[aria-haspopup="dialog"]') ?? [];
      if (calendar && [...triggers].some((trigger) => trigger.getAttribute("aria-controls") === calendar.id)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="jh-pop" ref={ref}>
      <button
        type="button"
        className="jh-pill"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {label}
        {icon && <Icon name={icon} />}
        <Icon name="chevron" className="jh-chev" />
      </button>
      {open && <div className="jh-menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}

function JobModal({ job, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="jh-overlay" onClick={onClose}>
      <div
        className="jh-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Job ${job.id}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>Job {job.id}</h2>
        <dl>
          {COLUMNS.slice(1).map(({ key, label, render = (v) => v }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{render(job[key])}</dd>
            </div>
          ))}
        </dl>
        <button type="button" className="jh-view" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

export default function JobHistory() {
  const user = useSessionUser();
  const [range, setRange] = useState({ from: "", to: "" });
  const [status, setStatus] = useState("All Status");
  const [data, setData] = useState([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setData([]);
    getJobHistory({
      technicianUserId: user?.id ?? user?.userId,
      ...range,
      status,
      page,
      size: LIST_PAGE_SIZE,
    })
      .then((result) => {
        if (!cancelled) { setData(result.content); setTotal(result.totalElements ?? 0); }
      })
      .catch((failure) => {
        if (cancelled) return;
        setData([]);
        setError(failure.message || "Unable to load job history.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range.from, range.to, status, page, user?.id, user?.userId]);

  const rows = data;

  return (
    <div className="job-history">
      <div className="jh-card">
        <div className="jh-head">
          <div>
            <h1>Job History</h1>
            <p className="jh-sub">Your completed and past jobs.</p>
          </div>

          <div className="jh-filters">
            <FilterPill
              icon="calendar"
              label={`${range.from ? fmt(range.from) : "Start"} - ${range.to ? fmt(range.to) : "End"}`}
            >
              {() =>
                [
                  ["from", "From"],
                  ["to", "To"],
                ].map(([key, label]) => (
                  <label className="jh-field" key={key}>
                    {label}
                    <CalendarInput
                      type="date"
                      value={range[key]}
                      onChange={(e) => {
                        setPage(0);
                        setRange({ ...range, [key]: e.target.value });
                      }}
                    />
                  </label>
                ))
              }
            </FilterPill>

            <FilterPill label={status}>
              {(close) =>
                STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`jh-option ${s === status ? "on" : ""}`}
                    onClick={() => {
                      setPage(0);
                      setStatus(s);
                      close();
                    }}
                  >
                    {s}
                  </button>
                ))
              }
            </FilterPill>
          </div>
        </div>

        <div className="jh-wrap">
          {loading ? <Skeleton label="Loading job history" /> : <ReusableAgGrid
            label="Job history"
            pageSize={0}
            emptyMessage={loading ? "Loading job history…" : error || "No jobs match these filters."}
            headers={[...COLUMNS.map((c) => c.label), "Actions"]}
            rows={loading || error ? [] : rows.map((job) => ({
                    id: job.id,
                    cells: [
                      ...COLUMNS.map(({ key, render = (v) => v }) => (
                      render(job[key])
                    )),
                      <div key="cell-1"><button
                        type="button"
                        className="jh-view jh-view-primary"
                        onClick={() => setSelected(job)}
                      >
                        View
                      </button></div>,
                    ],
                  }))}
          />}
          {!loading && !error && <ListPagination page={page + 1} total={total} onPageChange={(next) => setPage(next - 1)} />}
        </div>
      </div>

      {selected && (
        <JobModal job={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
