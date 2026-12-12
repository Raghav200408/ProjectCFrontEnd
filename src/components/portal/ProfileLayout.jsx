import { FaUser } from "react-icons/fa";
import { PageHeader } from "./PortalUi.jsx";

export default function ProfileLayout({
  user,
  roleLabel,
  form,
  setForm,
  message,
  messageIsError = false,
  loading,
  saving = false,
  avatar,
  onSubmit,
  children,
}) {
  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <>
      <PageHeader
        title="My Profile"
        subtitle="Manage your account information."
      />
      <div className="cp-profile">
        <aside>
          <span aria-hidden="true">{avatar || <FaUser />}</span>
          <strong>{user.firstName} {user.lastName}</strong>
          <small>{roleLabel}</small>
        </aside>
        <form onSubmit={onSubmit}>
          <h2>Personal Information</h2>
          {message && <div className="cp-message" role={messageIsError ? "alert" : "status"}>{message}</div>}
          {loading ? (
            <p>Loading {roleLabel.toLowerCase()} profile…</p>
          ) : (
            <>
              <div className="cp-form-row">
                <label>
                  First name
                  <input
                    required
                    value={form.firstName}
                    onChange={(event) => update("firstName", event.target.value)}
                  />
                </label>
                <label>
                  Last name
                  <input
                    value={form.lastName}
                    onChange={(event) => update("lastName", event.target.value)}
                  />
                </label>
              </div>
              <div className="cp-profile-contact">
                <label>
                  Email
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(event) => update("email", event.target.value)}
                  />
                </label>
                <label>
                  Phone
                  <input
                    type="tel"
                    pattern="[0-9]{10}"
                    value={form.phone || ""}
                    onChange={(event) => update("phone", event.target.value)}
                  />
                </label>
              </div>
              {children}
              <div className="cp-form-actions">
                <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
              </div>
            </>
          )}
        </form>
      </div>
    </>
  );
}
