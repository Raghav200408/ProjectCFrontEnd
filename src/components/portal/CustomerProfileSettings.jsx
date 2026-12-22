import { useState } from "react";
import { confirmAction } from "../AppFeedback.jsx";
import { Bell, CreditCard, LockKeyhole, MapPin, Plus } from "lucide-react";
import { changePassword } from "../../services/authService.js";
import { notify } from "../AppFeedback.jsx";

const emptyAddress = { label: "", street: "", city: "", region: "", postalCode: "" };
const addressFields = [
  ["label", "Address label", 40, "", "e.g. Home"],
  ["street", "Street address", 160, "street-address", ""],
  ["city", "City", 80, "address-level2", ""],
  ["region", "State or region", 80, "address-level1", ""],
  ["postalCode", "Postal code", 20, "postal-code", ""],
];

export default function CustomerProfileSettings({ section, settings, onSave, customer }) {
  const [draft, setDraft] = useState(settings);
  const [editor, setEditor] = useState(null);
  const setFeedback = (feedback) => { if (feedback?.message) notify(feedback.message, feedback.error ? "error" : "success"); };
  const [passwords,setPasswords]=useState({current:"",next:"",confirm:""});
  const [savingPassword,setSavingPassword]=useState(false);
  const isPassword = section === "Change Password";
  const isAlerts = section === "Notification Preferences";
  const isAddresses = section === "Saved Addresses";
  const Icon = isPassword ? LockKeyhole : isAlerts ? Bell : isAddresses ? MapPin : CreditCard;
  const description = isPassword ? "Enter your current password to choose a new one."
    : isAlerts ? (customer
      ? "Choose which alerts appear on Profile, Support, and My Vehicles in this browser."
      : "Choose which alerts appear on Profile in this browser.")
    : isAddresses ? "Add or edit the addresses saved for this account on this browser."
    : "Save your preferred way to pay on this browser.";

  function save(changes, message) {
    try {
      onSave(changes);
      setFeedback({ message });
      return true;
    } catch (error) {
      setFeedback({ error: true, message: error.message });
      return false;
    }
  }

  function submit(event) {
    event.preventDefault();
    if (isAddresses) {
      const address = Object.fromEntries(Object.entries(editor.address).map(([key, value]) => [key, value.trim()]));
      if (Object.values(address).some((value) => !value)) {
        setFeedback({ error: true, message: "Complete every address field." });
        return;
      }
      const savedAddresses = editor.index === -1 ? [...settings.savedAddresses, address]
        : settings.savedAddresses.map((item, index) => index === editor.index ? address : item);
      if (save({ savedAddresses }, "Address saved.")) setEditor(null);
    } else {
      save(isAlerts ? { bookingAlerts: draft.bookingAlerts, pickupAlerts: draft.pickupAlerts }
        : { preferredPaymentMethod: draft.preferredPaymentMethod }, "Preferences saved.");
    }
  }

  function editAddress(index) {
    setEditor({ index, address: index === -1 ? emptyAddress : settings.savedAddresses[index] });
    setFeedback(null);
  }
  async function submitPassword(event){
    event.preventDefault();
    if(passwords.next.length<8||passwords.next.length>72)return setFeedback({error:true,message:"New password must be 8 to 72 characters."});
    if(passwords.next!==passwords.confirm)return setFeedback({error:true,message:"New passwords do not match."});
    setSavingPassword(true);setFeedback(null);
    try{await changePassword(passwords.current,passwords.next);setPasswords({current:"",next:"",confirm:""});setFeedback({message:"Password changed successfully."});}
    catch(error){setFeedback({error:true,message:error.message||"Could not change password."});}
    finally{setSavingPassword(false);}
  }

  return (
    <section className="cp-profile-settings">
      <header className="cp-profile-section-header">
        <div className="cp-profile-section-title">
          <span className="cp-profile-section-icon"><Icon size={19} aria-hidden="true" /></span>
          <div><h2>{section}</h2><p>{description}</p></div>
        </div>
        {isAddresses && !editor && settings.savedAddresses.length < 10 &&
          <button type="button" className="cp-primary" onClick={() => editAddress(-1)}>
            <Plus size={16} aria-hidden="true" /> Add address
          </button>}
      </header>
      {isPassword && <form className="cp-preference-form" onSubmit={submitPassword}>
        <label>Current password<input type="password" autoComplete="current-password" required value={passwords.current} onChange={event=>setPasswords({...passwords,current:event.target.value})}/></label>
        <label>New password<input type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={passwords.next} onChange={event=>setPasswords({...passwords,next:event.target.value})}/></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" required value={passwords.confirm} onChange={event=>setPasswords({...passwords,confirm:event.target.value})}/></label>
        <div className="cp-form-actions"><button type="submit" disabled={savingPassword}>{savingPassword?"Saving...":"Change password"}</button></div>
      </form>}
      {isAddresses && !editor && settings.savedAddresses.length === 0 && (
        <div className="cp-profile-address-empty">
          <MapPin size={22} aria-hidden="true" />
          <strong>No saved addresses yet</strong>
        </div>
      )}
      {isAddresses && settings.savedAddresses.map((item, index) => (
        <div className="cp-address-row" key={index}>
          <div><strong>{item.label}</strong><p>{item.street}, {item.city}, {item.region} {item.postalCode}</p></div>
          <div className="cp-address-actions">
            <button type="button" className="cp-row-action" onClick={() => editAddress(index)}>Edit</button>
            <button type="button" className="cp-row-action" onClick={async () => {
              if ((await confirmAction("Remove this saved address?", { confirmLabel: "Remove" })) &&
                save({ savedAddresses: settings.savedAddresses.filter((_, itemIndex) => itemIndex !== index) }, "Address removed.")) {
                setEditor(null);
              }
            }}>Remove</button>
          </div>
        </div>
      ))}
      {isAddresses && editor && <form className="cp-address-editor" onSubmit={submit}>
        <h3>{editor.index === -1 ? "New address" : "Edit address"}</h3>
        <div className="cp-address-fields">
          {addressFields.map(([name, label, maxLength, autoComplete, placeholder]) => (
            <label key={name}>
              <span>{label}<span className="required-mark" aria-hidden="true">*</span></span>
              <input required maxLength={maxLength} autoComplete={autoComplete || undefined}
                placeholder={placeholder || undefined} value={editor.address[name]}
                onChange={(event) => setEditor({ ...editor, address: { ...editor.address, [name]: event.target.value } })} />
            </label>
          ))}
        </div>
        <div className="cp-form-actions">
          <button type="button" className="cp-secondary" onClick={() => setEditor(null)}>Cancel</button>
          <button type="submit">Save address</button>
        </div>
      </form>}
      {!isAddresses && !isPassword && <form className="cp-preference-form" onSubmit={submit}>
        {isAlerts ? [["bookingAlerts", "Booking and service updates"], ["pickupAlerts", "Ready-for-pickup alerts"]].map(([name, label]) => (
          <label className="cp-profile-checkbox" key={name}>{label}
            <input type="checkbox" checked={draft[name]}
              onChange={(event) => setDraft({ ...draft, [name]: event.target.checked })} />
          </label>
        )) : <label>Preferred payment method
          <select value={draft.preferredPaymentMethod}
            onChange={(event) => setDraft({ ...draft, preferredPaymentMethod: event.target.value })}>
            <option>UPI</option><option>Cash</option><option>Card</option>
          </select>
        </label>}
        <div className="cp-form-actions"><button type="submit">Save preferences</button></div>
      </form>}
    </section>
  );
}
