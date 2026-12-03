import { useEffect, useRef, useState } from "react";
import { createCustomerVehicle, updateCustomerVehicle } from "../services/customerService.js";

const VEHICLE_DROPDOWNS = [
  { name: "fuel", label: "Fuel", options: [
    ["petrol", "Petrol"], ["diesel", "Diesel"], ["electric", "Electric"], ["cng", "CNG"],
  ] },
  { name: "driveType", label: "Drive type", options: [
    ["front_wheel_drive", "Front-wheel drive"],
    ["rear_wheel_drive", "Rear-wheel drive"],
    ["all_wheel_drive", "All-wheel drive (AWD)"],
    ["4x4", "4x4"],
  ] },
  { name: "transmission", label: "Transmission", options: [
    ["automatic", "Automatic"], ["manual", "Manual"],
  ] },
  { name: "body", label: "Body type", options: [
    ["hatchback", "Hatchback"], ["sedan", "Sedan"], ["suv", "SUV"],
    ["mpv", "MPV"], ["pickup_truck", "Pickup truck"],
  ] },
  { name: "capacityCC", label: "Engine capacity (cc)", options: [
    ["1000", "1000 cc"], ["1200", "1200 cc"], ["1500", "1500 cc"],
    ["2000", "2000 cc"], ["2200", "2200 cc"], ["2500", "2500 cc"],
    ["2600", "2600 cc"], ["3000", "3000 cc"],
  ] },
];

function AddVehicleModal({ customer, vehicle: existingVehicle, onClose, onCreated, embedded = false, onBusyChange }) {
  const dialog = useRef(null);
  const busy = useRef(false);
  const [form, setForm] = useState(() => Object.fromEntries(
    ["make", "model", "manufacturingYear", "registrationNumber", "registrationRegion", "series", "variant", "colour", "fuel", "driveType", "transmission", "body", "capacityCC", "status"]
      .map((field) => [field, String(existingVehicle?.[field] ?? (field === "status" ? "active" : ""))])));
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [imageBase64, setImageBase64] = useState(existingVehicle?.imageBase64 ?? "");
  useEffect(() => {
    if (embedded) {
      dialog.current.querySelector("input")?.focus();
      return;
    }
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal(); document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, [embedded]);
  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    if (!form.make.trim() || !form.model.trim()) { setError("Make and model are required."); return; }
    if (VEHICLE_DROPDOWNS.some(({ name }) => !form[name])) {
      setError("Select fuel, drive type, transmission, body type, and engine capacity.");
      return;
    }
    if (!imageBase64) { setError("Vehicle picture is required."); return; }
    busy.current = true; setSubmitting(true); setError(""); setErrors({});
    onBusyChange?.(true);
    try {
      const fields = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
      fields.manufacturingYear = Number(form.manufacturingYear);
      fields.capacityCC = Number(form.capacityCC);
      fields.imageBase64 = imageBase64;
      const vehicle = existingVehicle
        ? await updateCustomerVehicle(customer.id, existingVehicle.id, fields)
        : await createCustomerVehicle(customer.id, fields);
      onBusyChange?.(false);
      onCreated(vehicle);
    } catch (failure) {
      setError(failure.message || "Unable to save vehicle."); setErrors(failure.fieldErrors || {});
      busy.current = false; setSubmitting(false);
      onBusyChange?.(false);
    }
  };
  const selectImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP vehicle picture.");
      event.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Vehicle picture must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(String(reader.result));
      setError("");
      setErrors({});
    };
    reader.onerror = () => setError("Unable to read the selected vehicle picture.");
    reader.readAsDataURL(file);
  };
  const Container = embedded ? "div" : "dialog";
  return (
    <Container ref={dialog} className={embedded ? "customer-embedded-form" : "customer-modal"}
      {...(!embedded ? { "aria-labelledby": "add-vehicle-title", onCancel: (event) => { event.preventDefault(); if (!busy.current) onClose(); } } : {})}>
      {!embedded && <div className="customer-modal-header"><h2 id="add-vehicle-title">{existingVehicle ? "Edit Vehicle" : "Add Vehicle"}</h2>
        <button type="button" aria-label="Close vehicle form" disabled={submitting} onClick={onClose}>×</button></div>}
      <p>Customer: {customer.firstName} {customer.lastName}</p>
      {error && <div className="customer-error" role="alert"><p>{error}</p>
        {Object.entries(errors).map(([field, message]) => <p key={field}>{field}: {message}</p>)}
      </div>}
      <form onSubmit={submit}>
        <fieldset className="customer-form" disabled={submitting}>
          {[
            { name: "make", label: "Make", required: true, maxLength: 100 },
            { name: "model", label: "Model", required: true, maxLength: 100 },
            { name: "manufacturingYear", label: "Manufacturing year", required: true, type: "number", min: 1900, max: 2200, step: 1 },
            { name: "registrationNumber", label: "Registration number", maxLength: 30 },
            { name: "registrationRegion", label: "Registration region", maxLength: 50 },
            { name: "series", label: "Series", maxLength: 100 },
            { name: "variant", label: "Variant", maxLength: 100 },
            { name: "colour", label: "Colour", maxLength: 50 },
          ].map(({ name, label, ...props }) => <label key={name}>{label}{props.required ? " *" : ""}
            <input {...props} name={name} value={form[name]} onChange={(event) => {
              setForm((previous) => ({ ...previous, [name]: event.target.value })); setError(""); setErrors({});
            }} />
          </label>)}
          {VEHICLE_DROPDOWNS.map(({ name, label, options }) => (
            <label key={name}>{label} *
              <select name={name} value={form[name]} required onChange={(event) => {
                setForm((previous) => ({ ...previous, [name]: event.target.value }));
                setError(""); setErrors({});
              }}>
                <option value="">Select {label.toLowerCase()}</option>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            </label>
          ))}
          <label className="vehicle-picture-field">Vehicle picture *
            <input type="file" accept="image/jpeg,image/png,image/webp" required={!imageBase64} onChange={selectImage} />
            <small>JPEG, PNG, or WebP. Maximum size: 2 MB.</small>
            {imageBase64 && <img className="vehicle-picture-preview" src={imageBase64} alt="Vehicle preview" />}
          </label>
          {existingVehicle && <label>Status
            <select value={form.status} onChange={(event) => {
              setForm((previous) => ({ ...previous, status: event.target.value })); setError(""); setErrors({});
            }}><option value="active">Active</option><option value="inactive">Inactive</option></select>
          </label>}
        </fieldset>
        <div className="customer-modal-actions"><button type="button" disabled={submitting} onClick={onClose}>Cancel</button>
          <button type="submit" className="customer-primary" disabled={submitting}>{submitting ? "Saving…" : existingVehicle ? "Save Changes" : "Add Vehicle"}</button></div>
      </form>
    </Container>
  );
}
export default AddVehicleModal;
