import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Sidebar from "./Sidebar.jsx";
import "./layout.css";

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <div className="app-shell">
      <Navbar
        menuOpen={menuOpen}
        onMenuToggle={() => setMenuOpen((previous) => !previous)}
      />
      <Sidebar
        mobileOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
      <main className="app-content">
        <Outlet />
      </main>
    </div>
  );
}
