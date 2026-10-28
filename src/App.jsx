import { useState } from "react";
import {
  FaCarSide,
  FaShieldAlt,
  FaWrench,
} from "react-icons/fa";
import ForgotPassword from "./forgotPassword.jsx";
import Login from "./login.jsx";
import OtpVerification from "./otp.jsx";
import Register from "./register.jsx";
import "./App.css";

const initialForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
};

function App() {
  const [page, setPage] = useState("login");
  const [form, setForm] = useState(initialForm);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [otpMessage, setOtpMessage] = useState("");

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

  const goTo = (nextPage) => {
    setPage(nextPage);
    setErrors({});
    setMessage("");
    setOtpMessage("");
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

  const handleRegister = (event) => {
    event.preventDefault();

    const nextErrors = validateRegistration();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    // Frontend demonstration only.
    // Connect your registration API here later.
    setOtp(["", "", "", "", "", ""]);
    goTo("otp");
  };

  const handleLogin = (event) => {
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

    // Frontend demonstration only.
    // Connect your login API here later.
    setMessage("Form validated successfully. Connect your backend to log in.");
  };

  const handleForgotPassword = (event) => {
    event.preventDefault();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrors({
        email: "Enter a valid email address.",
      });
      return;
    }

    setErrors({});
    setMessage("Connect your backend to send a password reset link.");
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

  const handleOtpSubmit = (event) => {
    event.preventDefault();

    if (otp.some((digit) => digit === "")) {
      setErrors({ otp: "Please enter all 6 digits." });
      return;
    }

    // Actual OTP verification requires a backend API.
    setOtpMessage(
      "OTP entered successfully. Connect your backend to verify it.",
    );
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

        <section className="form-panel">
          {page !== "login" && (
            <a className="brand brand--form" href="/" aria-label="AutoCare home">
              {/* <span className="brand-name">Auto<span>Care</span></span>
              <span className="brand-tagline">Service · Repair · Drive Better</span> */}
            </a>
          )}

          <div className="form-card">
            {page === "login" && (
              <Login
                form={form}
                errors={errors}
                message={message}
                updateField={updateField}
                onSubmit={handleLogin}
                onForgotPassword={() => goTo("forgot")}
                onRegister={() => {
                  setForm(initialForm);
                  goTo("register");
                }}
                showPassword={showPassword}
                onTogglePassword={() =>
                  setShowPassword((previous) => !previous)
                }
              />
            )}

            {page === "register" && (
              <Register
                form={form}
                errors={errors}
                updateField={updateField}
                onSubmit={handleRegister}
                onBackToLogin={() => goTo("login")}
                showPassword={showPassword}
                onTogglePassword={() =>
                  setShowPassword((previous) => !previous)
                }
                showConfirmPassword={showConfirmPassword}
                onToggleConfirmPassword={() =>
                  setShowConfirmPassword((previous) => !previous)
                }
              />
            )}

            {page === "otp" && (
              <OtpVerification
                email={form.email}
                otp={otp}
                errors={errors}
                message={otpMessage}
                onBack={() => goTo("register")}
                onChange={handleOtpChange}
                onKeyDown={handleOtpKeyDown}
                onSubmit={handleOtpSubmit}
                onResend={() => {
                  setOtp(["", "", "", "", "", ""]);
                  setOtpMessage(
                    "Connect your backend to resend the email OTP.",
                  );
                }}
              />
            )}

            {page === "forgot" && (
              <ForgotPassword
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

export default App;
