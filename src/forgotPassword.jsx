import {
  FaArrowLeft,
  FaArrowRight,
  FaEnvelope,
} from "react-icons/fa";
import AuthField from "./AuthField.jsx";

function ForgotPassword({
  form,
  errors,
  message,
  updateField,
  onSubmit,
  onBackToLogin,
  submitting,
}) {
  return (
    <>
      <button type="button" className="back-link" onClick={onBackToLogin}>
        <FaArrowLeft /> Back to login
      </button>

      <div className="form-heading">
        <h2>Forgot password?</h2>
        <p>Enter your email address to start recovering your account.</p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <AuthField
          name="email"
          label="Email address"
          placeholder="Enter your registered email"
          icon={<FaEnvelope />}
          type="email"
          autoComplete="email"
          form={form}
          errors={errors}
          onChange={updateField}
        />

        {message && <div className="alert alert-info py-2">{message}</div>}

        <button type="submit" className="btn primary-btn" disabled={submitting}>
          {submitting?"Sending...":"Send reset link"} <FaArrowRight />
        </button>
      </form>
    </>
  );
}

export default ForgotPassword;
