import { useEffect, useRef, useState } from "react";
import InspectionVideoRecorder from "./InspectionVideoRecorder.jsx";
import { deleteInspectionMedia, uploadInspectionVideo } from "../services/inspectionMediaService.js";

const seconds = (value) => (value == null ? "" : `${Math.round(value)} s`);

/** Full-size player in a dialog. The link is a signed Cloudinary URL from our API. */
export function VideoPlayerDialog({ video, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal?.();
    return () => element?.close?.();
  }, []);
  return (
    <dialog ref={dialog} className="video-player-dialog" aria-label={`Video: ${video.checkName ?? "inspection item"}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="video-player-head">
        <strong>{video.checkName ?? "Inspection video"}</strong>
        <button type="button" aria-label="Close video" onClick={onClose}>×</button>
      </div>
      <video src={video.videoUrl} poster={video.posterUrl} controls autoPlay playsInline preload="metadata" />
      <p className="video-player-meta">
        {seconds(video.durationSeconds)}{video.technicianName ? ` · recorded by ${video.technicianName}` : ""}
        {video.createdAt ? ` · ${new Date(video.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}
      </p>
    </dialog>
  );
}

/** Small poster buttons that open the player. Used in the results modal and the checklist. */
export function VideoThumbs({ videos, onDelete }) {
  const [playing, setPlaying] = useState(null);
  return (
    <>
      <div className="video-thumbs">
        {videos.map((video) => (
          <span key={video.id} className="video-thumb-wrap">
            <button type="button" className="video-thumb" onClick={() => setPlaying(video)}
              aria-label={`Play video for ${video.checkName ?? "item"}, ${seconds(video.durationSeconds)}`}>
              <img src={video.posterUrl} alt="" loading="lazy" />
              <span aria-hidden="true">▶ {seconds(video.durationSeconds)}</span>
            </button>
            {onDelete && (
              <button type="button" className="video-thumb-delete" aria-label={`Delete video for ${video.checkName ?? "item"}`}
                onClick={() => onDelete(video)}>×</button>
            )}
          </span>
        ))}
      </div>
      {playing && <VideoPlayerDialog video={playing} onClose={() => setPlaying(null)} />}
    </>
  );
}

/**
 * Video cell for one checklist item (technician side): record or choose a clip, upload at once
 * with progress, list and delete the item's clips. Clips are not kept in the tab draft.
 */
export function ChecklistItemVideos({ bookingId, item, media, maxPerItem = 3 }) {
  const fileRef = useRef(null);
  const abortRef = useRef(null);
  const [chooser, setChooser] = useState(false);
  const [recording, setRecording] = useState(false);
  const [upload, setUpload] = useState(null); // { progress } while busy
  const [message, setMessage] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const videos = media.byItem(item.id);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = async (file) => {
    setRecording(false); setChooser(false); setMessage("");
    const controller = new AbortController();
    abortRef.current = controller;
    setUpload({ progress: 0 });
    try {
      const saved = await uploadInspectionVideo(bookingId, item.id, file, {
        signal: controller.signal,
        onProgress: (progress) => setUpload({ progress }),
      });
      media.add(saved);
      setMessage("Video saved.");
    } catch (failure) {
      if (!failure.cancelled) setMessage(failure.message || "The video could not be saved.");
    } finally {
      abortRef.current = null;
      setUpload(null);
    }
  };

  const remove = async (video) => {
    if (confirmId !== video.id) { setConfirmId(video.id); setMessage("Tap × again to delete this video."); return; }
    setConfirmId(null); setMessage("");
    try {
      await deleteInspectionMedia(video.id);
      media.remove(video.id);
    } catch (failure) {
      setMessage(failure.message || "The video could not be deleted.");
    }
  };

  if (media.disabled) return <span className="video-cell-note">Video not set up</span>;
  const full = videos.length >= maxPerItem;

  return (
    <div className="video-cell">
      <input ref={fileRef} type="file" accept="video/*" hidden
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) send(file); }} />
      {videos.length > 0 && <VideoThumbs videos={videos} onDelete={upload ? null : remove} />}
      {upload ? (
        <div className="video-upload" role="status" aria-live="polite">
          <span>Uploading… {upload.progress}%</span>
          <span className="video-upload-bar"><i style={{ width: `${upload.progress}%` }} /></span>
          <button type="button" className="td-plain" onClick={() => abortRef.current?.abort()}>Cancel</button>
        </div>
      ) : (
        <button type="button" className="td-plain video-add" disabled={full || media.loading}
          aria-label={`Add video for ${item.checkName}`} title={full ? `Max ${maxPerItem} videos` : "Add video"}
          onClick={() => setChooser(true)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="14" height="12" rx="2" /><path d="M16 10l6-3v10l-6-3z" /></svg>
        </button>
      )}
      {message && <small className="video-cell-message" role="status">{message}</small>}

      {chooser && (
        <div className="cam-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setChooser(false); }}>
          <section className="cam-box" role="dialog" aria-modal="true" aria-labelledby={`video-choice-${item.id}`}>
            <h3 id={`video-choice-${item.id}`}>Add video · {item.checkName}</h3>
            <p>Record up to 60 seconds in the app, or choose a short clip (max 50 MB).</p>
            <div className="cam-actions">
              <button type="button" className="btn-ghost" onClick={() => setChooser(false)}>Cancel</button>
              <button type="button" className="btn-ghost" onClick={() => { setChooser(false); fileRef.current?.click(); }}>Choose video</button>
              <button type="button" className="btn-red" onClick={() => { setChooser(false); setRecording(true); }}>Record video</button>
            </div>
          </section>
        </div>
      )}
      {recording && (
        <InspectionVideoRecorder title={item.checkName} onDone={send} onCancel={() => setRecording(false)}
          onChooseFile={() => { setRecording(false); fileRef.current?.click(); }} />
      )}
    </div>
  );
}
