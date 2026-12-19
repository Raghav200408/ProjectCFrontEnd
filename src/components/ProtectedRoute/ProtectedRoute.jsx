import { Navigate, useLocation } from "react-router-dom";
import { getToken } from "../../services/apiClient.js";
import { getRole, getSignedOutMessage, useSessionUser } from "../../services/session.js";

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const location = useLocation();
  // Subscribe to session changes, so a sign-out (here, in another tab, or by the server)
  // sends this page to the login page at once.
  useSessionUser();

  if (!getToken()) {
    return (
      <Navigate to="/login" replace
        state={{ from: location.pathname + location.search, message: getSignedOutMessage() || undefined }} />
    );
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
