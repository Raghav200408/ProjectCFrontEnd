import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AccountProfileLayout from "../components/portal/AccountProfileLayout.jsx";
import { updateCustomer } from "../services/customerService.js";
import { apiRequest } from "../services/apiClient.js";
import { clearSession, setSessionUser, useSessionUser } from "../services/session.js";

export default function CustomerProfile() {
  const user = useSessionUser();
  const customerId = user.id ?? user.userId;
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
  });
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [changingEmail, setChangingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [code, setCode] = useState("");
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setMessage("");
    setMessageIsError(false);
    if (form.phone.trim() && !/^[0-9]{10}$/.test(form.phone.trim())) {
      setMessageIsError(true);
      setMessage("Enter a valid 10-digit phone number.");
      return;
    }
    setSaving(true);

    try {
      if (form.email.trim().toLowerCase() !== (user.email || "").toLowerCase()) {
        const saved = await updateCustomer(customerId, { ...form, email: user.email });
        setSessionUser({ ...user, ...saved, userId: saved.id });
        await apiRequest("/api/auth/email-change/start", { method: "POST", body: { email: form.email.trim() } });
        setPendingEmail(form.email.trim()); setCode("");
        setMessage("Enter the code sent to your new email address.");
        return;
      }
      const saved = await updateCustomer(customerId, form);
      setSessionUser({ ...user, ...saved, userId: saved.id });
      setMessage("Profile updated successfully.");
    } catch (error) {
      setMessageIsError(true);
      setMessage(error.message || "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const verifyEmail = async (event) => {
    event.preventDefault();
    setSaving(true); setMessage("");
    try {
      await apiRequest("/api/auth/email-change/verify", { method: "POST", body: { email: pendingEmail, code } });
      clearSession("Email updated. Sign in using your new email address.");
      navigate("/login", { replace: true });
    } catch (error) { setMessageIsError(true); setMessage(error.message || "Unable to verify email."); }
    finally { setSaving(false); }
  };
  const startEmailChange = async (event) => {
    event.preventDefault();
    setSaving(true); setMessage(""); setMessageIsError(false);
    try {
      await apiRequest("/api/auth/email-change/start", { method: "POST", body: { email: newEmail.trim() } });
      setPendingEmail(newEmail.trim()); setCode("");
    } catch (error) { setMessageIsError(true); setMessage(error.message || "Unable to send verification code."); }
    finally { setSaving(false); }
  };
  if (pendingEmail) return <section className="customer-modal-actions" style={{ display: "block", maxWidth: 480, margin: "32px auto" }}>
    <h2>Verify your new email</h2><p>Enter the six digit code sent to {pendingEmail}.</p>
    {message && <p role={messageIsError ? "alert" : "status"}>{message}</p>}
    <form onSubmit={verifyEmail}><label>Verification code <input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} /></label>
      <div className="customer-modal-actions"><button type="button" disabled={saving} onClick={() => { setPendingEmail(""); setMessage(""); setMessageIsError(false); }}>Back</button>
      <button type="button" disabled={saving} onClick={async () => {
        setSaving(true);
        try { await apiRequest("/api/auth/email-change/start", { method: "POST", body: { email: pendingEmail } }); setMessageIsError(false); setMessage("New code sent."); }
        catch (error) { setMessageIsError(true); setMessage(error.message); }
        finally { setSaving(false); }
      }}>Resend code</button>
      <button type="submit" className="customer-primary" disabled={saving}>Verify email</button></div></form>
  </section>;
  if (changingEmail) return <section className="customer-modal-actions" style={{ display: "block", maxWidth: 480, margin: "32px auto" }}>
    <h2>Change email</h2><p>Current email {user.email}</p>
    {message && <p role={messageIsError ? "alert" : "status"}>{message}</p>}
    <form onSubmit={startEmailChange}><label>New email <input type="email" required value={newEmail} onChange={(event) => setNewEmail(event.target.value)} /></label>
      <div className="customer-modal-actions"><button type="button" disabled={saving} onClick={() => { setChangingEmail(false); setMessage(""); }}>Cancel</button>
      <button type="submit" className="customer-primary" disabled={saving}>{saving ? "Sending…" : "Send verification code"}</button></div></form>
  </section>;
  return <AccountProfileLayout user={user} roleLabel="Customer" form={form}
    readOnly onChangeEmail={() => { setChangingEmail(true); setNewEmail(""); setMessage(""); setMessageIsError(false); }}
    setForm={setForm} message={message} messageIsError={messageIsError} loading={false} saving={saving} onSubmit={save} />;
}
