import { FaEye, FaEyeSlash } from "react-icons/fa";

function AuthField({
  name,
  label,
  placeholder,
  icon,
  form,
  errors,
  onChange,
  type = "text",
  passwordToggle = false,
  toggleValue = false,
  onToggle,
  autoComplete,
  maxLength,
}) {
  const error = errors[name];

  return (
    <div className="mb-3">
      <label htmlFor={name} className="form-label">
        {label}<span className="required-mark" aria-hidden="true">*</span>
      </label>

      <div className="input-group input-wrapper">
        <span className="input-group-text input-icon">{icon}</span>

        <input
          id={name}
          name={name}
          type={passwordToggle ? (toggleValue ? "text" : "password") : type}
          className={`form-control custom-input ${error ? "is-invalid" : ""}`}
          placeholder={placeholder}
          value={form[name]}
          onChange={onChange}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          required
        />

        {passwordToggle && (
          <button
            type="button"
            className="input-group-text password-toggle"
            onClick={onToggle}
            aria-label={toggleValue ? "Hide password" : "Show password"}
          >
            {toggleValue ? <FaEyeSlash /> : <FaEye />}
          </button>
        )}
      </div>

      {error && <div className="invalid-feedback d-block">{error}</div>}
    </div>
  );
}

export default AuthField;
