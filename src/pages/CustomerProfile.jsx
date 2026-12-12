import { useState } from "react";
import ProfileLayout from "../components/portal/ProfileLayout.jsx";
import { updateCustomer } from "../services/customerService.js";
import { setSessionUser, useSessionUser } from "../services/session.js";
import "../styles/CustomerProfile.css";

export default function CustomerProfile() {
  const user = useSessionUser();
  const [form, setForm] = useState({
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
  });
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const initials = [user.firstName, user.lastName].map((part) => part?.trim()[0] || "").join("").toUpperCase();

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setMessage("");
    setMessageIsError(false);
    setSaving(true);

    try {
      const saved = await updateCustomer(user.id ?? user.userId, form);
      setSessionUser({ ...user, ...saved, userId: saved.id });
      setMessage("Profile updated successfully.");
    } catch (error) {
      setMessageIsError(true);
      setMessage(error.message || "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="customer-portal customer-profile">
      <ProfileLayout
        user={user}
        roleLabel="Customer"
        form={form}
        setForm={setForm}
        message={message}
        messageIsError={messageIsError}
        loading={false}
        saving={saving}
        avatar={initials}
        onSubmit={save}
      />
    </div>
  );
}
