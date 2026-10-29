import {
  FaArrowLeft,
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
      <button type="button" className="back-link" onClick={onBackToLogin}>
        <FaArrowLeft /> Back to login
      </button>

      <div className="form-heading">
        <h2>Create Your Account</h2>
        <p>Join us and get your car serviced with ease.</p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div className="row">
          <div className="col-md-6">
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
          </div>

          <div className="col-md-6">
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
          </div>
        </div>

        <AuthField
          name="email"
          label="Email address"
          placeholder="Enter your email"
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
          placeholder="Minimum 8 characters"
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
          placeholder="Re-enter your password"
          icon={<FaLock />}
          passwordToggle
          toggleValue={showConfirmPassword}
          onToggle={onToggleConfirmPassword}
          autoComplete="new-password"
          form={form}
          errors={errors}
          onChange={updateField}
        />

        {message && <div className="alert alert-info py-2">{message}</div>}

        <button type="submit" className="btn primary-btn" disabled={submitting}>
          Register <FaArrowRight />
        </button>
      </form>

      <div className="form-bottom">
        Already registered?{" "}
        <button type="button" className="text-link" onClick={onBackToLogin}>
          Login
        </button>
      </div>
    </>
  );
}

export default Register;
