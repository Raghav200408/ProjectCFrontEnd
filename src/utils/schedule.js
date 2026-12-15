// Pure helpers for the technician schedule. Dates are local calendar dates ("YYYY-MM-DD");
// the API sends local date-times without a zone ("2026-12-03T11:00:00").

export const WORK_START_HOUR = 9;
export const WORK_END_HOUR = 18;
/** Jobs with less time than this between them are marked "tight" (display only). */
export const TIGHT_GAP_MINUTES = 15;

const pad = (value) => String(value).padStart(2, "0");

export function toIsoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Reads "YYYY-MM-DD" as a local date. Returns null for bad text. */
export function parseIsoDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? "");
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return toIsoDate(date) === text ? date : null;
}

export function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Monday of the week that contains the date. */
export function startOfWeek(date) {
  const day = (date.getDay() + 6) % 7; // Monday = 0
  return addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate()), -day);
}

/** Minutes after midnight of a "YYYY-MM-DDTHH:mm[:ss]" text, and its date part. */
export function splitDateTime(text) {
  const [date, time = "00:00"] = String(text).split("T");
  const [hours, minutes] = time.split(":").map(Number);
  return { date, minutes: hours * 60 + minutes };
}

export function formatClock(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  const suffix = hours < 12 ? "AM" : "PM";
  return `${hours % 12 || 12}:${pad(minutes)} ${suffix}`;
}

export function formatHour(hour) {
  return `${hour % 12 || 12} ${hour < 12 || hour === 24 ? "AM" : "PM"}`;
}

export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Minutes for a "YYYY-MM-DDTHH:mm" on the given day, or null if it is on another day. */
function minutesOn(day, text) {
  if (!text) return null;
  const value = splitDateTime(text);
  return value.date === day ? value.minutes : null;
}

/**
 * Adds day, startMin, endMin (minutes in the day; end can pass midnight) and planStartMin / planEndMin.
 * A running job (timeSource "running") on today grows with `now`, so the block moves without a new fetch.
 */
export function withMinutes(job, now = new Date()) {
  const start = splitDateTime(job.start);
  const end = splitDateTime(job.end);
  let endMin = end.date === start.date ? end.minutes : start.minutes + job.durationMinutes;
  let runningLate = Boolean(job.runningLate);
  if (job.timeSource === "running" && start.date === toIsoDate(now)) {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    endMin = Math.max(endMin, nowMin);
    runningLate = nowMin > start.minutes + (job.plannedMinutes ?? job.durationMinutes);
  }
  const planStartMin = minutesOn(start.date, job.plannedStart);
  const planEndMin = planStartMin == null ? null : planStartMin + (job.plannedMinutes ?? 0);
  return { ...job, day: start.date, startMin: start.minutes, endMin, runningLate, planStartMin, planEndMin };
}

/** True when the plan should be drawn as an outline: the job shows real times that differ from the plan. */
export function showsPlanGhost(job, toleranceMinutes = 5) {
  if (!["actual", "running"].includes(job.timeSource) || job.planStartMin == null) return false;
  return Math.abs(job.planStartMin - job.startMin) >= toleranceMinutes
    || Math.abs(job.planEndMin - job.endMin) >= toleranceMinutes;
}

/**
 * Marks jobs of ONE technician on ONE day.
 * overlap: the time ranges cross. tight: they do not cross, but the gap is less than gapMinutes.
 */
export function markConflicts(jobs, gapMinutes = TIGHT_GAP_MINUTES) {
  const flags = new Map(jobs.map((job) => [job.bookingId, { overlap: false, tight: false }]));
  for (let i = 0; i < jobs.length; i++) {
    for (let j = i + 1; j < jobs.length; j++) {
      const a = jobs[i];
      const b = jobs[j];
      if (a.startMin < b.endMin && b.startMin < a.endMin) {
        flags.get(a.bookingId).overlap = true;
        flags.get(b.bookingId).overlap = true;
      } else {
        const gap = a.endMin <= b.startMin ? b.startMin - a.endMin : a.startMin - b.endMin;
        if (gap < gapMinutes) {
          flags.get(a.bookingId).tight = true;
          flags.get(b.bookingId).tight = true;
        }
      }
    }
  }
  return jobs.map((job) => ({ ...job, ...flags.get(job.bookingId) }));
}

/** Puts overlapping jobs in side-by-side lanes. Returns jobs with lane, and the lane count. */
export function assignLanes(jobs) {
  const sorted = [...jobs].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const laneEnds = [];
  const placed = sorted.map((job) => {
    let lane = laneEnds.findIndex((end) => end <= job.startMin);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = job.endMin;
    return { ...job, lane };
  });
  return { jobs: placed, lanes: Math.max(1, laneEnds.length) };
}

/** Hour range to draw: workshop hours, made wider if a job starts earlier or ends later. */
export function hourRange(jobs) {
  let first = WORK_START_HOUR;
  let last = WORK_END_HOUR;
  for (const job of jobs) {
    const starts = [job.startMin, job.planStartMin].filter((value) => value != null);
    const ends = [job.endMin, job.planEndMin].filter((value) => value != null);
    first = Math.min(first, Math.floor(Math.min(...starts) / 60));
    last = Math.max(last, Math.ceil(Math.max(...ends) / 60));
  }
  return { first, last: Math.min(last, 24) };
}

export function statusGroup(status) {
  if (["in_progress", "paused"].includes(status)) return "progress";
  if (status === "completed") return "done";
  return "assigned";
}
