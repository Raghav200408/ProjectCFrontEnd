import { useEffect, useState } from "react";
import Navbar from "./Navbar.jsx";
import Sidebar from "./Sidebar.jsx";
import Bookings from "./pages/Bookings.jsx";
import Customers from "./pages/Customers.jsx";
import Technicians from "./pages/Technicians.jsx";
import CustomerPortal from "./pages/CustomerPortal.jsx";
import ManagerServices from "./pages/ManagerServices.jsx";
import JobBoard from "./pages/JobBoard.jsx";
import ManagerDashboard from "./pages/ManagerDashboard.jsx";
import TechnicianInspection from "./pages/TechnicianInspection.jsx";
import TechnicianDashboard from "./pages/TechnicianDashboard.jsx";
import TechnicianJobDetails from "./pages/TechnicianJobDetails.jsx";
import Jobdetails from "./pages/Jobdetails.jsx";
import Jobhistory from "./components/Jobhistory";
import "./layout.css";

function DashboardLayout({ user, onLogout, onUserChange }) {
  const [activeItem, setActiveItem] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const roleIntro =
    user.role === "manager"
      ? "Manage bookings, customers, technicians and workshop operations."
      : user.role === "technician"
        ? "Review assigned jobs, inspections and service work."
        : "Book a service, track your repairs and manage your vehicles.";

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
        {user.role === "technician" && activeItem === "dashboard" ? (
          <TechnicianDashboard
            user={user}
            onOpenJob={(assignment) => {
              setSelectedAssignment(assignment);
              setActiveItem("job-details");
            }}
          />
        ) : user.role === "technician" && activeItem === "job-details" ? (
          <TechnicianJobDetails
            bookingId={selectedAssignment?.bookingId}
            assignment={selectedAssignment}
            onAssignmentUpdated={setSelectedAssignment}
            onBack={() => setActiveItem("dashboard")}
          />
        ) : user.role === "technician" && activeItem === "inspections" ? (
          <TechnicianInspection />
        ) : user.role === "customer" && activeItem === "bookings" ? (
          <Bookings user={user} />
        ) : user.role === "technician" && activeItem === "jobs" ? (
          <Jobdetails />
        ) : user.role === "customer" ? (
          <CustomerPortal
            section={activeItem}
            user={user}
            onSelect={setActiveItem}
            onUserChange={onUserChange}
          />
        ) : user.role === "manager" && activeItem === "dashboard" ? (
          <ManagerDashboard user={user} onSelect={setActiveItem} />
        ) : user.role === "manager" && activeItem === "book" ? (
          <CustomerPortal
            section={activeItem}
            user={user}
            onSelect={setActiveItem}
            onUserChange={onUserChange}
          />
        ) : activeItem === "bookings" && user.role === "manager" ? (
          <Bookings user={user} />
        ) : activeItem === "job-board" && user.role === "manager" ? (
          <JobBoard user={user} />
        ) : activeItem === "customers" && user.role === "manager" ? (
          <Customers />
        ) : activeItem === "technicians" && user.role === "manager" ? (
          <Technicians />
        ) : user.role === "technician" && activeItem === "job-history" ? ( // NEW
          <Jobhistory user={user} />
        ) : user.role === "manager" && activeItem === "services" ? (
          <ManagerServices />
        ) : ["manager", "technician"].includes(user.role) &&
          activeItem === "profile" ? (
          <CustomerPortal
            section={activeItem}
            user={user}
            onSelect={setActiveItem}
            onUserChange={onUserChange}
          />
        ) : user.role === "manager" &&
          ["vehicles", "history"].includes(activeItem) ? (
          <CustomerPortal
            section={activeItem}
            user={user}
            onSelect={setActiveItem}
            onUserChange={onUserChange}
          />
        ) : (
          <div className="form-heading">
            <h2>Welcome, {user.firstName}</h2>
            <p>{roleIntro}</p>
          </div>
        )}
      </main>
    </div>
  );
}

export default DashboardLayout;
