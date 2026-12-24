import { CalendarInput } from "./portal/PortalUi.jsx";
import Skeleton from "./Skeleton.jsx";
import { useEffect, useMemo, useState } from "react";
import { getAttendanceSummary } from "../services/attendanceService.js";
import { addDaysIso, formatIsoDate, localToday } from "../utils/bookingDates.js";

const pad = (value) => String(value).padStart(2, "0");
const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The same day N months before (clamped to the month end), plus one day: a rolling period that ends today. */
function rollingStart(todayIso, months) {
  const [year, month, day] = todayIso.split("-").map(Number);
  const last = new Date(year, month - 1 - months + 1, 0).getDate();
  return addDaysIso(iso(new Date(year, month - 1 - months, Math.min(day, last))), 1);
}

function attendancePeriods(todayIso = localToday()) {
  const [year, month] = todayIso.split("-").map(Number);
  return [
    { id: "this_month", label: "This month", from: iso(new Date(year, month - 1, 1)), to: iso(new Date(year, month, 0)) },
    { id: "last_month", label: "Last month", from: iso(new Date(year, month - 2, 1)), to: iso(new Date(year, month - 1, 0)) },
    { id: "last_3_months", label: "Last 3 months", from: rollingStart(todayIso, 3), to: todayIso },
    { id: "last_6_months", label: "Last 6 months", from: rollingStart(todayIso, 6), to: todayIso },
    { id: "this_year", label: "This year", from: `${year}-01-01`, to: todayIso },
    { id: "last_12_months", label: "Last 12 months", from: rollingStart(todayIso, 12), to: todayIso },
  ];
}

const COLUMNS = [
  { key: "name", label: "Technician" },
  { key: "present", label: "Present", numeric: true },
  { key: "halfDays", label: "Half days", numeric: true },
  { key: "absent", label: "Absent", numeric: true },
  { key: "notMarked", label: "Not marked", numeric: true },
  { key: "daysWorked", label: "Days worked", numeric: true },
  { key: "attendancePercent", label: "Attendance", numeric: true },
];

const days = (value) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

function StackBar({ row, workingDays }) {
  if (!workingDays) return <span className="summary-bar is-empty" />;
  const parts = [
    ["present", row.present], ["half", row.halfDays], ["absent", row.absent], ["none", row.notMarked],
  ];
  return (
    <span className="summary-bar" aria-hidden="true">
      {parts.map(([name, value]) => value > 0 && (
        <i key={name} className={`is-${name}`} style={{ width: `${(value / workingDays) * 100}%` }} />
      ))}
    </span>
  );
}

