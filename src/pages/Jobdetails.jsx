import { useEffect, useState } from "react";
import { confirmAction } from "../components/AppFeedback.jsx";
import TechnicianInspection from "./TechnicianInspection.jsx";
import "./Jobdetails.css";

/* ---------- data ---------- */
const JOB = {
  id: "AC-1042",
  title: "Suspension Inspection",
  vehicle: {
    name: "Hyundai Creta",
    plate: "TS08AB1234",
    spec: "2022 • Petrol",
    km: "90,000 km",
  },
  customer: { name: "Abhimanyu", phone: "+91 98765 43210" },
  concern:
    "Hearing noise from front suspension on rough roads. Please check and advise.",
};

const TABS = [
  "Overview",
  "Inspection Checklist",
  "Repair Tasks",
  "Parts",
  "Notes",
  "Customer",
];

const JOB_INFO = [
  ["wrench", "Service Type", "Suspension inspection"],
  ["calendar", "Scheduled Time", "28 Oct 2026, 09:00 AM"],
  ["user", "Assigned By", "Manager"],
  ["flag", "Priority", "Normal"],
];

// weights add up to 100, so ticking steps moves the progress bar
const STEPS = [
  { id: "initial", label: "Initial inspection", weight: 30 },
  { id: "components", label: "Check suspension components", weight: 30 },
  { id: "measure", label: "Record measurements", weight: 20 },
  { id: "findings", label: "Generate findings", weight: 20 },
];
const START_DONE = { initial: true, components: true };

const HISTORY = [
  { date: "12 Jul 2026", service: "General service", cost: "₹4,200" },
  { date: "03 Feb 2026", service: "Brake pad replacement", cost: "₹3,800" },
  { date: "21 Sep 2025", service: "Wheel alignment", cost: "₹1,200" },
];

// the three editable tabs share one component and differ only by this config
const LISTS = {
  "Repair Tasks": {
    key: "tasks",
    toggle: true,
    empty: "No repair tasks yet.",
    fields: [{ name: "text", placeholder: "Add a repair task" }],
    format: (i) => i.text,
  },
  Parts: {
    key: "parts",
    empty: "No parts requested yet.",
    fields: [
      { name: "text", placeholder: "Part name" },
      {
        name: "qty",
        placeholder: "Qty",
        type: "number",
        min: 1,
        initial: 1,
        narrow: true,
      },
    ],
    format: (i) => `${i.text} × ${i.qty || 1}`,
  },
  Notes: {
    key: "notes",
    showTime: true,
    empty: "No notes yet.",
    fields: [{ name: "text", placeholder: "Write a note" }],
    format: (i) => i.text,
  },
};

const STATUS_CLASS = {
  "In Progress": "progress",
  Paused: "paused",
  Completed: "done",
};

const ICONS = {
  wrench:
    "M14.7 6.3a4 4 0 0 0-5 5L4 17l3 3 5.7-5.7a4 4 0 0 0 5-5l-2.4 2.4-2.3-.7-.7-2.3z",
  calendar:
    "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4",
  user: "M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c1-4 4-6 8-6s7 2 8 6",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  history: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 8v4l3 2",
  check: "M5 12l4 4 10-10",
  phone:
    "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
};

/* ---------- helpers ---------- */
// useState that also keeps its value in localStorage, so the job survives a refresh
function useStored(name, initial) {
  const key = `job:${JOB.id}:${name}`;
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable: keep working in memory */
    }
  }, [key, value]);
  return [value, setValue];
}

// Work Progress checklist look, applied inline so no other stylesheet can override it
const stepButton = (enabled) => ({
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: 0,
  border: 0,
  background: "none",
  boxShadow: "none",
  font: "inherit",
  fontSize: 14,
  color: "inherit",
  textAlign: "left",
  opacity: 1,
  cursor: enabled ? "pointer" : "not-allowed",
});

const stepCircle = (on) => ({
  display: "grid",
  placeItems: "center",
  width: 18,
  height: 18,
  flex: "none",
  borderRadius: "50%",
  border: `2px solid ${on ? "#16a34a" : "#cbd5e1"}`,
  background: on ? "#16a34a" : "transparent",
  color: "#fff",
});

