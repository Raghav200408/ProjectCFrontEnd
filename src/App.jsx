import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import AuthPage from "./AuthPage.jsx";
import Header from "./components/Header.jsx";
import DashboardLayout from "./DashboardLayout.jsx";
import Contact from "./pages/Contact.jsx";
import Home from "./pages/Home.jsx";
import { ApiError, clearToken, getToken } from "./services/apiClient.js";
import { getCurrentUser } from "./services/authService.js";
import "./styles/Site.css"
import LearnMore from "./pages/learnmore.jsx";


function SitePage() {
  return (
    <div className="site-page">
      <Header />
      <Home />
      <Contact />
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  // "checking" while a stored token is verified with the backend, then "ready".
  const [authStatus, setAuthStatus] = useState(() =>
    getToken() ? "checking" : "ready",
  );
  const navigate = useNavigate();

  // After a refresh, use the stored token to get the user again.
  useEffect(() => {
    if (authStatus !== "checking") return undefined;

    let cancelled = false;

    getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) setUser(currentUser);
      })
      .catch((error) => {
        // 401/403: the token expired or is not valid. Other errors (for example,
        // the backend is down) keep the token, so the next refresh can try again.
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
          clearToken();
        }
      })
      .finally(() => {
        if (!cancelled) setAuthStatus("ready");
      });

    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  const handleLogout = () => {
    clearToken();
    setUser(null);
    navigate("/login");
  };

  const authPage = <AuthPage onLogin={setUser} />;

  return (
    <Routes>
      <Route path="/" element={<SitePage />} />
        <Route path="/learn-more" element={
      <div className="site-page">
        <Header />
        <LearnMore />
       
        
      </div>
    }
  />
      <Route path="/login" element={authPage} />
      <Route path="/register" element={authPage} />
      <Route path="/forgot-password" element={authPage} />
      <Route
        path="/dashboard"
        element={
          authStatus === "checking" ? (
            <div className="app-loading" role="status">
              Loading your account…
            </div>
          ) : user ? (
            <DashboardLayout user={user} onLogout={handleLogout} onUserChange={setUser} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
