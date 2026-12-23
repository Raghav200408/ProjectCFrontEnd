import {
  FaArrowRight,
  FaEnvelope,
  FaLock,
  FaPhone,
  FaUser,
} from "react-icons/fa";
import AuthField from "./AuthField.jsx";

function Register({
  form,
  errors,
  message,
  updateField,
  onSubmit,
  submitting = false,
  onBackToLogin,
  showPassword,
  onTogglePassword,
  showConfirmPassword,
  onToggleConfirmPassword,
}) {
  return (
    <>
      <div className="form-heading">
        <h1>Create your account</h1>
        <p>Enter your details to get started.</p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div className="signup-fields">
          <AuthField
            name="firstName"
            label="First name"
            placeholder="First name"
            icon={<FaUser />}
            autoComplete="given-name"
            form={form}
            errors={errors}
            onChange={updateField}
          />

          <AuthField
            name="lastName"
            label="Last name"
            placeholder="Last name"
            icon={<FaUser />}
            autoComplete="family-name"
            form={form}
            errors={errors}
            onChange={updateField}
          />

          <AuthField
            name="email"
            label="Email address"
            placeholder="you@example.com"
            icon={<FaEnvelope />}
            type="email"
            autoComplete="email"
            form={form}
            errors={errors}
            onChange={updateField}
          />

          <AuthField
            name="phone"
            label="Phone number"
            placeholder="10-digit mobile number"
            icon={<FaPhone />}
            type="tel"
            autoComplete="tel-national"
            maxLength={10}
            form={form}
            errors={errors}
            onChange={updateField}
          />

          <AuthField
            name="password"
            label="Password"
            placeholder="Min. 8 characters"
            icon={<FaLock />}
            passwordToggle
            toggleValue={showPassword}
            onToggle={onTogglePassword}
            autoComplete="new-password"
            form={form}
            errors={errors}
            onChange={updateField}
          />

          <AuthField
            name="confirmPassword"
            label="Confirm password"
            placeholder="Re-enter password"
            icon={<FaLock />}
            passwordToggle
            toggleValue={showConfirmPassword}
            onToggle={onToggleConfirmPassword}
            autoComplete="new-password"
            form={form}
            errors={errors}
            onChange={updateField}
          />
        </div>

        {message && <div className="alert alert-info py-2">{message}</div>}

        <button type="submit" className="btn primary-btn" disabled={submitting}>
          Create account <FaArrowRight aria-hidden="true" />
        </button>
      </form>

      <div className="form-bottom">
        Already have an account?{" "}
        <button type="button" className="text-link" onClick={onBackToLogin}>
          Log in
        </button>
      </div>
    </>
  );
}

export default Register;
