import { useEffect, useRef } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { FaBars, FaSearch, FaTimes } from "react-icons/fa";
import NotificationBell from "./components/NotificationBell.jsx";
import { useSessionUser } from "./services/session.js";
import { useCustomerProfilePreferences } from "./services/customerProfileService.js";

function Navbar({ menuOpen, onMenuToggle, useProfilePreferences }) {
  const user = useSessionUser();
  const customerPreferences = useCustomerProfilePreferences(useProfilePreferences ? user?.id ?? user?.userId : null);
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`;
  const isTechnician = user?.role === "technician";
  const { pathname } = useLocation();
  const showJobSearch = (isTechnician && pathname === "/dashboard") || (user?.role === "manager" && pathname === "/manager-jobs");
  const [searchParams, setSearchParams] = useSearchParams();
  const searchRef = useRef(null);
  useEffect(() => {
    if (!showJobSearch) return undefined;
    const focusSearch = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [showJobSearch]);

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

      {showJobSearch && (
        <label className="technician-navbar-search">
          <FaSearch aria-hidden="true" />
          <input ref={searchRef} aria-label="Search jobs, vehicles, or notes" placeholder="Search jobs, vehicles, or notes..." value={searchParams.get("jobSearch") ?? ""} onChange={(event) => setSearchParams((current) => { const next = new URLSearchParams(current); if (event.target.value) next.set("jobSearch", event.target.value); else next.delete("jobSearch"); return next; }, { replace: true })} />
          <kbd>Ctrl K</kbd>
        </label>
      )}

      <span className="navbar-brand">
        Auto<span>Care</span>
      </span>

      <div className="navbar-actions">
        <NotificationBell userId={user?.id} role={user?.role} preferences={customerPreferences} />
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

      </div>
    </header>
  );
}

export default Navbar;
