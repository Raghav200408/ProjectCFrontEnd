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
  readOnly = false,
  onChangeEmail,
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
                    required readOnly={readOnly}
                    value={form.firstName}
                    onChange={(event) => update("firstName", event.target.value)}
                  />
                </label>
                <label>
                  Last name
                  <input
                    readOnly={readOnly}
                    value={form.lastName}
                    onChange={(event) => update("lastName", event.target.value)}
                  />
                </label>
              </div>
              <div className="cp-profile-contact">
                <div className={readOnly ? "cp-profile-email-row" : "cp-profile-email-field"}>
                <label>
                  <span>Email{!readOnly && <span className="required-mark" aria-hidden="true">*</span>}</span>
                  <input
                    required readOnly={readOnly}
                    type="email"
                    value={form.email}
                    onChange={(event) => update("email", event.target.value)}
                  />
                </label>
                {readOnly && onChangeEmail && <button type="button" className="cp-profile-change-email" onClick={onChangeEmail}>Change email</button>}
                </div>
                <label>
                  Phone
                  <input
                    readOnly={readOnly}
                    type="tel"
                    pattern="[0-9]{10}"
                    value={form.phone || ""}
                    onChange={(event) => update("phone", event.target.value)}
                  />
                </label>
              </div>
              {children}
              {!readOnly && <div className="cp-form-actions">
                <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
              </div>}
            </>
          )}
        </form>
      </div>
    </>
  );
}
