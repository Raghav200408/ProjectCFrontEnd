import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerHistory from "./CustomerHistory.jsx";
import ManagerHistory from "./ManagerHistory.jsx";

export default function History() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerHistory />;
    case "manager":
      return <ManagerHistory />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
