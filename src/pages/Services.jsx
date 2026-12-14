import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useSessionUser } from "../services/session.js";
import CustomerServices from "./CustomerServices.jsx";
import ManagerServices from "./ManagerServices.jsx";

export default function Services() {
  const user = useSessionUser();
  const [params] = useSearchParams();
  switch (user?.role) {
    case "customer":
      return <CustomerServices />;
    case "manager":
      if (params.get("view") === "manage") {
        return <>
          <Link className="cp-secondary services-catalog-back" to="/services">Back to services</Link>
          <ManagerServices />
        </>;
      }
      return <CustomerServices canManage />;
    case "technician":
      return <CustomerServices canBook={false} />;
    default:
      return <Navigate to={user ? "/unauthorized" : "/login"} replace />;
  }
}
