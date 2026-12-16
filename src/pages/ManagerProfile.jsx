import { CalendarInput } from "../components/portal/PortalUi.jsx";
import { useEffect, useState } from "react";
import AccountProfileLayout from "../components/portal/AccountProfileLayout.jsx";
import { apiRequest } from "../services/apiClient.js";
import { setSessionUser, useSessionUser } from "../services/session.js";

export default function ManagerProfile() {
  const user = useSessionUser();
  const id = user.id ?? user.userId;
  const [form, setForm] = useState({
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
    employeeCode: "",
    joiningDate: "",
    designation: "",
    department: "",
  });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    apiRequest(`/api/users/${id}/manager-profile`)
      .then((profile) => {
        if (!active) return;
        setForm({
          firstName: profile.firstName || "",
          lastName: profile.lastName || "",
          email: profile.email || "",
          phone: profile.phone || "",
          employeeCode: profile.employeeCode || "",
          joiningDate: profile.joiningDate || "",
          designation: profile.designation || "",
          department: profile.department || "",
        });
      })
      .catch((error) => {
        if (active) setMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const save = async (event) => {
    event.preventDefault();
    setMessage("");

    try {
      const saved = await apiRequest(`/api/users/${id}/manager-profile`, {
        method: "PUT",
        body: form,
      });
      setSessionUser({ ...user, ...saved, userId: saved.id });
      setMessage("Profile updated successfully.");
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <AccountProfileLayout
        user={user}
        roleLabel="Manager"
        form={form}
        setForm={setForm}
        message={message}
        loading={loading}
        onSubmit={save}
      >
        <div className="cp-form-row">
          <label>
            <span>Employee code<span className="required-mark" aria-hidden="true">*</span></span>
            <input
              required
              value={form.employeeCode}
              onChange={(event) =>
                setForm({ ...form, employeeCode: event.target.value })
              }
            />
          </label>
          <label>
            Joining date
            <CalendarInput
              type="date"
              value={form.joiningDate}
              onChange={(event) =>
                setForm({ ...form, joiningDate: event.target.value })
              }
            />
          </label>
        </div>
        <div className="cp-form-row">
          <label>
            Designation
            <input
              value={form.designation}
              onChange={(event) =>
                setForm({ ...form, designation: event.target.value })
              }
            />
          </label>
          <label>
            Department
            <input
              value={form.department}
              onChange={(event) =>
                setForm({ ...form, department: event.target.value })
              }
            />
          </label>
        </div>
    </AccountProfileLayout>
  );
}
