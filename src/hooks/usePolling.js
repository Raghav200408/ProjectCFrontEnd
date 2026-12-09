import { useEffect, useRef, useState } from "react";

/**
 * Calls `load()` again every `interval` ms, so the page shows the technician's changes without a reload.
 *
 * - Pauses while the tab is hidden, and checks at once when the tab comes back.
 * - Never runs two loads at the same time.
 * - After a failure it waits longer (2×, up to 2 minutes), then goes back to normal after a success.
 *   Failures are silent: the page keeps the last data. (A lost session is handled by apiClient.)
 *
 * Returns the time of the last successful load (Date or null), for a "Updated hh:mm" note.
 */
export function usePolling(load, { interval = 20_000, enabled = true } = {}) {
  const loadRef = useRef(load);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer = 0;
    let running = false;
    let stopped = false;
    let delay = interval;
    let lastRun = Date.now();

    const schedule = (wait) => {
      clearTimeout(timer);
      timer = setTimeout(tick, wait);
    };
    async function tick() {
      if (stopped) return;
      if (document.visibilityState !== "visible" || running) { schedule(interval); return; }
      running = true;
      lastRun = Date.now();
      try {
        await loadRef.current();
        delay = interval;
        if (!stopped) setLastUpdated(new Date());
      } catch {
        delay = Math.min(delay * 2, 120_000);
      } finally {
        running = false;
        if (!stopped) schedule(delay);
      }
    }
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastRun > interval / 2) schedule(0);
    };

    schedule(interval);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [interval, enabled]);

  return lastUpdated;
}

/** True when two API results are the same (avoids re-rendering, and so flicker, when nothing changed). */
export function sameData(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
