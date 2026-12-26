import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FaCarSide,
  FaShieldAlt,
  FaWrench,
} from "react-icons/fa";
import ForgotPassword from "./forgotPassword.jsx";
import { notify } from "./components/AppFeedback.jsx";
import Login from "./login.jsx";
import OtpVerification from "./otp.jsx";
import Register from "./register.jsx";
import { ApiError, apiRequest } from "./services/apiClient.js";
import { login, loginWithGoogle, requestPasswordReset } from "./services/authService.js";
import GoogleSignIn from "./components/GoogleSignIn.jsx";
import { getSignedOutMessage, setSessionUser } from "./services/session.js";
import "./App.css";

const initialForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
};
const AUTH_DRAFT_KEY = "autocare-auth-draft";
function readAuthDraft() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(AUTH_DRAFT_KEY) || "{}");
    return { ...initialForm, firstName: saved.firstName || "", lastName: saved.lastName || "", email: saved.email || "", phone: saved.phone || "" };
  } catch { return initialForm; }
}

const PAGE_BY_PATH = {
  "/login": "login",
  "/register": "register",
  "/forgot-password": "forgot",
};

const PATH_BY_PAGE = {
  login: "/login",
  register: "/register",
  forgot: "/forgot-password",
};

function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [verifying, setVerifying] = useState(false);
  const page = verifying && location.pathname === "/register" ? "otp" : PAGE_BY_PATH[location.pathname] ?? "login";
  const [form, setForm] = useState(readAuthDraft);
  useEffect(() => {
    sessionStorage.setItem(AUTH_DRAFT_KEY, JSON.stringify({ firstName: form.firstName, lastName: form.lastName, email: form.email, phone: form.phone }));
  }, [form.firstName, form.lastName, form.email, form.phone]);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  // A message from the previous page, or the reason this tab was signed out (for example an expired session).
  const [message, setMessage] = useState(() => location.state?.message ?? getSignedOutMessage());
  const [otpMessage, setOtpMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setMessage("");
  };

  // Each navigation (links, buttons, browser back) starts with a clean form state.
  // A page can pass a message to the next page through the navigation state.
  const [navigationKey, setNavigationKey] = useState(location.key);

  if (navigationKey !== location.key) {
    setNavigationKey(location.key);
    setErrors({});
    setMessage(location.state?.message ?? "");
    setOtpMessage("");
  }

  const from = location.state?.from;
  const bookingReturn = typeof from === "string" && /^\/book(?:\?[^#]*)?$/.test(from) ? from : undefined;
  const goTo = (nextPage) => navigate(PATH_BY_PAGE[nextPage], { state: { from: bookingReturn } });

  // Show an ApiError from the services on the current form.
  const applyApiError = (error) => {
    if (!(error instanceof ApiError)) {
      setMessage("Something went wrong. Please try again.");
      return;
    }

    const fieldErrors = { ...error.fieldErrors };

    // The backend sends duplicate email or phone as a 409 with no field key.
    if (error.status === 409 && /^email/i.test(error.message)) {
      fieldErrors.email = error.message;
    } else if (error.status === 409 && /^phone/i.test(error.message)) {
      fieldErrors.phone = error.message;
    }

    setErrors(fieldErrors);

    if (Object.keys(fieldErrors).length === 0) setMessage(error.message);
  };

  const validateRegistration = () => {
    const nextErrors = {};

    if (!form.firstName.trim()) {
      nextErrors.firstName = "First name is required.";
    } else if (!/^[a-zA-Z ]+$/.test(form.firstName.trim())) {
      nextErrors.firstName = "Use letters only.";
    }

    if (!form.lastName.trim()) {
      nextErrors.lastName = "Last name is required.";
    } else if (!/^[a-zA-Z ]+$/.test(form.lastName.trim())) {
      nextErrors.lastName = "Use letters only.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!/^[0-9]{10}$/.test(form.phone.trim())) {
      nextErrors.phone = "Enter a valid 10-digit phone number.";
    }

    if (form.password.length < 8) {
      nextErrors.password = "Password must contain at least 8 characters.";
    }

    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    return nextErrors;
  };

  const handleRegister = async (event) => {
    event.preventDefault();

    const nextErrors = validateRegistration();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      await apiRequest("/api/auth/register/start", { method: "POST", body: {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
      } });
      setOtp(["", "", "", "", "", ""]);
      setVerifying(true);
      setOtpMessage("Enter the code sent to your email.");
    } catch (error) {
      applyApiError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();

    const nextErrors = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (!form.password) {
      nextErrors.password = "Password is required.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      const user = setSessionUser(await login(form.email.trim(), form.password));
      sessionStorage.removeItem(AUTH_DRAFT_KEY);
      setForm(initialForm);
      navigate(user?.role === "customer" && bookingReturn ? bookingReturn : "/dashboard", { replace: true });
    } catch (error) {
      applyApiError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async (credential) => {
    setSubmitting(true);
    setMessage("");
    try {
      const user = setSessionUser(await loginWithGoogle(credential));
      navigate(user?.role === "customer" && bookingReturn ? bookingReturn : "/dashboard", { replace: true });
    } catch (error) {
      applyApiError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (event) => {
    event.preventDefault();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrors({
        email: "Enter a valid email address.",
      });
      return;
    }

    setErrors({});setSubmitting(true);setMessage("");
    try {await requestPasswordReset(form.email.trim());notify("If this email has an account, a reset link is on its way. Check your inbox and spam folder.","success");}
    catch(error){notify(error.message||"Could not send reset link.","error");}
    finally{setSubmitting(false);}
  };

  const handleOtpChange = (index, value) => {
    if (!/^[0-9]?$/.test(value)) return;

    setOtp((previous) =>
      previous.map((digit, i) => (i === index ? value : digit)),
    );

    setOtpMessage("");
    setErrors({});

    if (value && index < 5) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      document.getElementById(`otp-${index - 1}`)?.focus();
    }
  };

  const handleOtpSubmit = async (event) => {
    event.preventDefault();

    if (otp.some((digit) => digit === "")) {
      setErrors({ otp: "Please enter all 6 digits." });
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/auth/register/verify", { method: "POST", body: { email: form.email.trim(), code: otp.join("") } });
      setVerifying(false);
      setForm({ ...initialForm, email: form.email.trim() });
      navigate("/login", { state: { from: bookingReturn, message: "Email verified. Please log in." } });
    } catch (error) {
      if (error.status === 409) {
        setVerifying(false);
        applyApiError(error);
      } else setOtpMessage(error.message || "Unable to verify code.");
    }
    finally { setSubmitting(false); }
  };

  return (
    <main className="auth-page">
      <section className={`auth-layout auth-layout--${page}`}>
        <aside className="hero-panel">
          <div className="hero-overlay" />

          <div className="hero-content">
            <h1>
              Your Car
              <br />
              Deserves the <span>Best.</span>
            </h1>

            <p className="hero-description">
              Professional car servicing and repair for a smoother, safer journey.
            </p>

            <div className="hero-features">
              <div className="hero-feature">
                <FaWrench />
                <span>
                  Expert
                  <br />
                  Technicians
                </span>
              </div>

              <div className="hero-feature">
                <FaShieldAlt />
                <span>
                  Quality
                  <br />
                  Service
                </span>
              </div>

              <div className="hero-feature">
                <FaCarSide />
                <span>
                  On-Time
                  <br />
                  Delivery
                </span>
              </div>
            </div>

            <div className="hero-footer">
              <FaCarSide />
              <div>
                <strong>Trusted by thousands of car owners</strong>
                <span>Keep your vehicle in the best hands.</span>
              </div>
            </div>
          </div>
        </aside>

        {page === "register" && (
          <aside className="signup-cover">
            <div className="signup-wordmark">
              <svg viewBox="0 0 180 26" aria-hidden="true">
                <path fill="currentColor" d="M2 25C26 15 35 20 61 8Q96 -9 139 13Q166 14 179 25Q159 18 125 18L135 15Q118 6 103 6L95 19L99 5Q82 4 63 12C38 22 26 17 2 25Z" />
              </svg>
              AutoCare
            </div>
            <div className="signup-cover-copy">
              <h2>Car care,<br />made simple.</h2>
              <p>Book services and keep your vehicle records in one place.</p>
            </div>
          </aside>
        )}

        <section className="form-panel">
          {page !== "login" && page !== "register" && (
            <Link className="brand brand--form" to="/" aria-label="AutoCare home">
              {/* <span className="brand-name">Auto<span>Care</span></span>
              <span className="brand-tagline">Service · Repair · Drive Better</span> */}
            </Link>
          )}

          <div className="form-card">
            {page === "login" && (
              <><Login
                form={form}
                errors={errors}
                message={message}
                updateField={updateField}
                onSubmit={handleLogin}
                submitting={submitting}
                onForgotPassword={() => goTo("forgot")}
                onRegister={() => {
                  goTo("register");
                }}
                showPassword={showPassword}
                onTogglePassword={() =>
                  setShowPassword((previous) => !previous)
                }
              /><GoogleSignIn onCredential={handleGoogle} /></>
            )}

            {page === "register" && (
              <><Register
                form={form}
                errors={errors}
                message={message}
                updateField={updateField}
                onSubmit={handleRegister}
                submitting={submitting}
                onBackToLogin={() => goTo("login")}
                showPassword={showPassword}
                onTogglePassword={() =>
                  setShowPassword((previous) => !previous)
                }
                showConfirmPassword={showConfirmPassword}
                onToggleConfirmPassword={() =>
                  setShowConfirmPassword((previous) => !previous)
                }
              /><GoogleSignIn onCredential={handleGoogle} /></>
            )}

            {page === "otp" && (
              <OtpVerification
                email={form.email}
                otp={otp}
                errors={errors}
                message={otpMessage}
                onBack={() => { setVerifying(false); setErrors({}); }}
                onChange={handleOtpChange}
                onKeyDown={handleOtpKeyDown}
                onSubmit={handleOtpSubmit}
                onResend={async () => {
                  try {
                    await apiRequest("/api/auth/register/start", { method: "POST", body: {
                      firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password,
                    } });
                    setOtp(["", "", "", "", "", ""]); setOtpMessage("A new code was sent.");
                  } catch (error) { setOtpMessage(error.message || "Unable to resend code."); }
                }}
              />
            )}

            {page === "forgot" && (
              <ForgotPassword
                submitting={submitting}
                form={form}
                errors={errors}
                message={message}
                updateField={updateField}
                onSubmit={handleForgotPassword}
                onBackToLogin={() => goTo("login")}
              />
            )}
          </div>
        </section>
      </section>
    </main>
  );
}

export default AuthPage;
