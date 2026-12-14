import { useEffect, useState } from "react";
import { FaBell } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../services/apiClient.js";
import "../styles/NotificationBell.css";

export default function NotificationBell({ userId }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const navigate = useNavigate();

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
      await apiRequest("/api/notifications/read-all", { method: "PATCH" });
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnread(0);
    } catch { setError("Could not mark notifications as read."); }
  };

  return <div className="notification-bell">
    <button type="button" className="notification-bell-button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <FaBell />{unread > 0 && <span className="notification-bell-count">{unread > 9 ? "9+" : unread}</span>}
    </button>
    {open && <div className="notification-bell-panel">
      <div className="notification-bell-header"><strong>Notifications</strong><button type="button" onClick={markAllRead} disabled={!unread}>Mark all read</button></div>
      {error && <p className="notification-bell-error" role="alert">{error}</p>}
      {!items.length && !error && <p className="notification-bell-empty">No notifications yet.</p>}
      <div className="notification-bell-list">{items.map((item) => <button type="button" key={item.id} className={`notification-bell-item ${item.readAt ? "" : "unread"}`} onClick={() => markRead(item)}>
        <strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small>
      </button>)}</div>
    </div>}
  </div>;
}
