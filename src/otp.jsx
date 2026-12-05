import {
  FaArrowLeft,
  FaArrowRight,
  FaEnvelope,
} from "react-icons/fa";

function OtpVerification({
  email,
  otp,
  errors,
  message,
  onBack,
  onChange,
  onKeyDown,
  onSubmit,
  onResend,
}) {
  return (
    <>
      <button type="button" className="back-link" onClick={onBack}>
        <FaArrowLeft /> Back to registration
      </button>

      <div className="otp-icon">
        <FaEnvelope />
      </div>

      <div className="form-heading text-center">
        <h2>Verify Your Email</h2>
        <p>
          Enter the 6-digit OTP sent to
          <br />
          <strong className="email-highlight">{email}</strong>
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <div className="otp-inputs">
          {otp.map((digit, index) => (
            <input
              key={index}
              id={`otp-${index}`}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={1}
              className={`form-control otp-box ${
                errors.otp ? "is-invalid" : ""
              }`}
              aria-label={`OTP digit ${index + 1}`}
              value={digit}
              onChange={(event) => onChange(index, event.target.value)}
              onKeyDown={(event) => onKeyDown(index, event)}
            />
          ))}
        </div>

        {errors.otp && (
          <div className="text-danger small text-center mb-3">
            {errors.otp}
          </div>
        )}

        {message && <div className="alert alert-info py-2">{message}</div>}

        <button type="submit" className="btn primary-btn">
          Verify OTP <FaArrowRight />
        </button>
      </form>

      <div className="form-bottom">
        Didn&apos;t receive the code?{" "}
        <button type="button" className="text-link" onClick={onResend}>
          Resend OTP
        </button>
      </div>
    </>
  );
}

export default OtpVerification;
