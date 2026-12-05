import { useState } from "react";
import ProfileLayout from "../components/portal/ProfileLayout.jsx";
import { updateCustomer } from "../services/customerService.js";
import { setSessionUser, useSessionUser } from "../services/session.js";

export default function CustomerProfile() {
  const user = useSessionUser();
  const [form, setForm] = useState({
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
  });
  const [message, setMessage] = useState("");

  const save = async (event) => {
    event.preventDefault();
    setMessage("");

    try {
      const saved = await updateCustomer(user.id ?? user.userId, form);
      setSessionUser({ ...user, ...saved, userId: saved.id });
      setMessage("Profile updated successfully.");
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <div className="customer-portal">
      <ProfileLayout
        user={user}
        roleLabel="Customer"
        form={form}
        setForm={setForm}
        message={message}
        loading={false}
        onSubmit={save}
      />
    </div>
  );
}
