import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import ManagerServices from "./ManagerServices.jsx";

export default function Services() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <Navigate to="/book" replace />;
    case "manager":
      return <ManagerServices />;
    case "technician":
      return <Navigate to="/dashboard" replace />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
