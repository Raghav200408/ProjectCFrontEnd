import { useEffect, useState } from "react";

/** Returns `value` once it has stopped changing for `delay` ms, for example while someone types. */
export function useDebouncedValue(value, delay = 150) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
