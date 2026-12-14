import { useEffect, useRef, useState } from "react";
import { MAX_VIDEO_SECONDS } from "../services/inspectionMediaService.js";

// MP4 first (plays everywhere, recorded by Safari and new Chrome), then WebM (older Android Chrome).
const TYPES = ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

function pickType() {
  if (typeof MediaRecorder === "undefined") return null;
  return TYPES.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? "";
}

const clock = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * In-app recorder: back camera, 720p, sound on, stops by itself at 60 s.
 * Calls onDone(File) when the technician keeps the clip.
 */
function InspectionVideoRecorder({ title, onDone, onCancel, onChooseFile }) {
  const liveRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(0);
  const [error, setError] = useState(() =>
    pickType() == null || !navigator.mediaDevices?.getUserMedia ? "This browser cannot record video. Choose a video file instead." : "");
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState(null);

  useEffect(() => {
    if (error) return undefined;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true,
    }).then((stream) => {
      if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      if (liveRef.current) liveRef.current.srcObject = stream;
    }).catch(() => {
      if (!cancelled) setError("The camera or microphone is blocked or not available. Choose a video file instead.");
    });
    return () => {
      cancelled = true;
      clearInterval(timerRef.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [error]);

  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);

  const stop = () => {
    clearInterval(timerRef.current);
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false);
  };

  const start = () => {
    const type = pickType();
    const recorder = new MediaRecorder(streamRef.current, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 2_500_000 });
    chunksRef.current = [];
    recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
    recorder.onstop = () => {
      const mime = (recorder.mimeType || type || "video/webm").split(";")[0];
      const blob = new Blob(chunksRef.current, { type: mime });
      const file = new File([blob], `inspection-${Date.now()}.${mime.includes("mp4") ? "mp4" : "webm"}`, { type: mime });
      setClip({ file, url: URL.createObjectURL(blob) });
    };
    recorder.start(1000);
    recorderRef.current = recorder;
    setSeconds(0);
    setRecording(true);
    const began = Date.now();
    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - began) / 1000);
      setSeconds(elapsed);
      if (elapsed >= MAX_VIDEO_SECONDS) stop();
    }, 250);
  };

  return (
    <div className="cam-overlay">
      <section className="cam-box video-recorder" role="dialog" aria-modal="true" aria-labelledby="video-recorder-title">
        <h3 id="video-recorder-title">Record video · {title}</h3>
        {error ? (
          <div className="cam-fallback">
            <p role="alert">{error}</p>
            <button type="button" className="btn-ghost" onClick={onChooseFile}>Choose a video file</button>
          </div>
        ) : clip ? (
          <video className="video-recorder-view" src={clip.url} controls playsInline />
        ) : (
          <div className="video-recorder-live">
            <video
              ref={(node) => {
                // The live view mounts again after "Record again": attach the same camera stream.
                liveRef.current = node;
                if (node && streamRef.current && node.srcObject !== streamRef.current) node.srcObject = streamRef.current;
              }}
              className="video-recorder-view" autoPlay muted playsInline onLoadedMetadata={() => setReady(true)} />
            {recording && <span className="video-recorder-rec" aria-live="off"><i aria-hidden="true" />{clock(seconds)}</span>}
            <span className="video-recorder-limit">max {clock(MAX_VIDEO_SECONDS)}</span>
          </div>
        )}
        {!error && !clip && <p className="video-recorder-hint">Hold the phone steady. Recording stops at {MAX_VIDEO_SECONDS} seconds.</p>}
        <div className="cam-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={recording}>Cancel</button>
          {!error && !clip && !recording && <button type="button" className="btn-ghost" onClick={onChooseFile}>Choose file</button>}
          {!error && !clip && (recording
            ? <button type="button" className="btn-red" onClick={stop}>Stop ({clock(seconds)})</button>
            : <button type="button" className="btn-red" onClick={start} disabled={!ready}>Start recording</button>)}
          {clip && <>
            <button type="button" className="btn-ghost" onClick={() => setClip(null)}>Record again</button>
            <button type="button" className="btn-red" onClick={() => onDone(clip.file)}>Use video</button>
          </>}
        </div>
      </section>
    </div>
  );
}

export default InspectionVideoRecorder;
