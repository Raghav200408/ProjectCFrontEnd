import { useRef, useState } from "react";
import { Bell, CreditCard, LockKeyhole, LogOut, MapPin, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { clearSession } from "../../services/session.js";
import ProfileLayout from "./ProfileLayout.jsx";
import CustomerProfileSettings from "./CustomerProfileSettings.jsx";
import { saveCustomerProfilePreferences, useCustomerProfilePreferences } from "../../services/customerProfileService.js";

const profileSections = [
  ["Personal Information", UserRound],
  ["Notification Preferences", Bell],
  ["Saved Addresses", MapPin],
  ["Payment Methods", CreditCard],
  ["Change Password", LockKeyhole],
];

async function preparePhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG or WebP image up to 8 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    const edge = Math.min(bitmap.width, bitmap.height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 256, 256);
    context.drawImage(bitmap, (bitmap.width - edge) / 2, (bitmap.height - edge) / 2, edge, edge, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    bitmap.close();
  }
}

export default function AccountProfileLayout({ user, roleLabel, ...formProps }) {
  const navigate = useNavigate();
  const customerId = user.id ?? user.userId;
  const settings = useCustomerProfilePreferences(customerId);
  const sections = roleLabel === "Customer" ? profileSections
    : profileSections.filter(([label]) => label !== "Saved Addresses" && label !== "Payment Methods");

  const [section, setSection] = useState("Personal Information");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoStatus, setPhotoStatus] = useState(null);
  const photoInput = useRef(null);

  function savePreferences(changes) {
    saveCustomerProfilePreferences(customerId, changes);
  }

  async function savePhoto(file) {
    setPhotoStatus(null);
    setPhotoBusy(true);
    try {
      const profilePhoto = file ? await preparePhoto(file) : "";
      savePreferences({ profilePhoto });
      setPhotoStatus({ message: file ? "Photo saved in this browser." : "Photo removed." });
    } catch (error) {
      setPhotoStatus({ error: true, message: error.message });
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <div className="customer-portal cp-reference-page cp-profile-page">
      <ProfileLayout {...formProps} user={user} roleLabel={roleLabel}
        navigation={<nav className="cp-profile-nav" aria-label="Profile sections">
          {sections.map(([label, Icon]) => (
            <button key={label} type="button" onClick={() => setSection(label)}
              aria-current={section === label ? "true" : undefined}>
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
          <button type="button" className="cp-profile-logout" onClick={() => { clearSession(); navigate("/login", { replace: true }); }}>
            <LogOut size={17} aria-hidden="true" /> Logout
          </button>
        </nav>}
        activeSectionContent={section !== "Personal Information" &&
          <CustomerProfileSettings key={section} section={section} settings={settings}
            onSave={savePreferences} customer={roleLabel === "Customer"} />}
        profilePhoto={<div className="cp-profile-photo">
          {settings?.profilePhoto ? <img src={settings.profilePhoto} alt="Your profile photo" />
            : <span aria-hidden="true">{user.firstName?.trim().charAt(0).toUpperCase() || "?"}</span>}
          {!formProps.readOnly && <><input type="file" hidden ref={photoInput} aria-label="Profile photo"
            accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) savePhoto(file);
            }} />
          <button type="button" disabled={photoBusy} onClick={() => photoInput.current?.click()}>
            {photoBusy ? "Saving…" : "Change Photo"}
          </button>
          {settings?.profilePhoto && <button type="button" disabled={photoBusy} onClick={() => savePhoto(null)}>
            Remove Photo
          </button>}</>}
          {photoStatus && <small role={photoStatus.error ? "alert" : "status"}>{photoStatus.message}</small>}
        </div>}
      />
    </div>
  );
}
