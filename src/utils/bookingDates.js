// Booking date rules shown in the forms. The backend checks the same rules (BookingDateRules.java).
//  - Everyone: no Sundays, no workshop holidays.
//  - Customers only: today up to today + 30 days.

export const CUSTOMER_WINDOW_DAYS = 30;
export const appointmentTimes = [["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"]];
const slotStarts = { morning: "09:00", afternoon: "12:00", evening: "17:00" };

const pad = (value) => String(value).padStart(2, "0");

/** Today as "YYYY-MM-DD" in the browser's local time (not UTC, which is wrong before 5:30 AM in India). */
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function localDateTimeInput(now = new Date()) {
  return `${localToday(now)}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function bookingTimeError(iso, slot, now = new Date()) {
  if (!iso || !slot) return "";
  const start = slotStarts[slot];
  if (!start) return "";
  return `${iso}T${start}` <= localDateTimeInput(now)
    ? `The ${slot} time for this date has already started. Choose a later time or date.` : "";
}

export function addDaysIso(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isSunday(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).getDay() === 0;
}

export function formatIsoDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric",
  });
}

/**
 * The reason a date cannot be booked, or "" when it can.
 * @param holidays Map of "YYYY-MM-DD" → holiday name
 */
export function bookingDateError(iso, { customer = false, holidays = new Map(), today = localToday() } = {}) {
  if (!iso) return "";
  if (iso < today) return "Select today or a later date.";
  if (isSunday(iso)) return "The workshop is closed on Sundays. Select another date.";
  if (holidays.has(iso)) return `The workshop is closed on ${formatIsoDate(iso)} (${holidays.get(iso)}). Select another date.`;
  if (customer) {
    const last = addDaysIso(today, CUSTOMER_WINDOW_DAYS);
    if (iso > last) return `You can book up to ${CUSTOMER_WINDOW_DAYS} days ahead (until ${formatIsoDate(last)}).`;
  }
  return "";
}
