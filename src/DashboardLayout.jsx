import { useEffect, useState } from "react";
import Navbar from "./Navbar.jsx";
import Sidebar from "./Sidebar.jsx";
import Bookings from "./pages/Bookings.jsx";
import Customers from "./pages/Customers.jsx";
import Technicians from "./pages/Technicians.jsx";
import "./layout.css";

function DashboardLayout({ user, onLogout }) {
  const [activeItem, setActiveItem] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the mobile menu with the Escape key.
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
        user={user}
        menuOpen={menuOpen}
        onMenuToggle={() => setMenuOpen((previous) => !previous)}
        onLogout={onLogout}
      />

      <Sidebar
        role={user.role}
        activeItem={activeItem}
        onSelect={setActiveItem}
        mobileOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />

      <main className="app-content">
        {activeItem === "bookings" && user.role === "manager" ? <Bookings user={user} /> :
          activeItem === "customers" && user.role === "manager" ? <Customers /> :
          activeItem === "technicians" && user.role === "manager" ? <Technicians /> : (
        <div className="form-heading">
          <h2>Welcome, {user.firstName}</h2>
          <p>Book a service, track your repairs and manage your vehicles.</p>
        </div>
        )}
      </main>
    </div>
  );
}

export default DashboardLayout;
