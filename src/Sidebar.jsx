import {
  CalendarCheck, CalendarClock, CalendarDays, CalendarX, CarFront, ClipboardList, FileText, UserCheck,
  Gauge, Headset, History, LayoutGrid, LogOut, ReceiptText, Settings, UserRound, UsersRound,
  Wrench,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import SidebarArtwork from "./SidebarArtwork.jsx";
import { clearSession, getRole, useSessionUser } from "./services/session.js";

const NAV_ITEMS = {
  customer: [
    { heading: "Home", links: [["dashboard", "Dashboard", LayoutGrid]] },
    { heading: "My services", links: [
      ["book", "Book a Service", CalendarDays],
      ["bookings", "My Bookings", UsersRound],
      ["vehicles", "My Vehicles", CarFront],
      ["history", "Service History", FileText],
      ["invoices", "Invoices", ReceiptText],
    ] },
    { heading: "Account", links: [
      ["support", "Support", Headset],
      ["profile", "Profile", Settings],
    ] },
  ],
  manager: [
    { heading: "Workspace", links: [
      ["dashboard", "Overview", Gauge],
      ["bookings", "Bookings", CalendarCheck],
      ["manager-jobs", "My Jobs", Wrench],
    ] },
    { heading: "Operations", links: [
      ["technician-schedule", "Schedule", CalendarClock],
      ["attendance", "Attendance", UserCheck],
      ["holidays", "Holidays", CalendarX],
    ] },
    { heading: "People", links: [
      ["customers", "Customers", UsersRound],
      ["technicians", "Technicians", Wrench],
    ] },
    { heading: "Workshop setup", links: [
      ["inspection-checklists", "Checklists", ClipboardList],
      ["vehicles", "Vehicles", CarFront],
      ["services", "Services", Wrench],
    ] },
    { heading: "Records & account", links: [
      ["history", "Service History", History],
      ["profile", "Profile", UserRound],
    ] },
  ],
  technician: [
    { heading: "Workspace", links: [
      ["dashboard", "Dashboard", LayoutGrid],
      ["job-history", "Job History", History],
    ] },
    { heading: "Account", links: [["profile", "Profile", UserRound]] },
  ],
};

function Sidebar({ mobileOpen, onClose }) {
  const navigate = useNavigate();
  const user = useSessionUser();
  const role = getRole();
  const sections = NAV_ITEMS[role] ?? [NAV_ITEMS.customer[0]];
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

        <div className="sidebar-sections">
          {sections.map(({ heading, links }) => (
            <section className="sidebar-section" key={heading} aria-label={heading}>
              <h2 className="sidebar-section-heading">{heading}</h2>
              <ul className="sidebar-list">
                {links.map(([id, label, Icon]) => <li key={id}>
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
                </li>)}
              </ul>
            </section>
          ))}
        </div>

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
        <div className="sidebar-logout-wrap">
          <button type="button" className="sidebar-link sidebar-logout" onClick={() => {
            clearSession();
            onClose();
            navigate("/login", { replace: true });
          }}>
            <LogOut className="sidebar-icon" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </nav>
    </>
  );
}

export default Sidebar;
