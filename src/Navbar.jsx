import { FaBars, FaBell, FaSearch, FaSignOutAlt, FaTimes } from "react-icons/fa";
import NotificationBell from "./components/NotificationBell.jsx";
import { useNavigate } from "react-router-dom";
import { clearSession, useSessionUser } from "./services/session.js";
import { useCustomerProfilePreferences } from "./services/customerProfileService.js";

function Navbar({ menuOpen, onMenuToggle, useProfilePreferences }) {
  const user = useSessionUser();
  const customerPreferences = useCustomerProfilePreferences(useProfilePreferences ? user?.id ?? user?.userId : null);
  const navigate = useNavigate();
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`;
  const isTechnician = user?.role === "technician";

  const handleLogout = () => {
    clearSession();
    navigate("/login", { replace: true });
  };

  return (
    <header className="navbar">
      <button
        type="button"
        className="navbar-menu"
        onClick={onMenuToggle}
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls="app-sidebar"
      >
        {menuOpen ? <FaTimes /> : <FaBars />}
      </button>

      {isTechnician && (
        <label className="technician-navbar-search">
          <FaSearch aria-hidden="true" />
          <input aria-label="Search jobs, vehicles, or notes" placeholder="Search jobs, vehicles, or notes..." />
          <kbd>Ctrl K</kbd>
        </label>
      )}

      <span className="navbar-brand">
        Auto<span>Care</span>
      </span>

      <div className="navbar-actions">
        <NotificationBell userId={user?.id} preferences={customerPreferences} />
        {isTechnician && <button type="button" className="technician-navbar-bell" aria-label="Notifications"><FaBell /><i /></button>}
        <div className="navbar-user">
          <span className="navbar-avatar" aria-hidden="true">
            {customerPreferences.profilePhoto
              ? <img className="navbar-profile-photo" src={customerPreferences.profilePhoto} alt="" />
              : initials.toUpperCase()}
          </span>
          <span className="navbar-user-text">
            <strong>
              {user?.firstName} {user?.lastName}
            </strong>
            <small>{user?.role}</small>
          </span>
        </div>

        <button type="button" className="navbar-logout" onClick={handleLogout}>
          <FaSignOutAlt />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;
