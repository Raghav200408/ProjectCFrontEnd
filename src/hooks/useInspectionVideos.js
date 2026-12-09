import { useCallback, useEffect, useState } from "react";
import { listInspectionMedia } from "../services/inspectionMediaService.js";
import { sameData, usePolling } from "./usePolling.js";

/** Loads the videos of one booking, grouped by checklist item id. 503 (not set up) is reported as disabled. */
export function useInspectionVideos(bookingId) {
  const [videos, setVideos] = useState([]);
  const [state, setState] = useState({ loading: true, error: "", disabled: false });

  useEffect(() => {
    if (bookingId == null) return undefined;
    let cancelled = false;
    listInspectionMedia(bookingId)
      .then((list) => { if (!cancelled) { setVideos(list); setState({ loading: false, error: "", disabled: false }); } })
      .catch((failure) => {
        if (!cancelled) setState({ loading: false, error: failure.status === 503 ? "" : failure.message, disabled: failure.status === 503 });
      });
    return () => { cancelled = true; };
  }, [bookingId]);

  // Live updates. The signed links in the answer are the same each time, so an unchanged list does not re-render.
  usePolling(async () => {
    const list = await listInspectionMedia(bookingId);
    setVideos((current) => (sameData(current, list) ? current : list));
  }, { interval: 30_000, enabled: bookingId != null && !state.loading && !state.disabled });

  const byItem = useCallback(
    (checklistItemId) => videos.filter((video) => String(video.checklistItemId) === String(checklistItemId)),
    [videos],
  );
  const add = useCallback((video) => setVideos((list) => [...list, video]), []);
  const remove = useCallback((id) => setVideos((list) => list.filter((video) => video.id !== id)), []);
  return { videos, byItem, add, remove, ...state };
}
