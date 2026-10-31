import { useEffect, useRef, useState } from "react";
import { createCustomerVehicle, updateCustomerVehicle } from "../services/customerService.js";

function AddVehicleModal({ customer, vehicle: existingVehicle, onClose, onCreated, embedded = false, onBusyChange }) {
  const dialog = useRef(null);
  const busy = useRef(false);
  const [form, setForm] = useState(() => Object.fromEntries(
    ["make", "model", "manufacturingYear", "registrationNumber", "registrationRegion", "series", "variant", "colour", "status"]
      .map((field) => [field, String(existingVehicle?.[field] ?? (field === "status" ? "active" : ""))])));
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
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
    busy.current = true; setSubmitting(true); setError(""); setErrors({});
    onBusyChange?.(true);
    try {
      const fields = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
      fields.manufacturingYear = Number(form.manufacturingYear);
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
