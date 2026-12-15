import { useEffect, useState } from "react";
import { FaBell } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../services/apiClient.js";
import "../styles/NotificationBell.css";

export default function NotificationBell({ userId, preferences }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const filtered = preferences?.bookingAlerts === false || preferences?.pickupAlerts === false;
  const visibleItems = items.filter((item) => {
    if (item.type === "ready_for_pickup") return preferences?.pickupAlerts !== false;
    return !item.bookingId || preferences?.bookingAlerts !== false;
  });
  const visibleUnread = filtered ? visibleItems.filter((item) => !item.readAt).length : unread;

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const [list, count] = await Promise.all([
          apiRequest("/api/notifications"),
          apiRequest("/api/notifications/unread-count"),
        ]);
        if (active) { setItems(list); setUnread(count.count); setError(""); }
      } catch { if (active) setError("Could not load notifications."); }
    };
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [userId]);

  const markRead = async (item) => {
    try {
      if (!item.readAt) await apiRequest(`/api/notifications/${item.id}/read`, { method: "PATCH" });
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry));
      setUnread((count) => Math.max(0, count - (item.readAt ? 0 : 1)));
      setOpen(false);
      if (item.bookingId) navigate("/bookings");
    } catch { setError("Could not mark notification as read."); }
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
      <div className="notification-bell-list">{visibleItems.map((item) => <button type="button" key={item.id} className={`notification-bell-item ${item.readAt ? "" : "unread"}`} onClick={() => markRead(item)}>
        <strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small>
      </button>)}</div>
    </div>}
  </div>;
}
