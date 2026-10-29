import { FaBars, FaSignOutAlt, FaTimes } from "react-icons/fa";

function Navbar({ user, menuOpen, onMenuToggle, onLogout }) {
  const initials = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`;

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
              {user.firstName} {user.lastName}
            </strong>
            <small>{user.role}</small>
          </span>
        </div>

        <button type="button" className="navbar-logout" onClick={onLogout}>
          <FaSignOutAlt />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;
