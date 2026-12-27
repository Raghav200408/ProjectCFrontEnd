import { useEffect, useState } from "react";
import "./AppFeedback.css";

const listeners = new Set();
let nextId = 0;
const MAX_VISIBLE_TOASTS = 3;

function emit(event) {
  listeners.forEach((listener) => listener(event));
}

export function notify(message, tone = "info", action = null) {
  emit({ type: "toast", id: ++nextId, message: String(message), tone, action });
}

export function confirmAction(message, options = {}) {
  return new Promise((resolve) => {
    emit({ type: "confirm", id: ++nextId, message: String(message), options, resolve });
  });
}

export default function AppFeedback() {
  const [toasts, setToasts] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const listener = (event) => {
      if (event.type === "toast") {
        setToasts((current) => [...current, event].slice(-MAX_VISIBLE_TOASTS));
      } else if (event.type === "confirm") {
        setConfirmation((current) => {
          if (current) current.resolve(false);
          setReason("");
          return event;
        });
      }
    };
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);

  useEffect(() => {
    if (!toasts.length) return undefined;
    const timer = setTimeout(() => setToasts((current) => current.slice(1)), 7000);
    return () => clearTimeout(timer);
  }, [toasts]);

  useEffect(() => {
    if (!confirmation) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        confirmation.resolve(false);
        setConfirmation(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmation]);

  const answer = (value) => {
    confirmation.resolve(value);
    setConfirmation(null);
  };

  return (
    <>
      <div className="app-toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map(({ id, message, tone, action }) => (
          <div key={id} className={`app-toast app-toast--${tone}`} role={tone === "error" ? "alert" : "status"}>
            <span className="app-toast-marker" aria-hidden="true" />
            <span>{message}</span>
            {action && <button className="app-toast-action" type="button" onClick={() => { setToasts((current) => current.filter((item) => item.id !== id)); action.onClick(); }}>{action.label}</button>}
            <button type="button" aria-label="Dismiss notification" onClick={() => setToasts((current) => current.filter((item) => item.id !== id))}>×</button>
          </div>
        ))}
      </div>
      {confirmation && (
        <div className="app-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) answer(false); }}>
          <div className="app-confirm" role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-message">
            <h2 id="app-confirm-title">{confirmation.options.title || "Please confirm"}</h2>
            <p id="app-confirm-message">{confirmation.message}</p>
            {confirmation.options.requireReason && <label className="app-confirm-reason">Reason <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Enter the reason for cancelling" /></label>}
            <div className="app-confirm-actions">
              <button type="button" onClick={() => answer(false)}>Cancel</button>
              <button type="button" className="app-confirm-primary" disabled={confirmation.options.requireReason && !reason.trim()} onClick={() => answer(confirmation.options.requireReason ? reason.trim() : true)}>{confirmation.options.confirmLabel || "Confirm"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
