import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AuthPage from "./AuthPage.jsx";
import Header from "./components/Header.jsx";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute.jsx";
import DashboardLayout from "./DashboardLayout.jsx";
import Contact from "./pages/Contact.jsx";
import Home from "./pages/Home.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Book from "./pages/Book.jsx";
import Bookings from "./pages/Bookings.jsx";
import Customers from "./pages/Customers.jsx";
import History from "./pages/History.jsx";
import Invoices from "./pages/Invoices.jsx";
import JobBoard from "./pages/JobBoard.jsx";
import JobHistory from "./pages/JobHistory.jsx";
import ManagerChecklists from "./pages/ManagerChecklists.jsx";
import PartsRequests from "./pages/PartsRequests.jsx";
import Profile from "./pages/Profile.jsx";
import Services from "./pages/Services.jsx";
import Support from "./pages/Support.jsx";
import TechnicianJobDetails from "./pages/TechnicianJobDetails.jsx";
import Technicians from "./pages/Technicians.jsx";
import TechnicianSchedule from "./pages/TechnicianSchedule.jsx";
import ManagerHolidays from "./pages/ManagerHolidays.jsx";
import ManagerAttendance from "./pages/ManagerAttendance.jsx";
import Unauthorized from "./pages/Unauthorized.jsx";
import Vehicles from "./pages/Vehicles.jsx";
import LearnMore from "./pages/learnmore.jsx";
import { ApiError, getToken, onSessionLost } from "./services/apiClient.js";
import { getCurrentUser } from "./services/authService.js";
import { clearSession, setSessionUser } from "./services/session.js";
import "./styles/Site.css";

function SitePage() {
  return (
    <div className="site-page">
      <Header />
      <Home />
      <Contact />
    </div>
  );
}

function DashboardShell({ authStatus }) {
  if (authStatus === "checking") {
    return (
      <div className="app-loading" role="status">
        Loading your account…
      </div>
    );
  }

  return (
    <ProtectedRoute>
      <DashboardLayout />
    </ProtectedRoute>
  );
}

function App() {
  const [authStatus, setAuthStatus] = useState(() =>
    getToken() ? "checking" : "ready",
  );

  useEffect(() => {
    if (!getToken()) return undefined;

    let cancelled = false;
    getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) setSessionUser(currentUser);
      })
      .catch((error) => {
        if (
          !cancelled &&
          error instanceof ApiError &&
          error.status === 403
        ) {
          // 401 is handled by the session-lost handler below, which keeps the reason for the login page.
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) setAuthStatus("ready");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // One device for each account: when the server ends this session (for example the account signed in
  // on another device), clear this device and open the login page with the reason.
  const navigate = useNavigate();
  useEffect(() => onSessionLost((error) => {
    const message = error.code === "SESSION_REPLACED"
      ? "You signed in on another device. This device is now signed out."
      : "Your session has ended. Please sign in again.";
    clearSession(message);
    navigate("/login", { replace: true, state: { message } });
  }), [navigate]);

  // When the tab comes back into view, ask the server once (at most every 30 s), so an idle device
  // shows "signed in on another device" at once and not at the next click.
  useEffect(() => {
    let lastCheck = 0;
    const check = () => {
      if (document.visibilityState !== "visible" || !getToken() || Date.now() - lastCheck < 30_000) return;
      lastCheck = Date.now();
      getCurrentUser().catch(() => { /* a 401 goes to the session-lost handler */ });
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  return (
    <Routes>
      <Route path="/" element={<SitePage />} />
      <Route
        path="/learn-more"
        element={
          <div className="site-page">
            <Header />
            <LearnMore />
          </div>
        }
      />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage />} />
      <Route path="/forgot-password" element={<AuthPage />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      <Route element={<DashboardShell authStatus={authStatus} />}>
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute
              allowedRoles={["customer", "manager", "technician"]}
            >
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/book"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <Book />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <Bookings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/job-board"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <JobBoard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/technician-schedule"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <TechnicianSchedule />
            </ProtectedRoute>
          }
        />
        <Route
          path="/attendance"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <ManagerAttendance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/holidays"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <ManagerHolidays />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customers"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <Customers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/technicians"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <Technicians />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inspection-checklists"
          element={
            <ProtectedRoute allowedRoles={["manager"]}>
              <ManagerChecklists />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vehicles"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <Vehicles />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <History />
            </ProtectedRoute>
          }
        />
        <Route
          path="/services"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <Services />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoices"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <Invoices />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <Support />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute
              allowedRoles={["customer", "manager", "technician"]}
            >
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parts"
          element={
            <ProtectedRoute allowedRoles={["technician"]}>
              <PartsRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/job-history"
          element={
            <ProtectedRoute allowedRoles={["technician"]}>
              <JobHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/jobs/:bookingId"
          element={
            <ProtectedRoute allowedRoles={["technician"]}>
              <TechnicianJobDetails />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
