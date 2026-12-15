import {
  CalendarCheck, CalendarClock, CalendarDays, CalendarX, CarFront, ClipboardList, FileText, UserCheck,
  Gauge, Headset, History, LayoutGrid, Package, ReceiptText, Settings, UserRound, UsersRound,
  Wrench,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import SidebarArtwork from "./SidebarArtwork.jsx";
import { getRole, useSessionUser } from "./services/session.js";

const NAV_ITEMS = {
  customer: [
    ["dashboard", "Dashboard", LayoutGrid],
    ["book", "Book a Service", CalendarDays],
    ["bookings", "My Bookings", UsersRound],
    ["vehicles", "My Vehicles", CarFront],
    ["history", "Service History", FileText],
    ["invoices", "Invoices", ReceiptText],
    ["support", "Support", Headset],
    ["services", "Services", Wrench],
    ["profile", "Profile", Settings],
    
  ],
  manager: [
    ["dashboard", "Overview", Gauge],
    ["bookings", "Bookings", CalendarCheck],
    ["job-board", "Job Board", LayoutGrid],
    ["technician-schedule", "Schedule", CalendarClock],
    ["attendance", "Attendance", UserCheck],
    ["holidays", "Holidays", CalendarX],
    ["customers", "Customers", UsersRound],
    ["technicians", "Technicians", Wrench],
    ["book", "Book a Service", CalendarDays],
    ["inspection-checklists", "Checklists", ClipboardList],
    ["vehicles", "Vehicles", CarFront],
    ["services", "Services", Wrench],
    ["history", "Service History", History],
    ["profile", "Profile", UserRound],
  ],
  technician: [
    ["dashboard", "Dashboard", LayoutGrid],
    ["parts", "Parts Requests", Package],
    ["job-history", "Job History", History],
    ["services", "Services", Wrench],
    ["profile", "Profile", UserRound],
  ],
};

function Sidebar({ mobileOpen, onClose }) {
  const user = useSessionUser();
  const role = getRole();
  const items = NAV_ITEMS[role] ?? [NAV_ITEMS.customer[0]];
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`;

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? "is-visible" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <nav
        id="app-sidebar"
        className={`sidebar ${mobileOpen ? "sidebar--open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-brand">
          <svg className="sidebar-brand-roof" viewBox="0 0 132 22"
            aria-hidden="true" focusable="false">
            <path fill="none" stroke="#ff2534" strokeWidth="2.5" strokeLinecap="round"
              d="M4 18c8-1 12-3 20-7C37 4 48 2 62 4c12 2 20 9 32 11" />
            <path fill="none" stroke="#a9bed5" strokeWidth="1.5" strokeLinecap="round"
              d="M49 13c12 5 22 5 35 5m15-3c9 0 15 1 22 4" />
          </svg>
          <span className="sidebar-wordmark">Auto<span>Care</span></span>
          <small>Service · Repair · Drive Better</small>
        </div>

        <ul className="sidebar-list">
          {items.map(([id, label, Icon]) => (
            <li key={id}>
              <NavLink
                to={`/${id}`}
                end
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "is-active" : ""}`
                }
                onClick={onClose}
              >
                <Icon className="sidebar-icon" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <SidebarArtwork />

        {role === "manager" && (
          <div className="sidebar-account">
            <span className="sidebar-avatar" aria-hidden="true">
              {initials.toUpperCase() || "M"}
            </span>
            <div>
              <strong>Manager</strong>
              <span>{user?.firstName} {user?.lastName}</span>
            </div>
          </div>
        )}
      </nav>
    </>
  );
}

export default Sidebar;
