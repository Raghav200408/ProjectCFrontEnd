import { FaUser } from "react-icons/fa";
import Skeleton from "../Skeleton.jsx";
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
  navigation,
  activeSectionContent,
  profilePhoto,
}) {
  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <>
      <PageHeader
        title="My Profile"
        subtitle={navigation ? "Manage your account information and preferences." : "Manage your account information."}
      />
      <div className={navigation ? "cp-profile cp-profile-reference" : "cp-profile"}>
        {navigation ?? <aside>
          <span><FaUser /></span>
          <strong>{user.firstName} {user.lastName}</strong>
          <small>{roleLabel}</small>
        </aside>}
        {activeSectionContent}
        <form hidden={Boolean(activeSectionContent)} onSubmit={onSubmit}>
          <h2>Personal Information</h2>
          {profilePhoto}
          {message && <div className="cp-message">{message}</div>}
          {loading ? (
            <Skeleton variant="form" label={`Loading ${roleLabel.toLowerCase()} profile`} />
          ) : (
            <>
              <div className="cp-form-row">
                <label>
                  <span>First name<span className="required-mark" aria-hidden="true">*</span></span>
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
                  <span>Email<span className="required-mark" aria-hidden="true">*</span></span>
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