const Icon = ({ name, size = 18 }) => (
  <svg
    className="td-icon"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={ICONS[name]} />
  </svg>
);

const Card = ({ title, className = "", children }) => (
  <section className={`jd-card ${className}`}>
    {title && <h2>{title}</h2>}
    {children}
  </section>
);

const CarPicture = () => (
  <svg
    className="jd-car"
    viewBox="0 0 160 90"
    role="img"
    aria-label="Hyundai Creta"
  >
    <path
      d="M14 62c0-8 3-13 10-15l14-4 14-14c3-3 6-4 10-4h32c6 0 10 2 14 6l11 12 15 3c7 2 10 6 10 12v8c0 3-2 5-5 5H19c-3 0-5-2-5-5z"
      fill="#f5f6f8"
      stroke="#c9ccd3"
      strokeWidth="1.5"
    />
    <path d="M52 44l10-11c2-2 4-3 7-3h27c3 0 5 1 7 3l9 11z" fill="#9aa4b5" />
    <path d="M82 31v13" stroke="#f5f6f8" strokeWidth="2" />
    <circle cx="42" cy="68" r="11" fill="#1d1f24" />
    <circle cx="42" cy="68" r="5" fill="#c9ccd3" />
    <circle cx="124" cy="68" r="11" fill="#1d1f24" />
    <circle cx="124" cy="68" r="5" fill="#c9ccd3" />
  </svg>
);

const CustomerCard = ({ action }) => (
  <Card title="Customer Information">
    <div className="jd-customer">
      <span className="jd-avatar">
        <Icon name="user" size={22} />
      </span>
      <div>
        <strong>{JOB.customer.name}</strong>
        <span>{JOB.customer.phone}</span>
        {action}
      </div>
    </div>
  </Card>
);

