import { FaBars, FaSignOutAlt, FaTimes } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { clearSession, useSessionUser } from "./services/session.js";
import { logout } from "./services/authService.js";

function Navbar({ menuOpen, onMenuToggle }) {
  const user = useSessionUser();
  const navigate = useNavigate();
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`;

  const handleLogout = async () => {
    // End the session on the server first (needs the token), then clear this device even if that fails.
    try {
      await logout();
    } catch {
      /* offline or already ended: local sign-out still happens */
    }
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

      <span className="navbar-brand">
        Auto<span>Care</span>
      </span>

      <div className="navbar-actions">
        <div className="navbar-user">
          <span className="navbar-avatar" aria-hidden="true">
            {initials.toUpperCase()}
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
