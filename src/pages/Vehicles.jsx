import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerVehicles from "./CustomerVehicles.jsx";
import ManagerVehicles from "./ManagerVehicles.jsx";

export default function Vehicles() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerVehicles />;
    case "manager":
      return <ManagerVehicles />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