/** Attendance totals per technician for a chosen period. */
function AttendanceSummary({ onOpenDay }) {
  const today = localToday();
  const periods = useMemo(() => attendancePeriods(today), [today]);
  const [periodId, setPeriodId] = useState("this_month");
  const [custom, setCustom] = useState({ from: addDaysIso(today, -29), to: today });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [sort, setSort] = useState({ key: "attendancePercent", direction: "desc" });

  const period = periodId === "custom"
    ? { id: "custom", label: "Custom", ...custom }
    : periods.find((item) => item.id === periodId);
  const customError = periodId === "custom"
    ? (!custom.from || !custom.to ? "Select both dates."
      : custom.from > custom.to ? "The start date must be on or before the end date." : "")
    : "";

  useEffect(() => {
    if (customError) return undefined;
    let cancelled = false;
    getAttendanceSummary(period.from, period.to)
      .then((data) => { if (!cancelled) { setResult(data); setError(""); } })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load the summary."); });
    return () => { cancelled = true; };
  }, [period.from, period.to, customError, attempt]);

  const loaded = result?.from === period.from && result?.to === period.to ? result : null;
  const rows = useMemo(() => {
    if (!loaded) return [];
    const factor = sort.direction === "asc" ? 1 : -1;
    return [...loaded.technicians].sort((a, b) => {
      const left = a[sort.key] ?? -1;
      const right = b[sort.key] ?? -1;
      const order = typeof left === "string" || typeof right === "string"
        ? String(left).localeCompare(String(right)) : left - right;
      return order * factor || String(a.name).localeCompare(String(b.name));
    });
  }, [loaded, sort]);

  const team = loaded && loaded.technicians.length ? {
    worked: loaded.technicians.reduce((sum, row) => sum + row.daysWorked, 0),
    absent: loaded.technicians.reduce((sum, row) => sum + row.absent, 0),
    half: loaded.technicians.reduce((sum, row) => sum + row.halfDays, 0),
    notMarked: loaded.technicians.reduce((sum, row) => sum + row.notMarked, 0),
  } : null;
  const teamPercent = team && loaded.workingDays
    ? Math.round((team.worked * 1000) / (loaded.workingDays * loaded.technicians.length)) / 10 : null;

  const sortBy = (key) => setSort((current) => ({
    key, direction: current.key === key ? (current.direction === "asc" ? "desc" : "asc") : key === "name" ? "asc" : "desc",
  }));

  return (
    <div className="attendance-card">
      <div className="summary-periods" role="group" aria-label="Period">
        {[...periods, { id: "custom", label: "Custom" }].map((item) => (
          <button key={item.id} type="button" aria-pressed={periodId === item.id}
            className={periodId === item.id ? "is-active" : undefined} onClick={() => setPeriodId(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {periodId === "custom" && (
        <div className="summary-custom">
          <label>From <CalendarInput max={today} value={custom.from} onChange={(event) => setCustom({ ...custom, from: event.target.value })} /></label>
          <label>To <CalendarInput value={custom.to} onChange={(event) => setCustom({ ...custom, to: event.target.value })} /></label>
          {customError && <span role="alert">{customError}</span>}
        </div>
      )}

      {customError ? null : error ? (
        <div className="attendance-feedback" role="alert"><p>{error}</p>
          <button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Try again</button></div>
      ) : !loaded ? (
        <Skeleton variant="cards" rows={3} label="Loading summary" />
      ) : (
        <>
          <p className="summary-range">
            {formatIsoDate(loaded.from)} – {formatIsoDate(loaded.countedTo < loaded.from ? loaded.to : loaded.countedTo)}
            {loaded.countedTo < loaded.to && loaded.countedTo >= loaded.from && <> · counted up to today</>}
            {" · "}<strong>{loaded.workingDays}</strong> working {loaded.workingDays === 1 ? "day" : "days"} (no Sundays or holidays)
          </p>

          {loaded.workingDays === 0 ? (
            <p className="attendance-feedback">There are no past working days in this period.</p>
          ) : (
            <>
              <div className="summary-tiles">
                <div className="summary-tile is-rate"><b>{teamPercent == null ? "—" : `${teamPercent}%`}</b><span>Team attendance</span></div>
                <div className="summary-tile is-absent"><b>{team.absent}</b><span>Absent days</span></div>
                <div className="summary-tile is-half"><b>{team.half}</b><span>Half days</span></div>
                <div className={`summary-tile${team.notMarked ? " is-warn" : ""}`}><b>{team.notMarked}</b><span>Days not marked</span></div>
              </div>
              {team.notMarked > 0 && (
                <p className="summary-hint">Days not marked lower the attendance. Mark them in the Daily view.</p>
              )}

              <div className="summary-legend" aria-hidden="true">
                <span><i className="is-present" />Present</span><span><i className="is-half" />Half day</span>
                <span><i className="is-absent" />Absent</span><span><i className="is-none" />Not marked</span>
              </div>
              <div className="summary-table-scroll">
                <table className="summary-table">
                  <caption className="sr-only-attendance">Attendance from {loaded.from} to {loaded.countedTo}. Select a column title to sort.</caption>
                  <thead>
                    <tr>
                      {COLUMNS.map((column) => (
                        <th key={column.key} scope="col" className={column.numeric ? "is-num" : undefined}
                          aria-sort={sort.key === column.key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
                          <button type="button" onClick={() => sortBy(column.key)}>
                            {column.label}{sort.key === column.key ? (sort.direction === "asc" ? " ▲" : " ▼") : ""}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.profileId}>
                        <th scope="row">
                          <span className="summary-name">{row.name || row.employeeCode}</span>
                          <small>{row.employeeCode}{row.specialization ? ` · ${row.specialization}` : ""}</small>
                          <StackBar row={row} workingDays={loaded.workingDays} />
                        </th>
                        <td className="is-num">{row.present}</td>
                        <td className="is-num">{row.halfDays}</td>
                        <td className={`is-num${row.absent ? " is-absent" : ""}`}>{row.absent}</td>
                        <td className={`is-num${row.notMarked ? " is-muted" : ""}`}>{row.notMarked}</td>
                        <td className="is-num"><strong>{days(row.daysWorked)}</strong> <small>/ {loaded.workingDays}</small></td>
                        <td className="is-num">
                          <span className={`summary-rate ${row.attendancePercent >= 90 ? "is-good" : row.attendancePercent >= 75 ? "is-mid" : "is-low"}`}>
                            {row.attendancePercent == null ? "—" : `${row.attendancePercent}%`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="attendance-month-note">
                Days worked = present days + half of the half days. Attendance = days worked ÷ working days.
                {onOpenDay && <> To change a day, use the <button type="button" className="summary-link" onClick={() => onOpenDay()}>Daily view</button>.</>}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default AttendanceSummary;
