import PopupFormHeader from "./PopupFormHeader.jsx";
import Skeleton from "./Skeleton.jsx";
import { isDialogBackdropClick } from "./isDialogBackdropClick.js";
import { useEffect, useRef, useState } from "react";
import BookingDetailsModal from "./BookingDetailsModal.jsx";
import { registerCustomer } from "../services/userService.js";
import { getCustomerDetails, updateCustomer } from "../services/customerService.js";
import AddVehicleModal from "./AddVehicleModal.jsx";
import AddBookingModal from "./AddBookingModal.jsx";
import { bookingStatusLabel } from "../utils/bookingStatus.js";
import "../styles/Bookings.css";

function appointmentLabel(booking) {
  if (booking.scheduledAt) return new Date(booking.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const date = booking.preferredDate ? new Date(`${booking.preferredDate}T12:00:00`).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "Date not set";
  return `${date} · ${String(booking.preferredTime ?? "Time not set").replaceAll("_", " ")}`;
}

function CustomerModal({ customerId, onClose, onCreated, onUpdated, onActivityUpdated }) {
  const viewing = customerId != null;
  const dialog = useRef(null);
  const busy = useRef(false);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(viewing);
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState("");
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [viewingBookingId, setViewingBookingId] = useState(null);
  const [addingBooking, setAddingBooking] = useState(false);
  const [childBusy, setChildBusy] = useState(false);
  const childBusyRef = useRef(false);
  const childFormOpen = addingVehicle || addingBooking || editingVehicle !== null || viewingBookingId !== null;
  const setChildSubmitting = (value) => { childBusyRef.current = value; setChildBusy(value); };
  const backToCustomer = () => {
    if (childBusyRef.current) return;
    setAddingVehicle(false); setAddingBooking(false); setEditingVehicle(null); setViewingBookingId(null);
    requestAnimationFrame(() => dialog.current?.querySelector("h2")?.focus());
  };

  useEffect(() => {
    if (childFormOpen) dialog.current.scrollTop = 0;
  }, [childFormOpen]);

  const startEditing = () => {
    setForm({ firstName: details.customer.firstName ?? "", lastName: details.customer.lastName ?? "",
      email: details.customer.email ?? "", phone: details.customer.phone ?? "", password: "", confirmPassword: "" });
    setError(""); setErrors({}); setSuccess(""); setEditing(true);
  };
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "" });

  useEffect(() => {
    const element = dialog.current;
    const focus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal(); document.body.style.overflow = "hidden";
    return () => { element.close(); document.body.style.overflow = overflow; focus?.focus(); };
  }, []);

  useEffect(() => {
    if (!viewing) return;
    let cancelled = false;
    getCustomerDetails(customerId).then((data) => { if (!cancelled) setDetails(data); })
      .catch((failure) => { if (!cancelled) setError(failure.message || "Unable to load customer details."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [customerId, viewing, attempt]);

  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    if (!form.firstName.trim()) { setError("First name is required."); return; }
    if (!editing && form.password !== form.confirmPassword) { setError("Passwords do not match."); return; }
    if (!editing && new TextEncoder().encode(form.password).length > 72) { setError("Password must not exceed 72 UTF-8 bytes."); return; }
    busy.current = true; setSubmitting(true); setError(""); setErrors({});
    try {
      const fields = { ...form, firstName: form.firstName.trim(),
        lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone.trim() };
      if (editing) {
        const customer = await updateCustomer(customerId, fields);
        setDetails((previous) => ({ ...previous, customer }));
        setEditing(false); setSuccess("Customer updated successfully.");
        busy.current = false; setSubmitting(false);
        onUpdated(customer);
      } else {
        const customer = await registerCustomer(fields);
        onCreated(customer);
      }
    } catch (failure) {
      setError(failure.message || "Unable to save customer."); setErrors(failure.fieldErrors || {});
      busy.current = false; setSubmitting(false);
    }
  };
  const update = (event) => {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
    setError(""); setErrors({});
  };
  return (
    <dialog className="customer-modal" ref={dialog} aria-labelledby="customer-modal-title"
      onClick={(event) => {
        if (isDialogBackdropClick(event) && !busy.current && !childBusyRef.current) onClose();
      }}
      onCancel={(event) => { event.preventDefault(); if (!busy.current && !childBusyRef.current) { if (childFormOpen) backToCustomer(); else onClose(); } }}>
      {childFormOpen && <button type="button" className="customer-back-button" disabled={childBusy} onClick={backToCustomer}>← Back to Customer</button>}
      <PopupFormHeader title={viewingBookingId !== null ? "Booking Details" : editingVehicle ? "Edit Vehicle" : addingVehicle ? "Add Vehicle" : addingBooking ? "Add Booking" : editing ? "Edit Customer" : viewing ? "Customer Details" : "Add Customer"} titleId="customer-modal-title" titleTabIndex={-1} closeLabel="Close customer popup" disabled={submitting || childBusy} onClose={onClose} />
      {!childFormOpen && <>
      {error && <div role="alert" className="customer-error"><p>{error}</p>
        {Object.entries(errors).map(([field, message]) => <p key={field}>{field}: {message}</p>)}
        {viewing && !editing && <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>}
      </div>}
      {success && <p className="customer-success" role="status">{success}</p>}
      {viewing && !editing ? loading ? <Skeleton variant="form" label="Loading customer details" /> : details && <>
        <h3 className="customer-detail-name">{details.customer.firstName} {details.customer.lastName}</h3>
        <dl className="customer-detail-grid">
          <div><dt>Phone</dt><dd>{details.customer.phone || "—"}</dd></div>
          <div><dt>Email</dt><dd>{details.customer.email}</dd></div>
          <div><dt>Account status</dt><dd className="customer-status-value">{details.customer.status === "active" ? "Active" : details.customer.status || "Unknown"}</dd></div>
          <div><dt>Total bookings</dt><dd>{details.bookings.length}</dd></div>
        </dl>
        <div className="customer-section-heading"><h3>Vehicles ({details.vehicles.length})</h3>
          <button type="button" className="customer-view-button customer-primary" disabled={details.customer.status !== "active"}
            onClick={() => { setSuccess(""); setAddingVehicle(true); }}>+ Add Vehicle</button></div>
        {details.vehicles.length ? <ul className="customer-detail-list">{details.vehicles.map((vehicle) => <li key={vehicle.id}>
          <div className="customer-detail-row"><div className="customer-detail-row-main"><strong>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "Vehicle details unavailable"}</strong>
            <span>Registration: {vehicle.registrationNumber || "Not provided"} · {vehicle.status === "active" ? "Active" : vehicle.status || "Status unknown"}</span></div>
            <button type="button" className="customer-detail-action" aria-label={`Edit ${vehicle.make} ${vehicle.model} ${vehicle.registrationNumber ?? ""}`}
              onClick={() => { setSuccess(""); setEditingVehicle(vehicle); }}>Edit vehicle</button></div>
        </li>)}</ul> : <p>No vehicles registered.</p>}
        <div className="customer-section-heading"><h3>Bookings ({details.bookings.length})</h3>
          <button type="button" className="customer-view-button customer-primary"
            disabled={details.customer.status !== "active" || !details.vehicles.some((vehicle) => vehicle.status === "active")}
            title={!details.vehicles.some((vehicle) => vehicle.status === "active") ? "Add an active vehicle first" : undefined}
            onClick={() => { setSuccess(""); setAddingBooking(true); }}>+ Add Booking</button></div>
        {details.bookings.length ? <ul className="customer-detail-list">{details.bookings.map((booking) => {
          const vehicle = booking.vehicle || details.vehicles.find((item) => item.id === booking.vehicleId);
          const services = (booking.services?.length ? booking.services : [booking.service]).filter(Boolean).map((item) => item.name).filter(Boolean);
          return <li key={booking.id}><div className="customer-detail-row"><div className="customer-detail-row-main">
            <strong>{booking.bookingReference || `Booking #${booking.id}`}</strong>
            <span>{[vehicle?.make, vehicle?.model].filter(Boolean).join(" ") || "Vehicle details unavailable"}{vehicle?.registrationNumber ? ` · ${vehicle.registrationNumber}` : ""}</span>
            <span>{services.join(", ") || "Service details unavailable"}</span>
            <span>Appointment: {appointmentLabel(booking)}</span>
          </div><div className="customer-detail-row-side"><span className="customer-booking-status">{bookingStatusLabel(booking.status)}</span>
            {booking.rescheduledAt && <small className="booking-rescheduled-note">Rescheduled appointment</small>}
            <button type="button" className="customer-detail-action" aria-label={`View booking ${booking.bookingReference || booking.id}`}
              onClick={() => { setSuccess(""); setViewingBookingId(booking.id); }}>View booking</button></div></div>
        </li>; })}</ul> : <p>No bookings yet.</p>}
      </> : <form onSubmit={submit}>
        <fieldset className="customer-form" disabled={submitting}>
          <h3 className="popup-form-section">Contact details</h3>
          {[
            { name: "firstName", label: "First name", maxLength: 100, required: true, autoComplete: "given-name" },
            { name: "lastName", label: "Last name", maxLength: 100, autoComplete: "family-name" },
            { name: "email", label: "Email", type: "email", maxLength: 320, required: true, autoComplete: "off" },
            { name: "phone", label: "Phone", type: "tel", pattern: "[0-9]{10}", maxLength: 10, required: true, title: "Enter a 10-digit phone number", autoComplete: "off" },
            { name: "account-heading", section: "Account access" },
            { name: "password", label: "Password", type: "password", minLength: 8, maxLength: 72, required: true, autoComplete: "new-password" },
            { name: "confirmPassword", label: "Confirm password", type: "password", minLength: 8, maxLength: 72, required: true, autoComplete: "new-password" },
          ].filter((field) => !editing || !["account-heading", "password", "confirmPassword"].includes(field.name)).map(({ name, label, section, ...props }) => section
            ? <h3 key={name} className="popup-form-section">{section}</h3>
            : <label key={name}><span>{label}{props.required && <span className="required-mark" aria-hidden="true">*</span>}</span>
            <input {...props} name={name} value={form[name]} onChange={update} />
          </label>)}
        </fieldset>
        <div className="customer-modal-actions"><button type="button" disabled={submitting} onClick={() => {
          if (editing) { setEditing(false); setError(""); setErrors({}); } else onClose();
        }}>Cancel</button>
          <button type="submit" className="customer-primary" disabled={submitting}>{submitting ? "Saving…" : editing ? "Save Changes" : "Create Customer"}</button></div>
      </form>}
      {viewing && !editing && <div className="customer-modal-actions">
        {details && !loading && <button type="button" className="customer-primary" onClick={startEditing}>Edit Customer</button>}
        <button type="button" onClick={onClose}>Close</button></div>}
      </>}
      {(addingVehicle || editingVehicle) && <AddVehicleModal embedded vehicle={editingVehicle} onBusyChange={setChildSubmitting} customer={details.customer} onClose={backToCustomer} onCreated={(vehicle) => {
        const vehicles = editingVehicle ? details.vehicles.map((current) => current.id === vehicle.id ? vehicle : current) : [...details.vehicles, vehicle];
        setDetails((previous) => ({ ...previous, vehicles })); backToCustomer();
        setSuccess(editingVehicle ? "Vehicle updated successfully." : "Vehicle added successfully.");
        onActivityUpdated({ id: customerId, vehicles, totalBookings: details.bookings.length });
      }} />}
      {viewingBookingId !== null && <BookingDetailsModal embedded bookingId={viewingBookingId} onClose={backToCustomer} />}
      {addingBooking && <AddBookingModal embedded onBusyChange={setChildSubmitting} customer={details.customer} onClose={backToCustomer} onCreated={(booking) => {
        const bookings = [...details.bookings, booking];
        setDetails((previous) => ({ ...previous, bookings })); backToCustomer();
        setSuccess(`Booking ${booking.bookingReference} created successfully.`);
        onActivityUpdated({ id: customerId, vehicles: details.vehicles, totalBookings: bookings.length });
      }} />}
    </dialog>
  );
}
export default CustomerModal;
