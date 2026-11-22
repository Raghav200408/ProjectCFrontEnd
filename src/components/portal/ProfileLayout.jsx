import { FaUser } from "react-icons/fa";
import { PageHeader } from "./PortalUi.jsx";

export default function ProfileLayout({
  user,
  roleLabel,
  form,
  setForm,
  message,
  loading,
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
          <span><FaUser /></span>
          <strong>{user.firstName} {user.lastName}</strong>
          <small>{roleLabel}</small>
        </aside>
        <form onSubmit={onSubmit}>
          <h2>Personal Information</h2>
          {message && <div className="cp-message">{message}</div>}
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
                  pattern="[0-9]{10}"
                  value={form.phone || ""}
                  onChange={(event) => update("phone", event.target.value)}
                />
              </label>
              {children}
              <div className="cp-form-actions">
                <button>Save changes</button>
              </div>
            </>
          )}
        </form>
      </div>
    </>
  );
}
