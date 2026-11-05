import { useEffect, useMemo, useRef, useState } from "react";
import "./JobHistory.css";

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

const JOBS = [
  {
    id: "AC-1038",
    vehicle: "Honda City",
    service: "Brake service",
    completedOn: "2026-10-26",
    status: "Completed",
  },
  {
    id: "AC-1033",
    vehicle: "Tata Nexon",
    service: "Tyre replacement",
    completedOn: "2026-10-25",
    status: "Completed",
  },
  {
    id: "AC-1029",
    vehicle: "Hyundai i20",
    service: "General service",
    completedOn: "2026-10-24",
    status: "Completed",
  },
  {
    id: "AC-1025",
    vehicle: "Kia Seltos",
    service: "Battery replacement",
    completedOn: "2026-10-22",
    status: "Completed",
  },
  {
    id: "AC-1021",
    vehicle: "Mahindra XUV700",
    service: "Diagnostics",
    completedOn: "2026-10-20",
    status: "Completed",
  },
];

// One definition drives the table header, the table cells and the details popup.
const COLUMNS = [
  { key: "id", label: "Job #" },
  { key: "vehicle", label: "Vehicle" },
  { key: "service", label: "Service" },
  { key: "completedOn", label: "Completed On", render: fmt },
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
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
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
        {icon && <Icon name={icon} />}
        {label}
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

export default function JobHistory({ data = JOBS }) {
  const [range, setRange] = useState({ from: "2026-10-01", to: "2026-10-28" });
  const [status, setStatus] = useState("All Status");
  const [selected, setSelected] = useState(null);

  const statuses = useMemo(
    () => ["All Status", ...new Set(data.map((j) => j.status))],
    [data],
  );
  const rows = useMemo(
    () =>
      data.filter(
        (j) =>
          (!range.from || j.completedOn >= range.from) &&
          (!range.to || j.completedOn <= range.to) &&
          (status === "All Status" || j.status === status),
      ),
    [data, range, status],
  );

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
                    <input
                      type="date"
                      value={range[key]}
                      onChange={(e) =>
                        setRange({ ...range, [key]: e.target.value })
                      }
                    />
                  </label>
                ))
              }
            </FilterPill>

            <FilterPill label={status}>
              {(close) =>
                statuses.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`jh-option ${s === status ? "on" : ""}`}
                    onClick={() => {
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
          <table>
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td className="jh-empty" colSpan={COLUMNS.length + 1}>
                    No jobs match these filters.
                  </td>
                </tr>
              )}
              {rows.map((job) => (
                <tr key={job.id}>
                  {COLUMNS.map(({ key, render = (v) => v }) => (
                    <td key={key}>{render(job[key])}</td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="jh-view"
                      onClick={() => setSelected(job)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <JobModal job={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
