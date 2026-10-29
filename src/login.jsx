import {
  FaArrowRight,
  FaEnvelope,
  FaLock,
} from "react-icons/fa";
import AuthField from "./AuthField.jsx";

function Login({
  form,
  errors,
  message,
  updateField,
  onSubmit,
  submitting = false,
  onForgotPassword,
  onRegister,
  showPassword,
  onTogglePassword,
}) {
  return (
    <>
      <div className="form-heading">
        <h2>Welcome Back</h2>
        <p>
          Sign in to your account to book a service, track your repairs and more.
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <AuthField
          name="email"
          label="Email address"
          placeholder="Enter your email address"
          icon={<FaEnvelope />}
          type="email"
          autoComplete="email"
          form={form}
          errors={errors}
          onChange={updateField}
        />

        <AuthField
          name="password"
          label="Password"
          placeholder="Enter your password"
          icon={<FaLock />}
          passwordToggle
          toggleValue={showPassword}
          onToggle={onTogglePassword}
          autoComplete="current-password"
          form={form}
          errors={errors}
          onChange={updateField}
        />

        <div className="d-flex justify-content-end mb-4">
          <button
            type="button"
            className="text-link"
            onClick={onForgotPassword}
          >
            Forgot password?
          </button>
        </div>

        {message && <div className="alert alert-info py-2">{message}</div>}

        <button type="submit" className="btn primary-btn" disabled={submitting}>
          Login <FaArrowRight />
        </button>
      </form>

      <div className="form-bottom">
        Don&apos;t have an account?{" "}
        <button type="button" className="text-link" onClick={onRegister}>
          Create Your Account
        </button>
      </div>
    </>
  );
}

export default Login;
