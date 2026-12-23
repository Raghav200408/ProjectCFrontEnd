import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Sidebar from "./Sidebar.jsx";
import { getRole, useSessionUser } from "./services/session.js";
import "./layout.css";
import "./styles/CustomerWorkspace.css";

const redesignedCustomerPages = new Set(["support", "vehicles"]);

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const user = useSessionUser();
  const page = pathname.split("/")[1].toLowerCase();
  const customerHome = page === "dashboard" && user?.role === "customer";
  const redesignedWorkspace = page === "profile"
    || ((user?.role ?? getRole()) === "customer" && redesignedCustomerPages.has(page));

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <div className={customerHome ? "app-shell customer-home" : "app-shell"}>
      <Navbar
        menuOpen={menuOpen}
        onMenuToggle={() => setMenuOpen((previous) => !previous)}
        useProfilePreferences={redesignedWorkspace}
      />
      <Sidebar
        mobileOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
      <main className={redesignedWorkspace ? "app-content customer-workspace" : "app-content"}>
        <Outlet />
      </main>
    </div>
  );
}
