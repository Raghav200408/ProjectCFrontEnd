import { CalendarInput } from "../components/portal/PortalUi.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FaChevronLeft,
  FaChevronRight,
  FaExclamationTriangle,
  FaSyncAlt,
} from "react-icons/fa";
import BookingDetailsModal from "../components/BookingDetailsModal.jsx";
import { getTechnicianSchedule } from "../services/technicianService.js";
import { attendanceIndex, attendanceLabel, getAttendanceSheet } from "../services/attendanceService.js";
import {
  TIGHT_GAP_MINUTES,
  WORK_END_HOUR,
  addDays,
  assignLanes,
  formatClock,
  formatDuration,
  formatHour,
  hourRange,
  markConflicts,
  showsPlanGhost,
  parseIsoDate,
  startOfWeek,
  statusGroup,
  toIsoDate,
  withMinutes,
} from "../utils/schedule.js";
import "../styles/Bookings.css";
import "../styles/TechnicianSchedule.css";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOUR_PX = 64;
const LANE_PX = 50;
const availabilityLabel = (status) =>
  ({ available: "Available", unavailable: "Unavailable", on_leave: "On leave" })[status] ?? "Unknown";
const statusLabel = (status) => (status ? status.replaceAll("_", " ") : "unassigned");
const shortDate = (date) =>
  date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
const longDate = (date) =>
  date.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });

/** Current time, updated each minute, for the "now" line. It does not fetch anything. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Jobs of one technician grouped by day, with overlap and tight-gap flags. */
function prepareJobs(jobs, now) {
  const byDay = new Map();
  for (const job of jobs.map((item) => withMinutes(item, now))) {
    if (!byDay.has(job.day)) byDay.set(job.day, []);
    byDay.get(job.day).push(job);
  }
  for (const [day, list] of byDay) byDay.set(day, markConflicts(list));
  return byDay;
}

/** "12:00 – 12:45 PM" (one AM/PM when both times share it). */
function timeRange(startMin, endMin) {
  const start = formatClock(startMin);
  const end = formatClock(endMin);
  return start.slice(-2) === end.slice(-2) ? `${start.slice(0, -3)} – ${end}` : `${start} – ${end}`;
}

/** Last part of "BK-20261202135625-576976" → "#576976". The full reference stays in the tooltip. */
const shortReference = (reference) => (reference ? `#${String(reference).split("-").pop()}` : "");

/**
 * Text lines that fit the block height, so no line is cut in half:
 * xs = 1 line, sm = 2 lines, md = 3 lines, lg = 4 lines.
 */
const blockSize = (heightPx) => (heightPx < 40 ? "xs" : heightPx < 70 ? "sm" : heightPx < 110 ? "md" : "lg");

/** Short state tag on the block, and its colour class. */
function stateTag(job) {
  if (job.runningLate) return ["Late", "late"];
  if (job.notStarted) return ["Not started", "late"];
  if (job.assignmentStatus === "paused") return ["Paused", "paused"];
  if (job.timeSource === "running") return ["Running", "running"];
  if (job.timeSource === "not_recorded") return ["No times", "muted"];
  return null;
}

