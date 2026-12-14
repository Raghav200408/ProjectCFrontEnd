import { CalendarInput } from "../components/portal/PortalUi.jsx";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaCheckDouble, FaChevronLeft, FaChevronRight, FaExclamationTriangle, FaUndo } from "react-icons/fa";
import AssignTechnicianModal from "../components/AssignTechnicianModal.jsx";
import AttendanceSummary from "../components/AttendanceSummary.jsx";
import {
  HALF_LABELS,
  attendanceIndex,
  attendanceLabel,
  clearAttendance,
  getAttendanceJobs,
  getAttendanceSheet,
  markAllPresent,
  markAttendance,
} from "../services/attendanceService.js";
import { useSessionUser } from "../services/session.js";
import { addDaysIso, formatIsoDate, localToday } from "../utils/bookingDates.js";
import "../styles/ManagerAttendance.css";

const STATUSES = [
  { value: "present", label: "Present", short: "P" },
  { value: "absent", label: "Absent", short: "A" },
  { value: "half_day", label: "Half day", short: "H" },
];
const SHORT = Object.fromEntries(STATUSES.map((status) => [status.value, status.short]));

const monthRange = (iso) => {
  const [year, month] = iso.split("-").map(Number);
  const last = new Date(year, month, 0).getDate();
  const pad = (value) => String(value).padStart(2, "0");
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(last)}` };
};
const monthTitle = (iso) => new Date(`${iso}T00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const key = (profileId, iso) => `${profileId}|${iso}`;

/** Jobs of an absent (or half-day) technician, each with a Reassign button. */
function JobsToReassign({ jobs, technician, onReassign }) {
  if (!jobs) return <p className="attendance-jobs-note" role="status">Loading jobs…</p>;
  if (jobs.error) return <p className="attendance-jobs-note" role="alert">{jobs.error}</p>;
  if (jobs.length === 0) return <p className="attendance-jobs-note is-ok">No open jobs on this day. Nothing to reassign.</p>;
  return (
    <ul className="attendance-jobs">
      {jobs.map((job) => (
        <li key={job.assignmentId}>
          <span className="attendance-job-time">{job.preferredTime || "—"}</span>
          <span className="attendance-job-main">
            <strong>{job.vehicle || job.bookingReference}</strong>
            <small>{job.bookingReference}{job.serviceName ? ` · ${job.serviceName}` : ""}{job.customerName ? ` · ${job.customerName}` : ""}</small>
          </span>
          <span className="attendance-job-status">{job.assignmentStatus?.replaceAll("_", " ")}</span>
          <button type="button" className="attendance-reassign" onClick={() => onReassign(job, technician)}>Reassign</button>
        </li>
      ))}
    </ul>
  );
}

