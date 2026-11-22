import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AuthPage from "./AuthPage.jsx";
import Header from "./components/Header.jsx";
import JobHistory from "./components/Jobhistory.jsx";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute.jsx";
import Unauthorized from "./components/Unauthorized.jsx";
import DashboardLayout from "./DashboardLayout.jsx";
import Contact from "./pages/Contact.jsx";
import Home from "./pages/Home.jsx";
import Bookings from "./pages/Bookings.jsx";
import Customers from "./pages/Customers.jsx";
import JobBoard from "./pages/JobBoard.jsx";
import ManagerDashboard from "./pages/ManagerDashboard.jsx";
import ManagerServices from "./pages/ManagerServices.jsx";
import CustomerPortal from "./pages/CustomerPortal.jsx";
import TechnicianDashboard from "./pages/TechnicianDashboard.jsx";
import TechnicianJobDetails from "./pages/TechnicianJobDetails.jsx";
import Technicians from "./pages/Technicians.jsx";
import { ApiError, getToken } from "./services/apiClient.js";
import { getCurrentUser } from "./services/authService.js";
import {
  clearSession,
  setSessionUser,
  useSessionUser,
} from "./services/session.js";
import "./styles/Site.css";
import LearnMore from "./pages/learnmore.jsx";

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

function RoleHome() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerPortal />;
    case "manager":
      return <ManagerDashboard />;
    case "technician":
      return <TechnicianDashboard />;
    default:
      return <Unauthorized />;
  }
}

function ServicesRoute() {
  const user = useSessionUser();
  return user?.role === "manager" ? <ManagerServices /> : <CustomerPortal />;
}

function PlaceholderPage({ title }) {
  return (
    <div className="form-heading">
      <h2>{title}</h2>
      <p>This section is not available yet.</p>
    </div>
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
          [401, 403].includes(error.status)
        ) {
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
            <ProtectedRoute allowedRoles={["customer", "manager", "technician"]}>
              <RoleHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/book"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <CustomerPortal />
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
          path="/vehicles"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <CustomerPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <CustomerPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="/services"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager"]}>
              <ServicesRoute />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoices"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={["customer", "manager", "technician"]}>
              <CustomerPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="/parts"
          element={
            <ProtectedRoute allowedRoles={["technician"]}>
              <PlaceholderPage title="Parts Requests" />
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
