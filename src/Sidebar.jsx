import {
  FaCalendarCheck,
  FaCarSide,
  FaHistory,
  FaTachometerAlt,
  FaUser,
  FaUsers,
  FaUserCog,
  FaWrench,
} from "react-icons/fa";

import { MdSpeed } from "react-icons/md";
import { PiCarSimple } from "react-icons/pi";
import { CiCalendar } from "react-icons/ci";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: <MdSpeed /> },
  { id: "book", label: "Book Service", icon: <CiCalendar /> },
  { id: "bookings", label: "Bookings", icon: <FaCalendarCheck />, role: "manager" },
  { id: "customers", label: "Customers", icon: <FaUsers />, role: "manager" },
  { id: "technicians", label: "Technicians", icon: <FaUserCog />, role: "manager" },
  { id: "vehicles", label: "My Vehicles", icon: <PiCarSimple /> },
  { id: "services", label: "Services", icon: <FaWrench /> },
  { id: "history", label: "Service History", icon: <FaHistory /> },
  { id: "profile", label: "Profile", icon: <FaUser /> },
];

function Sidebar({ activeItem, onSelect, mobileOpen, onClose, role }) {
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
          {NAV_ITEMS.filter((item) => !item.role || item.role === role).map((item) => {
            const isActive = item.id === activeItem;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`sidebar-link ${isActive ? "is-active" : ""}`}
                  aria-current={isActive ? "page" : undefined}
                  title={item.label}
                  onClick={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                >
                  <span className="sidebar-icon">{item.icon}</span>
                  <span className="sidebar-label">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export default Sidebar;