function ManagerAttendance() {
  const user = useSessionUser();
  const [params, setParams] = useSearchParams();
  const today = localToday();
  const requested = params.get("date");
  const day = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) && requested <= today ? requested : today;
  const { from, to } = monthRange(day);
  const view = params.get("view") === "summary" ? "summary" : "daily";
  const setView = (next) => {
    const nextParams = new URLSearchParams(params);
    if (next === "summary") nextParams.set("view", "summary"); else nextParams.delete("view");
    setParams(nextParams);
  };

  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState({}); // profileId → true
  const [rowError, setRowError] = useState({}); // profileId → message
  const [notes, setNotes] = useState({}); // profileId → draft note for this day
  const [jobs, setJobs] = useState({}); // "profileId|date" → list | { error } | null (loading)
  const [openJobs, setOpenJobs] = useState({}); // "profileId|date" → true
  const [bulk, setBulk] = useState({ busy: false, message: "" });
  const [reassigning, setReassigning] = useState(null); // { job, technician }

  useEffect(() => {
    let cancelled = false;
    getAttendanceSheet(from, to)
      .then((result) => { if (!cancelled) { setSheet(result); setError(""); } })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load attendance."); });
    return () => { cancelled = true; };
  }, [from, to, attempt]);

  const loaded = sheet?.from === from ? sheet : null;
  const records = useMemo(() => attendanceIndex(loaded?.records), [loaded]);
  const closed = useMemo(() => new Map((loaded?.closedDays ?? []).map((item) => [item.date, item.reason])), [loaded]);
  const technicians = loaded?.technicians ?? [];
  const closedReason = closed.get(day);
  const dayRecords = technicians.map((technician) => records.get(key(technician.profileId, day)));
  const counts = {
    present: dayRecords.filter((record) => record?.status === "present").length,
    absent: dayRecords.filter((record) => record?.status === "absent").length,
    half_day: dayRecords.filter((record) => record?.status === "half_day").length,
    none: dayRecords.filter((record) => !record).length,
  };

  const goTo = (iso) => {
    const next = new URLSearchParams(params);
    if (iso === today) next.delete("date"); else next.set("date", iso);
    setParams(next);
    setNotes({});
    setRowError({});
    setBulk({ busy: false, message: "" });
  };

  const putRecord = (record, profileId) => {
    setSheet((current) => {
      const others = current.records.filter((item) => !(item.technicianProfileId === profileId && item.date === day));
      return { ...current, records: record ? [...others, record] : others };
    });
  };

  const loadJobs = async (profileId, iso = day) => {
    const id = key(profileId, iso);
    setJobs((state) => ({ ...state, [id]: null }));
    try {
      const list = await getAttendanceJobs(profileId, iso);
      setJobs((state) => ({ ...state, [id]: list }));
      setSheet((current) => ({
        ...current,
        records: current.records.map((record) =>
          record.technicianProfileId === profileId && record.date === iso ? { ...record, openJobs: list.length } : record),
      }));
    } catch (failure) {
      setJobs((state) => ({ ...state, [id]: { error: failure.message || "Unable to load the jobs." } }));
    }
  };

  const save = async (technician, changes) => {
    const profileId = technician.profileId;
    const current = records.get(key(profileId, day));
    const status = changes.status ?? current?.status;
    if (!status) return;
    const half = changes.half ?? current?.half ?? "first_half";
    const note = changes.note ?? notes[profileId] ?? current?.note ?? "";
    setSaving((state) => ({ ...state, [profileId]: true }));
    setRowError((state) => ({ ...state, [profileId]: "" }));
    try {
      const result = await markAttendance(profileId, day, { status, half, note });
      putRecord(result.record, profileId);
      const id = key(profileId, day);
      if (result.record.status === "present") {
        setOpenJobs((state) => ({ ...state, [id]: false }));
      } else {
        setJobs((state) => ({ ...state, [id]: result.jobs }));
        // Absent with jobs: show them at once, so the manager can reassign.
        if (result.jobs.length) setOpenJobs((state) => ({ ...state, [id]: true }));
      }
    } catch (failure) {
      setRowError((state) => ({ ...state, [profileId]: failure.message || "Unable to save." }));
    } finally {
      setSaving((state) => ({ ...state, [profileId]: false }));
    }
  };

  const clear = async (technician) => {
    const profileId = technician.profileId;
    setSaving((state) => ({ ...state, [profileId]: true }));
    try {
      await clearAttendance(profileId, day);
      putRecord(null, profileId);
      setNotes((state) => ({ ...state, [profileId]: undefined }));
      setOpenJobs((state) => ({ ...state, [key(profileId, day)]: false }));
    } catch (failure) {
      setRowError((state) => ({ ...state, [profileId]: failure.message || "Unable to clear." }));
    } finally {
      setSaving((state) => ({ ...state, [profileId]: false }));
    }
  };

  const allPresent = async () => {
    setBulk({ busy: true, message: "" });
    try {
      const result = await markAllPresent(day);
      setBulk({ busy: false, message: result.marked
        ? `${result.marked} ${result.marked === 1 ? "technician is" : "technicians are"} marked present. Change the others one by one.`
        : "All technicians already have a mark for this day." });
      setAttempt((value) => value + 1);
    } catch (failure) {
      setBulk({ busy: false, message: failure.message || "Unable to mark all present." });
    }
  };

  const toggleJobs = (profileId) => {
    const id = key(profileId, day);
    const show = !openJobs[id];
    setOpenJobs((state) => ({ ...state, [id]: show }));
    if (show && jobs[id] === undefined) loadJobs(profileId);
  };

  // Month grid: weeks start on Monday, like the Schedule page.
  const monthDays = [];
  for (let iso = from; iso <= to; iso = addDaysIso(iso, 1)) monthDays.push(iso);

  return (
    <section className="attendance-page" aria-labelledby="attendance-heading">
      <div className="attendance-header">
        <div className="form-heading">
          <h2 id="attendance-heading">Attendance</h2>
          <p>Mark each technician for each working day. You can mark today and past days. Sundays and holidays have no attendance.</p>
        </div>
        <div className="attendance-tabs" role="tablist" aria-label="Attendance view">
          <button type="button" role="tab" aria-selected={view === "daily"} onClick={() => setView("daily")}>Daily</button>
          <button type="button" role="tab" aria-selected={view === "summary"} onClick={() => setView("summary")}>Summary</button>
        </div>
      </div>

      {view === "summary" ? <AttendanceSummary onOpenDay={() => setView("daily")} /> : <>

      <div className="attendance-card">
        <div className="attendance-toolbar">
          <div className="attendance-nav">
            <button type="button" aria-label="Previous day" onClick={() => goTo(addDaysIso(day, -1))}><FaChevronLeft aria-hidden="true" /></button>
            <label className="attendance-date">
              <span className="sr-only-attendance">Day</span>
              <CalendarInput max={today} value={day} onChange={(event) => event.target.value && goTo(event.target.value)} />
            </label>
            <button type="button" aria-label="Next day" disabled={day >= today} onClick={() => goTo(addDaysIso(day, 1))}><FaChevronRight aria-hidden="true" /></button>
            {day !== today && <button type="button" className="attendance-today" onClick={() => goTo(today)}>Today</button>}
          </div>
          <strong className="attendance-day-title">{formatIsoDate(day)}</strong>
          <button type="button" className="attendance-all" disabled={!loaded || Boolean(closedReason) || bulk.busy || counts.none === 0}
            onClick={allPresent} title="Marks only technicians with no mark">
            <FaCheckDouble aria-hidden="true" /> {bulk.busy ? "Marking…" : `Mark all present${counts.none ? ` (${counts.none})` : ""}`}
          </button>
        </div>

        {loaded && !closedReason && (
          <div className="attendance-counts" aria-label="Totals for this day">
            <span className="is-present"><b>{counts.present}</b> Present</span>
            <span className="is-absent"><b>{counts.absent}</b> Absent</span>
            <span className="is-half"><b>{counts.half_day}</b> Half day</span>
            <span className="is-none"><b>{counts.none}</b> Not marked</span>
          </div>
        )}
        {bulk.message && <p className="attendance-message" role="status">{bulk.message}</p>}

        {error ? (
          <div className="attendance-feedback" role="alert"><p>{error}</p>
            <button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Try again</button></div>
        ) : !loaded ? (
          <p className="attendance-feedback" role="status">Loading attendance…</p>
        ) : closedReason ? (
          <p className="attendance-closed" role="status">The workshop is closed on this day ({closedReason}). There is no attendance to mark.</p>
        ) : technicians.length === 0 ? (
          <p className="attendance-feedback">No active technicians.</p>
        ) : (
          <ul className="attendance-list">
            {technicians.map((technician) => {
              const profileId = technician.profileId;
              const record = records.get(key(profileId, day));
              const id = key(profileId, day);
              const busy = Boolean(saving[profileId]);
              const needsCover = record && record.status !== "present";
              const noteValue = notes[profileId] ?? record?.note ?? "";
              return (
                <li key={profileId} className={`attendance-row is-${record?.status ?? "none"}`}>
                  <div className="attendance-person">
                    <strong>{technician.name || technician.employeeCode}</strong>
                    <small>{technician.employeeCode}{technician.specialization ? ` · ${technician.specialization}` : ""}</small>
                  </div>
                  <fieldset className="attendance-choice" disabled={busy}>
                    <legend className="sr-only-attendance">Attendance for {technician.name}</legend>
                    {STATUSES.map((status) => (
                      <label key={status.value} className={`attendance-option is-${status.value}`}>
                        <input type="radio" name={`attendance-${profileId}`} value={status.value}
                          checked={record?.status === status.value}
                          onChange={() => save(technician, { status: status.value })} />
                        <span>{status.label}</span>
                      </label>
                    ))}
                  </fieldset>
                  <div className="attendance-extra">
                    {record?.status === "half_day" && (
                      <label className="attendance-half">
                        <span className="sr-only-attendance">Which half</span>
                        <select value={record.half ?? "first_half"} disabled={busy}
                          onChange={(event) => save(technician, { half: event.target.value })}>
                          {Object.entries(HALF_LABELS).map(([value, label]) => <option key={value} value={value}>{label} · works {value === "first_half" ? "afternoon" : "morning"}</option>)}
                        </select>
                      </label>
                    )}
                    {record && (
                      <input className="attendance-note" type="text" maxLength={200} placeholder="Note (optional)"
                        aria-label={`Note for ${technician.name}`} value={noteValue} disabled={busy}
                        onChange={(event) => setNotes((state) => ({ ...state, [profileId]: event.target.value }))}
                        onBlur={() => { if ((notes[profileId] ?? record.note ?? "") !== (record.note ?? "")) save(technician, { note: notes[profileId] }); }} />
                    )}
                  </div>
                  <div className="attendance-actions">
                    {busy && <span className="attendance-saving" role="status">Saving…</span>}
                    {needsCover && (
                      <button type="button" className={`attendance-jobs-toggle${record.openJobs ? " is-warning" : ""}`}
                        aria-expanded={Boolean(openJobs[id])} onClick={() => toggleJobs(profileId)}>
                        {record.openJobs ? <><FaExclamationTriangle aria-hidden="true" /> {record.openJobs} {record.openJobs === 1 ? "job" : "jobs"} to reassign</> : "No jobs"}
                      </button>
                    )}
                    {record && !busy && (
                      <button type="button" className="attendance-clear" onClick={() => clear(technician)} aria-label={`Clear mark for ${technician.name}`} title="Clear mark">
                        <FaUndo aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {rowError[profileId] && <p className="attendance-row-error" role="alert">{rowError[profileId]}</p>}
                  {needsCover && openJobs[id] && (
                    <div className="attendance-cover">
                      <p>
                        {record.status === "absent"
                          ? <><strong>{technician.name}</strong> is absent. Give these jobs to another technician.</>
                          : <><strong>{technician.name}</strong> is on half day ({HALF_LABELS[record.half]?.toLowerCase()}). Reassign the jobs in that half of the day.</>}
                      </p>
                      <JobsToReassign jobs={jobs[id]} technician={technician}
                        onReassign={(job, person) => setReassigning({ job, technician: person })} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {loaded && technicians.length > 0 && (
        <div className="attendance-card">
          <div className="attendance-month-head">
            <h3>{monthTitle(from)}</h3>
            <div className="attendance-legend" aria-hidden="true">
              <span className="cell is-present">P</span> Present
              <span className="cell is-absent">A</span> Absent
              <span className="cell is-half_day">H</span> Half day
              <span className="cell is-none">·</span> Not marked
              <span className="cell is-closed" /> Closed
            </div>
          </div>
          <div className="attendance-month-scroll">
            <table className="attendance-month">
              <caption className="sr-only-attendance">Attendance for {monthTitle(from)}. Select a day to change it.</caption>
              <thead>
                <tr>
                  <th scope="col">Technician</th>
                  {monthDays.map((iso) => (
                    <th key={iso} scope="col" className={`${iso === day ? "is-selected" : ""}${closed.has(iso) ? " is-closed" : ""}`}
                      title={closed.get(iso) ?? formatIsoDate(iso)}>
                      <small>{new Date(`${iso}T00:00`).toLocaleDateString("en-IN", { weekday: "narrow" })}</small>
                      {Number(iso.slice(8))}
                    </th>
                  ))}
                  <th scope="col" title="Present + half of half days">Days</th>
                </tr>
              </thead>
              <tbody>
                {technicians.map((technician) => {
                  let worked = 0;
                  return (
                    <tr key={technician.profileId}>
                      <th scope="row">{technician.name || technician.employeeCode}</th>
                      {monthDays.map((iso) => {
                        const record = records.get(key(technician.profileId, iso));
                        if (record?.status === "present") worked += 1;
                        if (record?.status === "half_day") worked += 0.5;
                        const isClosed = closed.has(iso);
                        const future = iso > today;
                        const state = isClosed ? "closed" : record?.status ?? (future ? "future" : "none");
                        const label = `${technician.name}, ${formatIsoDate(iso)}: ${isClosed ? closed.get(iso) : future ? "future day" : attendanceLabel(record)}`;
                        return (
                          <td key={iso} className={iso === day ? "is-selected" : undefined}>
                            {isClosed || future ? (
                              <span className={`cell is-${state}`} title={label} aria-label={label} />
                            ) : (
                              <button type="button" className={`cell is-${state}${record?.openJobs ? " has-jobs" : ""}`}
                                title={label + (record?.openJobs ? ` · ${record.openJobs} open jobs` : "")} aria-label={label}
                                onClick={() => goTo(iso)}>
                                {record ? SHORT[record.status] : "·"}
                              </button>
                            )}
                          </td>
                        );
                      })}
                      <td className="attendance-total">{worked}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="attendance-month-note">A red dot means the technician was absent or on half day and still had open jobs. Select the day to reassign them.</p>
        </div>
      )}

      </>}

      {reassigning && (
        <AssignTechnicianModal
          reassign
          managerUserId={user.userId ?? user.id}
          booking={{
            id: reassigning.job.bookingId,
            bookingReference: reassigning.job.bookingReference,
            preferredDate: reassigning.job.date,
            currentTechnicians: [{ profileId: reassigning.technician.profileId, name: reassigning.technician.name }],
          }}
          onClose={() => setReassigning(null)}
          onAssigned={() => {
            const profileId = reassigning.technician.profileId;
            setReassigning(null);
            loadJobs(profileId);
          }}
        />
      )}
    </section>
  );
}

export default ManagerAttendance;
