import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { resetPassword } from "../services/authService.js";
import { useToastMessage } from "../hooks/useToastMessage.js";
import "./ResetPassword.css";
export default function ResetPassword() {
  const [params] = useSearchParams(),
    token = params.get("token");
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  const [, setMessage] = useToastMessage();
  async function submit(event) {
    event.preventDefault();
    if (password.length < 8 || password.length > 72)
      return setMessage("Password must be 8 to 72 characters.");
    if (password !== confirm) return setMessage("Passwords do not match.");
    setBusy(true);
    setMessage("");
    try {
      await resetPassword(token, password);
      setDone(true);
      setMessage("Password reset successfully. You can now log in.", "success");
    } catch (error) {
      setMessage(
        error.message || "Could not reset password. Request a new link.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="reset-page">
      <section className="reset-card">
        <div className="reset-icon" aria-hidden="true">🔒</div>
        <h1>Reset password</h1>
        <p className="reset-intro">Choose a new password for your AutoCare account.</p>
        {!token ? (
          <p>Reset link is missing its token.</p>
        ) : (
          !done && (
            <form className="reset-form" onSubmit={submit}>
              <label>
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <span className="reset-hint">Use 8 to 72 characters.</span>
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </label>
              <button type="submit" className="reset-submit" disabled={busy}>
                {busy ? "Saving..." : "Reset password"}
              </button>
            </form>
          )
        )}
        <Link className="reset-link" to={done ? "/login" : "/forgot-password"}>
          {done ? "Go to login" : "Request a new link"}
        </Link>
      </section>
    </main>
  );
}
