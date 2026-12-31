import { useEffect, useState } from "react";
import { FaBell } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../services/apiClient.js";
import ListPagination from "./ListPagination.jsx";
import { notify } from "./AppFeedback.jsx";
import "../styles/NotificationBell.css";

export default function NotificationBell({ userId, role, preferences }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const filtered = preferences?.bookingAlerts === false || preferences?.pickupAlerts === false;
  const visibleItems = items.filter((item) => {
    if (item.type === "ready_for_pickup") return preferences?.pickupAlerts !== false;
    return !item.bookingId || preferences?.bookingAlerts !== false;
  });
  const currentPage = Math.min(page, Math.max(1, Math.ceil(visibleItems.length / 20)));
  const visibleUnread = filtered ? visibleItems.filter((item) => !item.readAt).length : unread;
  const seenKey = `autocare-shown-notifications:${userId}`;
  const destination = (item) => {
    if (!item.bookingId) return null;
    const reference = encodeURIComponent(item.bookingReference || item.bookingId);
    if (role === "technician") return `/dashboard?jobSearch=${reference}`;
    if (role === "manager" && item.type === "job_assigned") return `/manager-jobs?jobSearch=${reference}`;
    return `/bookings?query=${reference}`;
  };

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        if (document.visibilityState !== "visible") return;
        const [list, count] = await Promise.all([
          apiRequest("/api/notifications"),
          apiRequest("/api/notifications/unread-count"),
        ]);
        if (active) {
          const sorted = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          setItems(sorted); setUnread(count.count); setError("");
          let seen = [];
          try { seen = JSON.parse(sessionStorage.getItem(seenKey) || "[]"); } catch { /* Start a new display history. */ }
          const shown = new Set(Array.isArray(seen) ? seen : []);
          const unseen = sorted.filter((item) => !item.readAt && !shown.has(item.id)
            && (item.type === "ready_for_pickup" ? preferences?.pickupAlerts !== false
              : !item.bookingId || preferences?.bookingAlerts !== false));
          const latest = unseen.slice(0, 2);
          // Keep older unread items in the bell without replaying them as popups on each poll.
          if (unseen.length) {
            sessionStorage.setItem(seenKey, JSON.stringify([...shown, ...unseen.map((item) => item.id)].slice(-500)));
          }
          if (latest.length) {
            latest.forEach((item) => notify(`${item.title}: ${item.message}`,
              item.type === "ready_for_pickup" ? "success"
                : /cancel|declin|fail/i.test(`${item.type} ${item.title}`) ? "warning" : "info",
              destination(item) ? { label: "View", onClick: () => markRead(item) } : null));
          }
        }
      } catch { if (active) setError("Could not load notifications."); }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("autocare:notifications-changed", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("autocare:notifications-changed", refresh);
    };
  }, [userId, role, preferences?.bookingAlerts, preferences?.pickupAlerts]);

  const markRead = async (item) => {
    const path = destination(item);
    try {
      if (!item.readAt) await apiRequest(`/api/notifications/${item.id}/read`, { method: "PATCH" });
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry));
      setUnread((count) => Math.max(0, count - (item.readAt ? 0 : 1)));
    } catch { setError("Could not mark notification as read."); }
    setOpen(false);
    if (path) navigate(path);
  };

  const markAllRead = async () => {
    try {
      if (filtered) {
        const ids = new Set(visibleItems.filter((item) => !item.readAt).map((item) => item.id));
        const results = await Promise.allSettled([...ids].map(async (id) => {
          await apiRequest(`/api/notifications/${id}/read`, { method: "PATCH" });
          return id;
        }));
        const readIds = new Set(results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []));
        const readAt = new Date().toISOString();
        setItems((current) => current.map((item) => readIds.has(item.id) ? { ...item, readAt } : item));
        setUnread((count) => Math.max(0, count - readIds.size));
        if (readIds.size !== ids.size) setError("Could not mark all visible notifications as read.");
      } else {
        await apiRequest("/api/notifications/read-all", { method: "PATCH" });
        setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
        setUnread(0);
      }
    } catch { setError("Could not mark notifications as read."); }
  };

  return <div className="notification-bell">
    <button type="button" className="notification-bell-button" aria-label={`Notifications, ${visibleUnread} unread`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <FaBell />{visibleUnread > 0 && <span className="notification-bell-count">{visibleUnread > 9 ? "9+" : visibleUnread}</span>}
    </button>
    {open && <div className="notification-bell-panel">
      <div className="notification-bell-header"><strong>Notifications</strong><button type="button" onClick={markAllRead} disabled={!visibleUnread}>Mark all read</button></div>
      {error && <p className="notification-bell-error" role="alert">{error}</p>}
      {!visibleItems.length && !error && <p className="notification-bell-empty">
        {filtered ? "No notifications to show." : "No notifications yet."}
      </p>}
      <div className="notification-bell-list">{visibleItems.slice((currentPage - 1) * 20, currentPage * 20).map((item) => <button type="button" key={item.id} className={`notification-bell-item ${item.readAt ? "" : "unread"}`} onClick={() => markRead(item)}>
        <strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small>
      </button>)}</div>
      <ListPagination page={currentPage} total={visibleItems.length} onPageChange={setPage} />
    </div>}
  </div>;
}
