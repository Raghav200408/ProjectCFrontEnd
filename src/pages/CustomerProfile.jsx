import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AccountProfileLayout from "../components/portal/AccountProfileLayout.jsx";
import { updateCustomer } from "../services/customerService.js";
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
      const saved = await updateCustomer(customerId, form);
      if (saved.email !== user.email) {
        clearSession("Email updated. Sign in using your new email address.");
        navigate("/login", { replace: true });
        return;
      }
      setSessionUser({ ...user, ...saved, userId: saved.id });
      setMessage("Profile updated successfully.");
    } catch (error) {
      setMessageIsError(true);
      setMessage(error.message || "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  };

  return <AccountProfileLayout user={user} roleLabel="Customer" form={form}
    setForm={setForm} message={message} messageIsError={messageIsError} loading={false} saving={saving} onSubmit={save} />;
}