function JobBlock({ job, style, size = "md", unassigned = false, onOpen }) {
  const running = job.timeSource === "running";
  const time = running
    ? `${formatClock(job.startMin)} – now`
    : timeRange(job.startMin, job.endMin)
      + (job.timeSource === "actual" ? " · actual" : job.durationEstimated ? " (est.)" : "");
  const title = job.vehicle || job.serviceName || job.bookingReference;
  const tag = stateTag(job);
  const plan = job.planStartMin != null ? timeRange(job.planStartMin, job.planEndMin) : null;
  const notes = [
    job.timeSource === "actual" && plan && `Planned ${plan}`,
    running && plan && `Planned ${plan}`,
    running && `Started ${formatClock(job.startMin)}`,
    job.runningLate && `Running late by ${formatDuration(job.endMin - (job.startMin + job.plannedMinutes))}`,
    job.notStarted && "Not started: the planned start was more than 15 min ago",
    job.timeSource === "not_recorded" && "Recorded start or finish time cannot be used: the plan is shown",
    job.overlap && "Overlaps another job",
    job.tight && `Less than ${TIGHT_GAP_MINUTES} min to the next or previous job`,
    job.timeUnknown && `Time "${job.preferredTime}" not clear: shown at 9:00 AM`,
    job.durationEstimated && "Some services have no estimated time: 60 min used",
  ].filter(Boolean);
  const classes = [
    "schedule-job",
    `schedule-job--${size}`,
    unassigned ? "schedule-job--unassigned" : `schedule-job--${statusGroup(job.assignmentStatus)}`,
    job.assignmentStatus === "paused" && "schedule-job--paused",
    (job.runningLate || job.notStarted) && "schedule-job--late",
    job.timeSource === "not_recorded" && "schedule-job--norecord",
    job.overlap && "schedule-job--overlap",
    !job.overlap && job.tight && "schedule-job--tight",
  ].filter(Boolean).join(" ");
  const label = [
    job.bookingReference,
    running ? `${formatClock(job.startMin)} to now` : timeRange(job.startMin, job.endMin),
    job.vehicle,
    job.registrationNumber,
    job.serviceName,
    unassigned ? "No technician" : statusLabel(job.assignmentStatus),
    ...notes,
  ].filter(Boolean).join(" · ");
  const warn = (job.overlap || job.timeUnknown) && <FaExclamationTriangle className="schedule-job-warn" aria-hidden="true" />;
  const tagEl = tag && <small className={`schedule-job-tag schedule-job-tag--${tag[1]}`}>{tag[0]}</small>;

  return (
    <button type="button" className={classes} style={style} title={label} aria-label={`Open booking: ${label}`}
      onClick={() => onOpen(job.bookingId)}>
      {size === "xs" ? (
        <span className="schedule-job-line">{warn}<b>{formatClock(job.startMin)}</b> {title}</span>
      ) : (
        <>
          <span className="schedule-job-line schedule-job-title">
            {warn}<b>{title}</b>
            {tagEl ?? (size === "lg" && <small className="schedule-job-ref">{shortReference(job.bookingReference)}</small>)}
          </span>
          <span className="schedule-job-line schedule-job-time">{time}</span>
          {(size === "md" || size === "lg") && job.serviceName && job.serviceName !== title && (
            <span className="schedule-job-line schedule-job-service">{job.serviceName}</span>
          )}
          {size === "lg" && (
            <span className="schedule-job-line schedule-job-service">
              {plan && job.timeSource !== "planned" ? `Plan ${plan}` : job.registrationNumber}
            </span>
          )}
        </>
      )}
    </button>
  );
}

function Legend() {
  return (
    <ul className="schedule-legend" aria-label="Legend">
      <li><i className="schedule-swatch schedule-job--assigned" />Assigned</li>
      <li><i className="schedule-swatch schedule-job--progress" />In progress</li>
      <li><i className="schedule-swatch schedule-job--done" />Completed</li>
      <li><i className="schedule-swatch schedule-swatch--overlap" />Overlap</li>
      <li><i className="schedule-swatch schedule-swatch--tight" />Less than {TIGHT_GAP_MINUTES} min gap</li>
      <li><i className="schedule-swatch schedule-swatch--late" />Late / not started</li>
      <li><i className="schedule-swatch schedule-swatch--ghost" />Planned time (when real time differs)</li>
      <li><i className="schedule-swatch schedule-job--unassigned" />No technician</li>
      <li><i className="schedule-swatch schedule-swatch--closed" />Closed</li>
    </ul>
  );
}

/** Small coloured tag for an attendance mark that is not "present". */
function AttendanceTag({ record }) {
  if (!record || record.status === "present") return null;
  return <span className={`schedule-attendance schedule-attendance--${record.status}`}>{attendanceLabel(record)}</span>;
}

