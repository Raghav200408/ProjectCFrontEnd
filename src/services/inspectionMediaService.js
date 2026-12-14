import { apiRequest } from "./apiClient.js";

// Inspection videos. The file goes straight from the browser to Cloudinary with a signature from our API;
// our API then checks the upload with Cloudinary and saves a small record. See InspectionMediaService.java.

export const MAX_VIDEO_SECONDS = 60;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export function listInspectionMedia(bookingId) {
  return apiRequest(`/api/bookings/${bookingId}/inspection-media`);
}

export function deleteInspectionMedia(id) {
  return apiRequest(`/api/inspection-media/${id}`, { method: "DELETE" });
}

/** Length of a video file in seconds, read in the browser. Returns null when the browser cannot tell. */
export function readVideoDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    const done = (value) => { URL.revokeObjectURL(url); resolve(value); };
    video.onloadedmetadata = () => {
      // MediaRecorder WebM files can report Infinity until they are played; the server checks again.
      done(Number.isFinite(video.duration) ? video.duration : null);
    };
    video.onerror = () => done(null);
    video.src = url;
  });
}

function uploadWithProgress(url, form, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      let data = null;
      try { data = JSON.parse(request.responseText); } catch { /* not JSON */ }
      if (request.status >= 200 && request.status < 300 && data) resolve(data);
      else reject(new Error(data?.error?.message || `The video upload failed (${request.status}).`));
    };
    request.onerror = () => reject(new Error("The video upload failed. Check the connection and try again."));
    request.onabort = () => reject(Object.assign(new Error("Upload cancelled."), { cancelled: true }));
    signal?.addEventListener("abort", () => request.abort(), { once: true });
    request.send(form);
  });
}

/**
 * Checks, uploads and saves one video for a checklist item. Returns the saved media record.
 * @param {{onProgress?: (percent:number)=>void, signal?: AbortSignal}} options
 */
export async function uploadInspectionVideo(bookingId, checklistItemId, file, { onProgress, signal } = {}) {
  if (!file.type.startsWith("video/")) throw new Error("Choose a video file.");
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(`The video is larger than ${MAX_VIDEO_BYTES / 1048576} MB. Record a shorter clip in the app.`);
  }
  const seconds = await readVideoDuration(file);
  if (seconds != null && seconds > MAX_VIDEO_SECONDS + 1) {
    throw new Error(`The video is longer than ${MAX_VIDEO_SECONDS} seconds. Record a shorter clip.`);
  }

  const ticket = await apiRequest(`/api/bookings/${bookingId}/inspection-media/upload-signature`, {
    method: "POST",
    body: { checklistItemId },
  });
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", ticket.apiKey);
  form.append("timestamp", String(ticket.timestamp));
  form.append("signature", ticket.signature);
  form.append("public_id", ticket.publicId);
  form.append("type", ticket.type);
  const uploaded = await uploadWithProgress(ticket.uploadUrl, form, onProgress, signal);

  return apiRequest(`/api/bookings/${bookingId}/inspection-media`, {
    method: "POST",
    body: { checklistItemId, publicId: uploaded.public_id },
  });
}
