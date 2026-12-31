import PopupFormHeader from "./PopupFormHeader.jsx";
import Skeleton from "./Skeleton.jsx";
import { useEffect, useRef, useState } from "react";
import { createBooking, loadBookingOptions } from "../services/bookingService.js";
import BookingDateField from "./BookingDateField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError, bookingTimeError } from "../utils/bookingDates.js";
import { getRole } from "../services/session.js";
import { registerCustomer } from "../services/userService.js";
import { createCustomerVehicle } from "../services/customerService.js";
import Select from "react-select";

function AddBookingModal({ onClose, onCreated, customer: fixedCustomer, embedded = false, onBusyChange }) {
  const holidays = useHolidays();
  // Only a manager may book more than 30 days ahead (the server checks this too).
  const customerRules = getRole() !== "manager";
  const dialog = useRef(null);
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [registering, setRegistering] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerForm, setCustomerForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [vehicleForm, setVehicleForm] = useState({ make: "", model: "", manufacturingYear: "", registrationNumber: "", imageBase64: "" });
  const [form, setForm] = useState({
    customerId: fixedCustomer ? String(fixedCustomer.id) : "", vehicleId: "", selections: [""], preferredDate: "",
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

  const updateRegistrationField = (event) => {
    const { name, value } = event.target;
    if (name in customerForm) setCustomerForm((previous) => ({ ...previous, [name]: value }));
    else setVehicleForm((previous) => ({ ...previous, [name]: value }));
    setError(""); setFieldErrors({});
  };

  const selectVehiclePicture = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError("Vehicle picture must be JPEG, PNG, or WebP and no larger than 2 MB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setVehicleForm((previous) => ({ ...previous, imageBase64: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const dateError = bookingDateError(form.preferredDate, { customer: customerRules, holidays });
    if (dateError) { setError(dateError); return; }
    const timeError = bookingTimeError(form.preferredDate, form.preferredTime);
    if (timeError) { setError(timeError); return; }
    setSubmitting(true);
    onBusyChange?.(true);
    setError("");
    setFieldErrors({});
    try {
      let customerId = Number(form.customerId);
      let vehicleId = Number(form.vehicleId);
      if (registering) {
        if (customerForm.password !== customerForm.confirmPassword) throw new Error("Passwords do not match.");
        const customer = await registerCustomer(customerForm);
        const vehicle = await createCustomerVehicle(customer.id, {
          ...vehicleForm,
          manufacturingYear: Number(vehicleForm.manufacturingYear),
        });
        customerId = customer.id;
        vehicleId = vehicle.id;
      }
      const { selections, ...fields } = form;
      if (!selections.length) throw new Error("Select at least one service or package.");
      const booking = await createBooking({ ...fields,
        customerId, vehicleId,
        items: selections.map((selection) => {
          const [type, id] = selection.split(":");
          return type === "package" ? { serviceCatalogId: Number(id) } : { serviceId: Number(id) };
        }),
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
  const selectedServices = form.selections.map((selection) => {
    const [type, id] = selection.split(":");
    return (type === "package" ? options?.packages : options?.services)
      ?.find((item) => String(item.id) === id);
  }).filter(Boolean);
  const customerOptions = (options?.customers ?? []).map((customer) => ({
    value: String(customer.id),
    label: `${customer.firstName} ${customer.lastName} — ${customer.phone || customer.email}`,
    customer,
  }));
  const selectedCustomer = customerOptions.find((option) => option.value === form.customerId) ?? null;
  const customerQuery = customerSearch.trim();
  const canOfferNewCustomer = /^\d{10}$/.test(customerQuery) || (customerQuery.length >= 2 && /\p{L}/u.test(customerQuery));
  const customerNotFound = canOfferNewCustomer && !customerOptions.some((option) =>
    option.label.toLocaleLowerCase().includes(customerQuery.toLocaleLowerCase()));

  const startNewCustomer = () => {
    const words = customerQuery.replace(/\s+/g, " ").split(" ");
    setCustomerForm((previous) => ({
      ...previous,
      phone: /^\d{10}$/.test(customerQuery) ? customerQuery : "",
      firstName: /\p{L}/u.test(customerQuery) ? words[0] : "",
      lastName: /\p{L}/u.test(customerQuery) ? words.slice(1).join(" ") : "",
    }));
    setRegistering(true);
    setForm((previous) => ({ ...previous, customerId: "", vehicleId: "" }));
  };

  const Container = embedded ? "div" : "dialog";
  return (
    <Container ref={dialog} className={embedded ? "customer-embedded-form" : "booking-modal"}
      {...(!embedded ? { closedby: "any", "aria-labelledby": "add-booking-title", onCancel: (event) => { event.preventDefault(); if (!submitting) onClose(); } } : {})}>
      {!embedded && <PopupFormHeader title="Add Booking" subtitle="Create a customer service request." titleId="add-booking-title" closeLabel="Close booking form" disabled={submitting} onClose={onClose} />}
      {loading ? <Skeleton variant="form" label="Loading customers, vehicles and services" /> : (
        <>
          {error && <div className="booking-form-error" role="alert">
            <p>{error}</p>
            {Object.entries(fieldErrors).map(([field, message]) => <p key={field}>{field}: {message}</p>)}
            {!options && <button type="button" onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Try again</button>}
          </div>}
          {options && <form onSubmit={submit}>
            <fieldset disabled={submitting} className="booking-form-fields">
              <h3 className="popup-form-section">Customer and vehicle</h3>
              {!fixedCustomer && !registering && <label className="booking-form-wide">Customer name or phone
                <Select
                  classNamePrefix="booking-picker"
                  menuPlacement="bottom"
                  isClearable
                  isSearchable
                  menuIsOpen={customerNotFound ? false : undefined}
                  options={customerOptions}
                  value={selectedCustomer}
                  placeholder="Search by name or phone number"
                  noOptionsMessage={() => customerNotFound ? "Customer not found" : "No matching customers"}
                  onInputChange={(value, meta) => {
                    if (meta.action === "input-change") setCustomerSearch(value);
                    return value;
                  }}
                  onChange={(option) => {
                    setRegistering(false);
                    setCustomerSearch("");
                    setForm((previous) => ({ ...previous, customerId: option?.value ?? "", vehicleId: "" }));
                    setError(""); setFieldErrors({});
                  }}
                />
              </label>}
              {!fixedCustomer && !registering && customerNotFound && <div className="booking-form-wide booking-selection-hint" role="status">
                No customer found for “{customerQuery}”. <button type="button" onClick={startNewCustomer}>Add new customer</button>
              </div>}
              {!fixedCustomer && registering && <div className="booking-form-wide booking-selection-hint">
                Enter the new customer and vehicle details below. <button type="button" onClick={() => setRegistering(false)}>Back to customer search</button>
              </div>}
              {fixedCustomer && !registering && <label>Customer<input value={`${fixedCustomer.firstName} ${fixedCustomer.lastName}`} readOnly /></label>}
              {!registering && <label><span>Vehicle<span className="required-mark" aria-hidden="true">*</span></span><select name="vehicleId" value={form.vehicleId} onChange={updateField} required autoFocus={!!fixedCustomer} disabled={!form.customerId}>
                <option value="">{!form.customerId ? "Select customer first" : vehicles.length ? "Select vehicle" : "No active vehicles for this customer"}</option>
                {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.make} {vehicle.model} — {vehicle.registrationNumber}</option>)}
              </select></label>}
              {registering && <>
                <h3 className="popup-form-section">New customer details</h3>
                {[['firstName','First name'],['lastName','Last name'],['email','Email'],['phone','Phone'],['password','Password'],['confirmPassword','Confirm password']].map(([name, label]) => <label key={name}><span>{label}<span className="required-mark" aria-hidden="true">*</span></span><input name={name} type={name.includes('password') ? 'password' : name === 'email' ? 'email' : 'text'} value={customerForm[name]} onChange={updateRegistrationField} required /></label>)}
                <h3 className="popup-form-section">New vehicle details</h3>
                {[['make','Make'],['model','Model'],['manufacturingYear','Manufacture year'],['registrationNumber','Registration number']].map(([name, label]) => <label key={name}><span>{label}<span className="required-mark" aria-hidden="true">*</span></span><input name={name} type={name === 'manufacturingYear' ? 'number' : 'text'} value={vehicleForm[name]} onChange={updateRegistrationField} required /></label>)}
                <label className="booking-form-wide popup-form-upload">Vehicle picture (optional)<input name="imageBase64" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectVehiclePicture} />{vehicleForm.imageBase64 && <img className="vehicle-picture-preview" src={vehicleForm.imageBase64} alt="Vehicle preview" />}</label>
              </>}
              <h3 className="popup-form-section">Services and packages</h3>
              <div className="booking-form-wide booking-multi-select">
                <strong>Service or package</strong>
                <Select
                  classNamePrefix="booking-picker"
                  menuPlacement="bottom"
                  isMulti
                  options={[
                    ...options.packages.map((item) => ({ value: `package:${item.id}`, label: item.name })),
                    ...options.services.map((item) => ({ value: `service:${item.id}`, label: item.name })),
                  ]}
                  value={form.selections.filter(Boolean).map((value) => {
                    const [type, id] = value.split(":");
                    const source = type === "package" ? options.packages : options.services;
                    return { value, label: source.find((item) => String(item.id) === id)?.name ?? value };
                  })}
                  onChange={(selected) => setForm((previous) => ({ ...previous, selections: (selected ?? []).map((option) => option.value) }))}
                  placeholder="Select service or package"
                  closeMenuOnSelect={false}
                />
                {selectedServices.length > 0 && <p>Selected: {selectedServices.map((item) => item.name).join(", ")}</p>}
              </div>
              <h3 className="popup-form-section">Appointment and contact</h3>
              <BookingDateField label="Preferred date" name="preferredDate" customer={customerRules} holidays={holidays}
                value={form.preferredDate} onChange={updateField} required />
              <label><span>Preferred time<span className="required-mark" aria-hidden="true">*</span></span><select name="preferredTime" value={form.preferredTime} onChange={updateField}>
                <option value="morning" disabled={Boolean(bookingTimeError(form.preferredDate, "morning"))}>Morning</option><option value="afternoon" disabled={Boolean(bookingTimeError(form.preferredDate, "afternoon"))}>Afternoon</option><option value="evening" disabled={Boolean(bookingTimeError(form.preferredDate, "evening"))}>Evening</option>
              </select></label>
              <label className="booking-form-wide"><span>Contact method<span className="required-mark" aria-hidden="true">*</span></span><select name="preferredContactMethod" value={form.preferredContactMethod} onChange={updateField}>
                <option value="phone">Phone</option><option value="sms">SMS</option><option value="email">Email</option>
              </select></label>
              <h3 className="popup-form-section">Booking notes</h3>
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
