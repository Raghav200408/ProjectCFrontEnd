import { Navigate } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerBook from "./CustomerBook.jsx";
import ManagerBook from "./ManagerBook.jsx";

export default function Book() {
  const user = useSessionUser();
  switch (user?.role) {
    case "customer":
      return <CustomerBook />;
    case "manager":
      return <ManagerBook />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
