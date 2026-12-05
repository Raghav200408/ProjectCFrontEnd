import { useEffect, useRef, useState } from "react";
import BookingDateField from "./BookingDateField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError } from "../utils/bookingDates.js";
import { getRole } from "../services/session.js";
import { createBooking, loadBookingOptions } from "../services/bookingService.js";

function AddBookingModal({ onClose, onCreated, customer: fixedCustomer, embedded = false, onBusyChange }) {
  const dialog = useRef(null);
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const holidays = useHolidays();
  // Only a manager may book more than 30 days ahead (the server checks this too).
  const customerRules = getRole() !== "manager";
  const [form, setForm] = useState({
    customerId: fixedCustomer ? String(fixedCustomer.id) : "", vehicleId: "", selection: "", preferredDate: "",
    preferredTime: "morning", preferredContactMethod: "phone",
    customerNotes: "", managerNotes: "",
  });

  useEffect(() => {
    if (embedded) return;
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [embedded]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fixedCustomer ? Promise.resolve([fixedCustomer]) : loadBookingOptions("/api/users?role=customer&status=active"),
      loadBookingOptions(`/api/vehicles?status=active${fixedCustomer ? `&customerId=${fixedCustomer.id}` : ""}`),
      loadBookingOptions("/api/serviceCatalogs?status=active"),
      loadBookingOptions("/api/services?status=active&individuallyBookable=true"),
    ]).then(([customers, vehicles, packages, services]) => {
      if (!cancelled) setOptions({ customers, vehicles, packages,
        services: services.filter((service) => service.catalogStatus === "active") });
    }).catch((failure) => {
      if (!cancelled) setError(failure.message || "Unable to load booking options.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt, fixedCustomer]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value,
      ...(name === "customerId" ? { vehicleId: "" } : {}) }));
    setFieldErrors({});
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const dateError = bookingDateError(form.preferredDate, { customer: customerRules, holidays });
    if (dateError) { setError(dateError); return; }
    setSubmitting(true);
    onBusyChange?.(true);
    setError("");
    setFieldErrors({});
    const [type, id] = form.selection.split(":");
    const { selection: _selection, ...fields } = form;
    try {
      const booking = await createBooking({ ...fields,
        customerId: Number(form.customerId), vehicleId: Number(form.vehicleId),
        [type === "package" ? "serviceCatalogId" : "serviceId"]: Number(id),
        status: "requested",
      });
      onBusyChange?.(false);
      onCreated(booking);
    } catch (failure) {
      setError(failure.message || "Unable to create booking.");
      setFieldErrors(failure.fieldErrors || {});
      setSubmitting(false);
      onBusyChange?.(false);
    }
  };

  const vehicles = options?.vehicles.filter((vehicle) => String(vehicle.customerId) === form.customerId) ?? [];
  const [selectionType, selectionId] = form.selection.split(":");
  const selectedService = (selectionType === "package" ? options?.packages : options?.services)
    ?.find((item) => String(item.id) === selectionId);

  const Container = embedded ? "div" : "dialog";
  return (
    <Container ref={dialog} className={embedded ? "customer-embedded-form" : "booking-modal"}
      {...(!embedded ? { "aria-labelledby": "add-booking-title", onCancel: (event) => { event.preventDefault(); if (!submitting) onClose(); } } : {})}>
      {!embedded && <div className="booking-modal-header">
        <div><h2 id="add-booking-title">Add Booking</h2><p>Create a customer service request.</p></div>
        <button type="button" aria-label="Close booking form" disabled={submitting} onClick={onClose}>×</button>
      </div>}
      {loading ? <p role="status">Loading customers, vehicles and services…</p> : (
        <>
          {error && <div className="booking-form-error" role="alert">
            <p>{error}</p>
            {Object.entries(fieldErrors).map(([field, message]) => <p key={field}>{field}: {message}</p>)}
            {!options && <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>}
          </div>}
          {options && <form onSubmit={submit}>
            <fieldset disabled={submitting} className="booking-form-fields">
              <label>Customer *<select name="customerId" value={form.customerId} onChange={updateField} required autoFocus={!fixedCustomer} disabled={!!fixedCustomer}>
                <option value="">Select customer</option>
                {options.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.firstName} {customer.lastName} — {customer.phone || customer.email}</option>)}
              </select></label>
              <label>Vehicle *<select name="vehicleId" value={form.vehicleId} onChange={updateField} required autoFocus={!!fixedCustomer} disabled={!form.customerId}>
                <option value="">{!form.customerId ? "Select customer first" : vehicles.length ? "Select vehicle" : "No active vehicles for this customer"}</option>
                {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.make} {vehicle.model} — {vehicle.registrationNumber}</option>)}
              </select></label>
              <label className="booking-form-wide">Service or package *<select name="selection" value={form.selection} onChange={updateField} required>
                <option value="">Select service or package</option>
                <optgroup label="Packages">{options.packages.map((item) => <option key={item.id} value={`package:${item.id}`}>{item.name}</option>)}</optgroup>
                <optgroup label="Individual services">{options.services.map((item) => <option key={item.id} value={`service:${item.id}`}>{item.name}</option>)}</optgroup>
              </select></label>
              {selectedService && <p className="booking-form-wide">Price: {selectedService.currency} {selectionType === "package" ? selectedService.packagePrice : selectedService.individualPrice}</p>}
              <BookingDateField label="Preferred date *" name="preferredDate" customer={customerRules} holidays={holidays}
                value={form.preferredDate} onChange={updateField} required />
              <label>Preferred time *<select name="preferredTime" value={form.preferredTime} onChange={updateField}>
                <option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="no_preference">No preference</option>
              </select></label>
              <label className="booking-form-wide">Contact method *<select name="preferredContactMethod" value={form.preferredContactMethod} onChange={updateField}>
                <option value="phone">Phone</option><option value="sms">SMS</option><option value="email">Email</option>
              </select></label>
              <label className="booking-form-wide">Customer notes<textarea name="customerNotes" rows={3} value={form.customerNotes} onChange={updateField} /></label>
              <label className="booking-form-wide">Manager notes<textarea name="managerNotes" rows={3} value={form.managerNotes} onChange={updateField} /></label>
            </fieldset>
            <div className="booking-modal-actions">
              <button type="button" disabled={submitting} onClick={onClose}>Cancel</button>
              <button type="submit" className="bookings-add-button" disabled={submitting}>{submitting ? "Creating…" : "Create Booking"}</button>
            </div>
          </form>}
        </>
      )}
    </Container>
  );
}

export default AddBookingModal;
