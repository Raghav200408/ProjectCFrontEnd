import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerServices from "./CustomerServices.jsx";
import ManagerServices from "./ManagerServices.jsx";

export default function Services() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerServices />;
    case "manager":
      return <ManagerServices />;
    case "technician":
      return <CustomerServices canBook={false} />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
