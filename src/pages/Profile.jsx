import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerProfile from "./CustomerProfile.jsx";
import ManagerProfile from "./ManagerProfile.jsx";
import TechnicianProfile from "./TechnicianProfile.jsx";

export default function Profile() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerProfile />;
    case "manager":
      return <ManagerProfile />;
    case "technician":
      return <TechnicianProfile />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
