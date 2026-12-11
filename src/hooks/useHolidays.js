import { useEffect, useState } from "react";
import { listHolidays } from "../services/holidayService.js";

/**
 * Upcoming workshop holidays (today to today + 365 days) as a Map "YYYY-MM-DD" → name.
 * If loading fails, the map stays empty: the server still refuses holiday dates.
 */
export function useHolidays() {
  const [holidays, setHolidays] = useState(() => new Map());
  useEffect(() => {
    let cancelled = false;
    listHolidays()
      .then((list) => { if (!cancelled) setHolidays(new Map(list.map((holiday) => [holiday.date, holiday.name]))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  return holidays;
}