/* ---------- tab content ---------- */
function Overview({ done, toggleStep, progress, status, onHistory }) {
  const editable = status === "In Progress";

  return (
    <div className="jd-grid">
      <div className="jd-col">
        <Card title="Vehicle Information">
          <div className="jd-vehicle">
            <CarPicture />
            <div>
              <strong>{JOB.vehicle.name}</strong>
              <span>{JOB.vehicle.plate}</span>
              <span>{JOB.vehicle.spec}</span>
              <span>{JOB.vehicle.km}</span>
            </div>
          </div>
        </Card>

        <CustomerCard
          action={
            <button className="btn-ghost small" onClick={onHistory}>
              <Icon name="history" size={14} /> View History
            </button>
          }
        />

        <Card title="Customer Concern">
          <p className="jd-concern">“{JOB.concern}”</p>
        </Card>
      </div>

      <div className="jd-col">
        <Card title="Job Information">
          <dl className="jd-info">
            {JOB_INFO.map(([icon, label, value]) => (
              <div key={label}>
                <dt>
                  <Icon name={icon} /> {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card title="Work Progress">
          <div className="jd-bar">
            <div
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i style={{ width: `${progress}%` }} />
            </div>
            <b>{progress}%</b>
          </div>
          <ul className="jd-steps">
            {STEPS.map(({ id, label }) => (
              <li key={id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={!!done[id]}
                  style={stepButton(editable)}
                  disabled={!editable}
                  onClick={() => toggleStep(id)}
                >
                  <span style={stepCircle(!!done[id])}>
                    {done[id] && <Icon name="check" size={12} />}
                  </span>
                  {label}
                </button>
              </li>
            ))}
          </ul>
          {!editable && (
            <p className="jd-hint">
              Job is {status.toLowerCase()}. Resume it to update the steps.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

function ListPanel({ config }) {
  const [items, setItems] = useStored(config.key, []);
  const blank = Object.fromEntries(
    config.fields.map((f) => [f.name, f.initial ?? ""]),
  );
  const [draft, setDraft] = useState(blank);

  const add = (event) => {
    event.preventDefault();
    const text = draft.text.trim();
    if (!text) return;
    const at = new Date().toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });
    setItems((prev) => [
      { id: Date.now(), ...draft, text, done: false, at },
      ...prev,
    ]);
    setDraft(blank);
  };
  const patch = (id, change) =>
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...change } : i)),
    );
  const remove = (id) => setItems((prev) => prev.filter((i) => i.id !== id));

  return (
    <Card className="jd-narrow">
      <form className="jd-add" onSubmit={add}>
        {config.fields.map((f) => (
          <input
            key={f.name}
            className={f.narrow ? "narrow" : ""}
            type={f.type || "text"}
            min={f.min}
            placeholder={f.placeholder}
            aria-label={f.placeholder}
            value={draft[f.name]}
            onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
          />
        ))}
        <button type="submit" className="btn-red">
          Add
        </button>
      </form>

      {items.length ? (
        <ul className="jd-list">
          {items.map((item) => (
            <li key={item.id} className={item.done ? "done" : ""}>
              {config.toggle && (
                <input
                  type="checkbox"
                  checked={item.done}
                  aria-label={`Mark "${item.text}" done`}
                  onChange={() => patch(item.id, { done: !item.done })}
                />
              )}
              <span>
                {config.format(item)}
                {config.showTime && <small>{item.at}</small>}
              </span>
              <button
                type="button"
                className="jd-x"
                aria-label={`Remove ${item.text}`}
                onClick={() => remove(item.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="jd-empty">{config.empty}</p>
      )}
    </Card>
  );
}

function CustomerTab() {
  return (
    <div className="jd-grid">
      <CustomerCard
        action={
          <a
            className="btn-ghost small"
            href={`tel:${JOB.customer.phone.replace(/\s/g, "")}`}
          >
            <Icon name="phone" size={14} /> Call customer
          </a>
        }
      />
      <Card title="Service History">
        <ul className="jd-list plain">
          {HISTORY.map((h) => (
            <li key={h.date}>
              <span>
                {h.service}
                <small>{h.date}</small>
              </span>
              <b>{h.cost}</b>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* ---------- page content ---------- */
export default function JobDetails() {
  const [tab, setTab] = useState(TABS[0]);
  const [status, setStatus] = useStored("status", "In Progress");
  const [done, setDone] = useStored("steps", START_DONE);

  const progress = STEPS.reduce(
    (sum, s) => sum + (done[s.id] ? s.weight : 0),
    0,
  );
  const finished = status === "Completed";

  const toggleStep = (id) => setDone((prev) => ({ ...prev, [id]: !prev[id] }));
  const complete = async () => {
    if (!(await confirmAction("Mark this job as completed?", { confirmLabel: "Complete job" }))) return;
    setDone(Object.fromEntries(STEPS.map((s) => [s.id, true])));
    setStatus("Completed");
  };

  return (
    <div className="jd-page">
      <div className="jd-head">
        <div>
          <h1>
            Job #{JOB.id}{" "}
            <span className={`jd-pill ${STATUS_CLASS[status]}`}>{status}</span>
          </h1>
          <p>
            {JOB.title} <span>•</span> {JOB.vehicle.name} <span>•</span>{" "}
            {JOB.vehicle.plate}
          </p>
        </div>
        <div className="jd-actions">
          <button
            className="btn-ghost"
            disabled={finished}
            onClick={() =>
              setStatus(status === "Paused" ? "In Progress" : "Paused")
            }
          >
            {status === "Paused" ? "Resume Job" : "Pause Job"}
          </button>
          {finished ? (
            <button
              className="btn-ghost"
              onClick={() => setStatus("In Progress")}
            >
              Reopen Job
            </button>
          ) : (
            <button className="btn-red" onClick={complete}>
              Complete Job
            </button>
          )}
        </div>
      </div>

      <div className="jd-tabs" role="tablist">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            className={tab === name ? "active" : ""}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <Overview
          done={done}
          toggleStep={toggleStep}
          progress={progress}
          status={status}
          onHistory={() => setTab("Customer")}
        />
      )}
      {tab === "Inspection Checklist" && <TechnicianInspection />}
      {LISTS[tab] && <ListPanel key={tab} config={LISTS[tab]} />}
      {tab === "Customer" && <CustomerTab />}
    </div>
  );
}
