import {
  FaCalendarAlt,
  FaCalendarTimes,
  FaUserCheck,
  FaCalendarCheck,
  FaColumns,
  FaHistory,
  FaFileInvoiceDollar,
  FaHeadset,
  FaUser,
  FaUsers,
  FaUserCog,
  FaWrench,
  FaClipboardCheck,
  FaClipboardList,
} from "react-icons/fa";

import { MdSpeed } from "react-icons/md";
import { PiCarSimple } from "react-icons/pi";
import { CiCalendar } from "react-icons/ci";
import { NavLink } from "react-router-dom";
import { getRole } from "./services/session.js";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: <MdSpeed /> },
  { id: "book", label: "Book Service", icon: <CiCalendar />, role: "customer" },
  { id: "book", label: "Book Service", icon: <CiCalendar />, role: "manager" },
  {
    id: "bookings",
    label: "My Bookings",
    icon: <FaCalendarCheck />,
    role: "customer",
  },
  {
    id: "bookings",
    label: "Bookings",
    icon: <FaCalendarCheck />,
    role: "manager",
  },
  { id: "job-board", label: "Job Board", icon: <FaColumns />, role: "manager" },
  {
    id: "technician-schedule",
    label: "Schedule",
    icon: <FaCalendarAlt />,
    role: "manager",
  },
  {
    id: "attendance",
    label: "Attendance",
    icon: <FaUserCheck />,
    role: "manager",
  },
  {
    id: "holidays",
    label: "Holidays",
    icon: <FaCalendarTimes />,
    role: "manager",
  },
  {
    id: "inspection-checklists",
    label: "Checklists",
    icon: <FaClipboardList />,
    role: "manager",
  },
  { id: "customers", label: "Customers", icon: <FaUsers />, role: "manager" },
  {
    id: "technicians",
    label: "Technicians",
    icon: <FaUserCog />,
    role: "manager",
  },
  {
    id: "vehicles",
    label: "My Vehicles",
    icon: <PiCarSimple />,
    role: "customer",
  },
  { id: "vehicles", label: "Vehicles", icon: <PiCarSimple />, role: "manager" },
  { id: "services", label: "Services", icon: <FaWrench />, role: "customer" },
  { id: "services", label: "Services", icon: <FaWrench />, role: "manager" },
  {
    id: "history",
    label: "Service History",
    icon: <FaHistory />,
    role: "customer",
  },
  {
    id: "history",
    label: "Service History",
    icon: <FaHistory />,
    role: "manager",
  },
  {
    id: "invoices",
    label: "Invoices",
    icon: <FaFileInvoiceDollar />,
    role: "customer",
  },
  { id: "support", label: "Support", icon: <FaHeadset />, role: "customer" },
  { id: "profile", label: "Profile", icon: <FaUser />, role: "customer" },
  { id: "profile", label: "Profile", icon: <FaUser />, role: "manager" },
  {
    id: "parts",
    label: "Parts Requests",
    icon: <FaFileInvoiceDollar />,
    role: "technician",
  },
  {
    id: "job-history",
    label: "Job History",
    icon: <FaHistory />,
    role: "technician",
  },
  { id: "profile", label: "Profile", icon: <FaUser />, role: "technician" },
];

function Sidebar({ mobileOpen, onClose }) {
  const role = getRole();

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
        <ul className="sidebar-list">
          {NAV_ITEMS.filter((item) => !item.role || item.role === role).map(
            (item) => (
              <li key={`${role}-${item.id}`}>
                <NavLink
                  to={`/${item.id}`}
                  end
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? "is-active" : ""}`
                  }
                  onClick={onClose}
                  title={item.label}
                >
                  <span className="sidebar-icon">{item.icon}</span>
                  <span className="sidebar-label">{item.label}</span>
                </NavLink>
              </li>
            ),
          )}
        </ul>
      </nav>
    </>
  );
}

export default Sidebar;
