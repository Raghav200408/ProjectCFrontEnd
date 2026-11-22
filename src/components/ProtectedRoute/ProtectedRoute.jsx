import { Navigate, useLocation } from "react-router-dom";
import { getToken } from "../../services/apiClient.js";
import { getRole } from "../../services/session.js";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const location = useLocation();

  if (!getToken()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(getRole())) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}