function WeekView({ technician, weekStart, now, holidays, attendance, onOpen }) {
  const byDay = useMemo(() => prepareJobs(technician.jobs, now), [technician, now]);
  const days = DAY_NAMES.map((name, index) => {
    const date = addDays(weekStart, index);
    const iso = toIsoDate(date);
    return { name, date, iso, closed: index === 6 || holidays.has(iso), holiday: holidays.get(iso) };
  });
  const allJobs = [...byDay.values()].flat();
  const { first, last } = hourRange(allJobs);
  const height = (last - first) * HOUR_PX;
  const top = (minutes) => ((minutes - first * 60) / 60) * HOUR_PX;
  const blockHeight = (job) => Math.max(24, ((job.endMin - job.startMin) / 60) * HOUR_PX - 2);
  const hours = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const todayIso = toIsoDate(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    <div className="schedule-week-scroll">
      <div className="schedule-week" role="region" aria-label={`Week of ${technician.name}`}>
        <div className="schedule-week-corner" />
        {days.map((day) => {
          const count = byDay.get(day.iso)?.length ?? 0;
          return (
            <div key={day.iso}
              className={`schedule-week-head${day.iso === todayIso ? " is-today" : ""}`}>
              <strong>{day.name}</strong>
              <span>{shortDate(day.date)}</span>
              <small title={day.holiday}>{day.holiday ? `Holiday · ${day.holiday}` : day.closed ? "Closed" : `${count} ${count === 1 ? "job" : "jobs"}`}</small>
              <AttendanceTag record={attendance.get(`${technician.profileId}|${day.iso}`)} />
            </div>
          );
        })}
        <div className="schedule-hours" style={{ height }} aria-hidden="true">
          {hours.map((hour) => <span key={hour} style={{ top: top(hour * 60) }}>{formatHour(hour)}</span>)}
        </div>
        {days.map((day) => {
          const { jobs, lanes } = assignLanes(byDay.get(day.iso) ?? []);
          return (
            <div key={day.iso}
              className={`schedule-week-day${day.closed ? " is-closed" : ""}`}
              data-closed-label={day.holiday ? "Holiday" : "Closed"}
              style={{ height, backgroundSize: `100% ${HOUR_PX}px` }}>
              {last > WORK_END_HOUR && (
                <div className="schedule-after-hours" style={{ top: top(WORK_END_HOUR * 60), height: height - top(WORK_END_HOUR * 60) }} />
              )}
              {jobs.filter((job) => showsPlanGhost(job)).map((job) => (
                <div key={`plan-${job.bookingId}`} className="schedule-plan-ghost" aria-hidden="true"
                  style={{
                    top: top(job.planStartMin) + 1,
                    height: Math.max(12, ((job.planEndMin - job.planStartMin) / 60) * HOUR_PX - 2),
                    left: `calc(${(job.lane / lanes) * 100}% + 3px)`,
                    width: `calc(${100 / lanes}% - 6px)`,
                  }} />
              ))}
              {jobs.map((job) => (
                <JobBlock key={job.bookingId} job={job} onOpen={onOpen}
                  size={blockSize(blockHeight(job))}
                  style={{
                    top: top(job.startMin) + 1,
                    height: blockHeight(job),
                    left: `calc(${(job.lane / lanes) * 100}% + 3px)`,
                    width: `calc(${100 / lanes}% - 6px)`,
                  }} />
              ))}
              {day.iso === todayIso && nowMinutes >= first * 60 && nowMinutes <= last * 60 && (
                <div className="schedule-now" style={{ top: top(nowMinutes) }} aria-label={`Now, ${formatClock(nowMinutes)}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayView({ technicians, unassigned, dayIso, now, holidays, attendance, onOpen }) {
  const rows = useMemo(() => technicians.map((technician) => {
    const jobs = prepareJobs(technician.jobs, now).get(dayIso) ?? [];
    return { technician, ...assignLanes(jobs) };
  }), [technicians, dayIso, now]);
  const open = useMemo(() => assignLanes(
    unassigned.map((job) => withMinutes(job, now)).filter((job) => job.day === dayIso),
  ), [unassigned, dayIso, now]);
  const { first, last } = hourRange([...rows.flatMap((row) => row.jobs), ...open.jobs]);
  const span = (last - first) * 60;
  const left = (minutes) => ((minutes - first * 60) / span) * 100;
  const hours = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  const showNow = toIsoDate(now) === dayIso;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowLine = showNow && nowMinutes >= first * 60 && nowMinutes <= last * 60
    ? <div className="schedule-now schedule-now--vertical" style={{ left: `${left(nowMinutes)}%` }} aria-hidden="true" />
    : null;
  const lane = (jobs, lanes, isUnassigned = false) => (
    <div className="schedule-lane" style={{ height: lanes * LANE_PX + 12, backgroundSize: `${100 / (last - first)}% 100%` }}>
      {last > WORK_END_HOUR && (
        <div className="schedule-after-hours schedule-after-hours--vertical" style={{ left: `${left(WORK_END_HOUR * 60)}%` }} />
      )}
      {jobs.filter((job) => showsPlanGhost(job)).map((job) => (
        <div key={`plan-${job.bookingId}`} className="schedule-plan-ghost" aria-hidden="true"
          style={{
            left: `calc(${left(job.planStartMin)}% + 2px)`,
            width: `calc(${left(job.planEndMin) - left(job.planStartMin)}% - 4px)`,
            top: 6 + job.lane * LANE_PX,
            height: LANE_PX - 4,
          }} />
      ))}
      {jobs.map((job) => (
        <JobBlock key={job.bookingId} job={job} unassigned={isUnassigned} onOpen={onOpen} size="sm"
          style={{
            left: `calc(${left(job.startMin)}% + 2px)`,
            width: `calc(${left(job.endMin) - left(job.startMin)}% - 4px)`,
            top: 6 + job.lane * LANE_PX,
            height: LANE_PX - 4,
          }} />
      ))}
      {nowLine}
    </div>
  );

  return (
    <div className="schedule-day-scroll">
      {(holidays.has(dayIso) || new Date(`${dayIso}T00:00`).getDay() === 0) && (
        <p className="schedule-closed-banner" role="note">
          {holidays.has(dayIso) ? `Holiday · ${holidays.get(dayIso)}.` : "Sunday."} The workshop is closed. Bookings on this day must be moved.
        </p>
      )}
      <div className="schedule-day" role="region" aria-label={`All technicians on ${dayIso}`}>
        <div className="schedule-day-label schedule-day-label--head">Technician</div>
        <div className="schedule-day-axis" aria-hidden="true">
          {hours.map((hour) => <span key={hour} style={{ left: `${left(hour * 60)}%` }}>{formatHour(hour)}</span>)}
        </div>
        {rows.map(({ technician, jobs, lanes }) => {
          const minutes = jobs.reduce((sum, job) => sum + job.endMin - job.startMin, 0);
          return (
            <div className="schedule-day-row" key={technician.profileId}>
              <div className="schedule-day-label">
                <strong>{technician.name}</strong>
                <small>{technician.specialization || technician.employeeCode}</small>
                <span className="schedule-day-meta">
                  {jobs.length ? `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} · ${formatDuration(minutes)}` : "Free all day"}
                  <AttendanceTag record={attendance.get(`${technician.profileId}|${dayIso}`)} />
                  {technician.availabilityStatus !== "available" && (
                    <span className={`schedule-availability schedule-availability--${technician.availabilityStatus}`}>
                      {availabilityLabel(technician.availabilityStatus)}
                    </span>
                  )}
                </span>
              </div>
              {lane(jobs, lanes)}
            </div>
          );
        })}
        {open.jobs.length > 0 && (
          <div className="schedule-day-row schedule-day-row--unassigned">
            <div className="schedule-day-label">
              <strong>Unassigned</strong>
              <small>{open.jobs.length} {open.jobs.length === 1 ? "booking needs" : "bookings need"} a technician</small>
            </div>
            {lane(open.jobs, open.lanes, true)}
          </div>
        )}
      </div>
    </div>
  );
}

function TechnicianSchedule() {
  const [params, setParams] = useSearchParams();
  const now = useNow();
  const view = params.get("view") === "day" ? "day" : "week";
  const anchor = parseIsoDate(params.get("date")) ?? new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const anchorIso = toIsoDate(anchor);
  const weekStart = startOfWeek(anchor);
  const weekIso = toIsoDate(weekStart);
  const weekEndIso = toIsoDate(addDays(weekStart, 6));

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [detailsId, setDetailsId] = useState(null);
  const [attendanceSheet, setAttendanceSheet] = useState(null);

  // One request for the whole week (Mon–Sun). Both views use it, so changing view or day in the
  // same week does not fetch again. There is no timer: the manager uses Refresh.
  useEffect(() => {
    let cancelled = false;
    getTechnicianSchedule(weekIso, weekEndIso)
      .then((result) => { if (!cancelled) { setData(result); setError(""); } })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load the schedule."); })
      .finally(() => { if (!cancelled) setRefreshing(false); });
    return () => { cancelled = true; };
  }, [weekIso, weekEndIso, attempt]);

  // Attendance marks for the same week. Extra information only: the schedule works without it.
  useEffect(() => {
    let cancelled = false;
    getAttendanceSheet(weekIso, weekEndIso)
      .then((sheet) => { if (!cancelled) setAttendanceSheet(sheet); })
      .catch(() => { if (!cancelled) setAttendanceSheet(null); });
    return () => { cancelled = true; };
  }, [weekIso, weekEndIso, attempt]);
  const attendanceRecords = attendanceSheet?.from === weekIso ? attendanceSheet.records : null;
  const attendance = useMemo(() => attendanceIndex(attendanceRecords ?? []), [attendanceRecords]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value == null || value === "") next.delete(key);
      else next.set(key, value);
    }
    setParams(next);
  };
  const move = (direction) => update({ date: toIsoDate(addDays(anchor, direction * (view === "week" ? 7 : 1))) });
  const refresh = () => { setRefreshing(true); setError(""); setAttempt((value) => value + 1); };

  const loaded = data?.from === weekIso ? data : null;
  const holidays = useMemo(
    () => new Map((loaded?.holidays ?? []).map((holiday) => [holiday.date, holiday.name])),
    [loaded],
  );
  const technicians = loaded?.technicians ?? [];
  const selected = technicians.find((technician) => String(technician.userId) === params.get("user")) ?? technicians[0];
  const unassignedToday = loaded?.unassigned.filter((job) => job.date === anchorIso).length ?? 0;
  const weekMinutes = selected?.jobs.reduce((sum, job) => sum + job.durationMinutes, 0) ?? 0;

  return (
    <section className="schedule-page" aria-labelledby="schedule-heading">
      <div className="schedule-header">
        <div className="form-heading">
          <h2 id="schedule-heading">Technician Schedule</h2>
          <p>See when each technician is busy. Jobs not started show the plan; started and finished jobs show the real times.</p>
        </div>
      </div>

      <div className="schedule-card">
        <div className="schedule-toolbar">
          <div className="schedule-toggle" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "week"} onClick={() => update({ view: null })}>Week</button>
            <button type="button" aria-pressed={view === "day"} onClick={() => update({ view: "day" })}>Day</button>
          </div>
          {view === "week" && technicians.length > 0 && (
            <label className="schedule-field">
              <select aria-label="Technician" value={selected?.userId ?? ""} onChange={(event) => update({ user: event.target.value })}>
                {technicians.map((technician) => (
                  <option key={technician.profileId} value={technician.userId}>
                    {technician.name}{technician.availabilityStatus !== "available" ? ` (${availabilityLabel(technician.availabilityStatus)})` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="schedule-nav">
            <button type="button" aria-label={view === "week" ? "Previous week" : "Previous day"} onClick={() => move(-1)}><FaChevronLeft aria-hidden="true" /></button>
            <button type="button" onClick={() => update({ date: null })}>Today</button>
            <button type="button" aria-label={view === "week" ? "Next week" : "Next day"} onClick={() => move(1)}><FaChevronRight aria-hidden="true" /></button>
          </div>
          <label className="schedule-field">
            <CalendarInput aria-label="Date" value={anchorIso} onChange={(event) => event.target.value && update({ date: event.target.value })} />
          </label>
          <strong className="schedule-range">
            {view === "week" ? `${shortDate(weekStart)} – ${shortDate(addDays(weekStart, 6))} ${weekStart.getFullYear()}` : longDate(anchor)}
          </strong>
          <div className="schedule-toolbar-end">
            {loaded && view === "week" && selected && (
              <span className="schedule-pill">{selected.jobs.length} {selected.jobs.length === 1 ? "job" : "jobs"} · {formatDuration(weekMinutes)}</span>
            )}
            {loaded && view === "day" && unassignedToday > 0 && (
              <span className="schedule-pill schedule-pill--warn">{unassignedToday} unassigned</span>
            )}
            <button type="button" className="schedule-refresh" onClick={refresh} disabled={refreshing}>
              <FaSyncAlt aria-hidden="true" className={refreshing ? "is-spinning" : ""} /> {refreshing ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>
        <Legend />

        {error ? (
          <div className="schedule-feedback" role="alert">
            <p>{error}</p>
            <button type="button" onClick={refresh}>Try again</button>
          </div>
        ) : !loaded ? (
          <Skeleton label="Loading schedule" />
        ) : technicians.length === 0 ? (
          <div className="schedule-feedback" role="status">No active technicians found.</div>
        ) : view === "week" ? (
          <WeekView technician={selected} weekStart={weekStart} now={now} holidays={holidays} attendance={attendance} onOpen={setDetailsId} />
        ) : (
          <DayView technicians={technicians} unassigned={loaded.unassigned} dayIso={anchorIso} now={now} holidays={holidays} attendance={attendance} onOpen={setDetailsId} />
        )}
      </div>
      <p className="schedule-note">
        Not started: booking time + the services' estimated minutes (60 min for a service with no estimate, marked “est.”).
        In progress: from the real start until now, or until the estimate ends. Completed: real start to real finish.
        The dashed outline shows the plan when the real time is different. Cancelled and rejected jobs are not shown.
      </p>

      {detailsId != null && <BookingDetailsModal bookingId={detailsId} onClose={() => setDetailsId(null)} backLabel="Back to Schedule" />}
    </section>
  );
}

export default TechnicianSchedule;
