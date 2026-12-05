import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerBookings from "./CustomerBookings.jsx";
import ManagerBookings from "./ManagerBookings.jsx";

export default function Bookings() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerBookings />;
    case "manager":
      return <ManagerBookings />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
