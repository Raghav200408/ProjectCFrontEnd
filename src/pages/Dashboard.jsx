import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerDashboard from "./CustomerDashboard.jsx";
import ManagerDashboard from "./ManagerDashboard.jsx";
import TechnicianDashboard from "./TechnicianDashboard.jsx";

export default function Dashboard() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerDashboard />;
    case "manager":
      return <ManagerDashboard />;
    case "technician":
      return <TechnicianDashboard />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
