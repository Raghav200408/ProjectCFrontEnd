import { useEffect, useRef, useState } from "react";
import BookingDateField from "./BookingDateField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError } from "../utils/bookingDates.js";
import { getRole } from "../services/session.js";
import {
  createBooking,
  loadBookingOptions,
} from "../services/bookingService.js";
import { registerCustomer } from "../services/userService.js";
import { createCustomerVehicle } from "../services/customerService.js";
import Select from "react-select";

function AddBookingModal({
  onClose,
  onCreated,
  customer: fixedCustomer,
  embedded = false,
  onBusyChange,
}) {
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
  const [registering, setRegistering] = useState(false);
  const [customerForm, setCustomerForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [vehicleForm, setVehicleForm] = useState({
    make: "",
    model: "",
    manufacturingYear: "",
    registrationNumber: "",
    imageBase64: "",
  });
  const [form, setForm] = useState({
    customerId: fixedCustomer ? String(fixedCustomer.id) : "",
    vehicleId: "",
    selections: [""],
    preferredDate: "",
    preferredTime: "morning",
    preferredContactMethod: "phone",
    customerNotes: "",
    managerNotes: "",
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
      fixedCustomer
        ? Promise.resolve([fixedCustomer])
        : loadBookingOptions("/api/users?role=customer&status=active"),
      loadBookingOptions(
        `/api/vehicles?status=active${fixedCustomer ? `&customerId=${fixedCustomer.id}` : ""}`,
      ),
      loadBookingOptions("/api/serviceCatalogs?status=active"),
      loadBookingOptions(
        "/api/services?status=active&individuallyBookable=true",
      ),
    ])
      .then(([customers, vehicles, packages, services]) => {
        if (!cancelled)
          setOptions({
            customers,
            vehicles,
            packages,
            services: services.filter(
              (service) => service.catalogStatus === "active",
            ),
          });
      })
      .catch((failure) => {
        if (!cancelled)
          setError(failure.message || "Unable to load booking options.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, fixedCustomer]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "customerId" ? { vehicleId: "" } : {}),
    }));
    setFieldErrors({});
    setError("");
  };

  const updateRegistrationField = (event) => {
    const { name, value } = event.target;
    if (name in customerForm)
      setCustomerForm((previous) => ({ ...previous, [name]: value }));
    else setVehicleForm((previous) => ({ ...previous, [name]: value }));
    setError("");
    setFieldErrors({});
  };

  const selectVehiclePicture = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError(
        "Vehicle picture must be JPEG, PNG, or WebP and no larger than 2 MB.",
      );
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setVehicleForm((previous) => ({
        ...previous,
        imageBase64: String(reader.result),
      }));
    reader.readAsDataURL(file);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const dateError = bookingDateError(form.preferredDate, {
      customer: customerRules,
      holidays,
    });
    if (dateError) {
      setError(dateError);
      return;
    }
    setSubmitting(true);
    onBusyChange?.(true);
    setError("");
    setFieldErrors({});
    try {
      let customerId = Number(form.customerId);
      let vehicleId = Number(form.vehicleId);
      if (registering) {
        if (customerForm.password !== customerForm.confirmPassword)
          throw new Error("Passwords do not match.");
        const customer = await registerCustomer(customerForm);
        const vehicle = await createCustomerVehicle(customer.id, {
          ...vehicleForm,
          manufacturingYear: Number(vehicleForm.manufacturingYear),
        });
        customerId = customer.id;
        vehicleId = vehicle.id;
      }
      const { selections, ...fields } = form;
      if (!selections.length)
        throw new Error("Select at least one service or package.");
      const booking = await createBooking({
        ...fields,
        customerId,
        vehicleId,
        items: selections.map((selection) => {
          const [type, id] = selection.split(":");
          return type === "package"
            ? { serviceCatalogId: Number(id) }
            : { serviceId: Number(id) };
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

  const vehicles =
    options?.vehicles.filter(
      (vehicle) => String(vehicle.customerId) === form.customerId,
    ) ?? [];
  const selectedServices = form.selections
    .map((selection) => {
      const [type, id] = selection.split(":");
      return (type === "package" ? options?.packages : options?.services)?.find(
        (item) => String(item.id) === id,
      );
    })
    .filter(Boolean);
  const customerOptions = (options?.customers ?? []).map((customer) => ({
    value: String(customer.id),
    label: `${customer.firstName} ${customer.lastName} — ${customer.phone || customer.email}`,
    customer,
  }));
  const selectedCustomer =
    customerOptions.find((option) => option.value === form.customerId) ?? null;

  const Container = embedded ? "div" : "dialog";
  return (
    <Container
      ref={dialog}
      className={embedded ? "customer-embedded-form" : "booking-modal"}
      {...(!embedded
        ? {
            "aria-labelledby": "add-booking-title",
            onCancel: (event) => {
              event.preventDefault();
              if (!submitting) onClose();
            },
          }
        : {})}
    >
      {!embedded && (
        <div className="booking-modal-header">
          <div>
            <h2 id="add-booking-title">Add Booking</h2>
            <p>Create a customer service request.</p>
          </div>
          <button
            type="button"
            aria-label="Close booking form"
            disabled={submitting}
            onClick={onClose}
          >
            ×
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">Loading customers, vehicles and services…</p>
      ) : (
        <>
          {error && (
            <div className="booking-form-error" role="alert">
              <p>{error}</p>
              {Object.entries(fieldErrors).map(([field, message]) => (
                <p key={field}>
                  {field}: {message}
                </p>
              ))}
              {!options && (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setLoading(true);
                    setAttempt((value) => value + 1);
                  }}
                >
                  Try again
                </button>
              )}
            </div>
          )}
          {options && (
            <form onSubmit={submit}>
              <fieldset disabled={submitting} className="booking-form-fields">
                {!fixedCustomer && (
                  <label className="booking-form-wide">
                    Customer phone *
                    <Select
                      isClearable
                      isSearchable
                      options={customerOptions}
                      value={selectedCustomer}
                      placeholder="Search by phone number"
                      onInputChange={(value, meta) => {
                        if (
                          meta.action === "input-change" &&
                          value.trim().length >= 10 &&
                          !customerOptions.some(
                            (option) => option.customer.phone === value.trim(),
                          )
                        ) {
                          setRegistering(true);
                          setCustomerForm((previous) => ({
                            ...previous,
                            phone: value.trim(),
                          }));
                          setForm((previous) => ({
                            ...previous,
                            customerId: "",
                            vehicleId: "",
                          }));
                        }
                        return value;
                      }}
                      onChange={(option) => {
                        setRegistering(false);
                        setForm((previous) => ({
                          ...previous,
                          customerId: option?.value ?? "",
                          vehicleId: "",
                        }));
                        setError("");
                        setFieldErrors({});
                      }}
                    />
                  </label>
                )}
                {!fixedCustomer && registering && (
                  <p className="booking-form-wide booking-selection-hint">
                    New phone number detected. Enter the customer and vehicle
                    details below.
                  </p>
                )}
                {fixedCustomer && !registering && (
                  <label>
                    Customer *
                    <input
                      value={`${fixedCustomer.firstName} ${fixedCustomer.lastName}`}
                      readOnly
                    />
                  </label>
                )}
                {!registering && (
                  <label>
                    Vehicle *
                    <select
                      name="vehicleId"
                      value={form.vehicleId}
                      onChange={updateField}
                      required
                      autoFocus={!!fixedCustomer}
                      disabled={!form.customerId}
                    >
                      <option value="">
                        {!form.customerId
                          ? "Select customer first"
                          : vehicles.length
                            ? "Select vehicle"
                            : "No active vehicles for this customer"}
                      </option>
                      {vehicles.map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.make} {vehicle.model} —{" "}
                          {vehicle.registrationNumber}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {registering && (
                  <>
                    <h3 className="booking-form-wide">New customer details</h3>
                    {[
                      ["firstName", "First name"],
                      ["lastName", "Last name"],
                      ["email", "Email"],
                      ["phone", "Phone"],
                      ["password", "Password"],
                      ["confirmPassword", "Confirm password"],
                    ].map(([name, label]) => (
                      <label key={name}>
                        {label} *
                        <input
                          name={name}
                          type={
                            name.includes("password")
                              ? "password"
                              : name === "email"
                                ? "email"
                                : "text"
                          }
                          value={customerForm[name]}
                          onChange={updateRegistrationField}
                          required
                        />
                      </label>
                    ))}
                    <h3 className="booking-form-wide">New vehicle details</h3>
                    {[
                      ["make", "Make"],
                      ["model", "Model"],
                      ["manufacturingYear", "Manufacture year"],
                      ["registrationNumber", "Registration number"],
                    ].map(([name, label]) => (
                      <label key={name}>
                        {label} *
                        <input
                          name={name}
                          type={
                            name === "manufacturingYear" ? "number" : "text"
                          }
                          value={vehicleForm[name]}
                          onChange={updateRegistrationField}
                          required
                        />
                      </label>
                    ))}
                    <label className="booking-form-wide">
                      Vehicle picture (optional)
                      <input
                        name="imageBase64"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={selectVehiclePicture}
                      />
                      {vehicleForm.imageBase64 && (
                        <img
                          className="vehicle-picture-preview"
                          src={vehicleForm.imageBase64}
                          alt="Vehicle preview"
                        />
                      )}
                    </label>
                  </>
                )}
                <div className="booking-form-wide booking-multi-select">
                  <strong>Service or package *</strong>
                  <Select
                    isMulti
                    options={[
                      ...options.packages.map((item) => ({
                        value: `package:${item.id}`,
                        label: item.name,
                      })),
                      ...options.services.map((item) => ({
                        value: `service:${item.id}`,
                        label: item.name,
                      })),
                    ]}
                    value={form.selections.filter(Boolean).map((value) => {
                      const [type, id] = value.split(":");
                      const source =
                        type === "package"
                          ? options.packages
                          : options.services;
                      return {
                        value,
                        label:
                          source.find((item) => String(item.id) === id)?.name ??
                          value,
                      };
                    })}
                    onChange={(selected) =>
                      setForm((previous) => ({
                        ...previous,
                        selections: (selected ?? []).map(
                          (option) => option.value,
                        ),
                      }))
                    }
                    placeholder="Select service or package"
                    closeMenuOnSelect={false}
                  />
                  {selectedServices.length > 0 && (
                    <p>
                      Selected:{" "}
                      {selectedServices.map((item) => item.name).join(", ")}
                    </p>
                  )}
                </div>
                <BookingDateField
                  label="Preferred date *"
                  name="preferredDate"
                  customer={customerRules}
                  holidays={holidays}
                  value={form.preferredDate}
                  onChange={updateField}
                  required
                />
                <label>
                  Preferred time *
                  <select
                    name="preferredTime"
                    value={form.preferredTime}
                    onChange={updateField}
                  >
                    <option value="morning">Morning</option>
                    <option value="afternoon">Afternoon</option>
                    <option value="no_preference">No preference</option>
                  </select>
                </label>
                <label className="booking-form-wide">
                  Contact method *
                  <select
                    name="preferredContactMethod"
                    value={form.preferredContactMethod}
                    onChange={updateField}
                  >
                    <option value="phone">Phone</option>
                    <option value="sms">SMS</option>
                    <option value="email">Email</option>
                  </select>
                </label>
                <label className="booking-form-wide">
                  Customer notes
                  <textarea
                    name="customerNotes"
                    rows={3}
                    value={form.customerNotes}
                    onChange={updateField}
                  />
                </label>
                <label className="booking-form-wide">
                  Manager notes
                  <textarea
                    name="managerNotes"
                    rows={3}
                    value={form.managerNotes}
                    onChange={updateField}
                  />
                </label>
              </fieldset>
              <div className="booking-modal-actions">
                <button type="button" disabled={submitting} onClick={onClose}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bookings-add-button"
                  disabled={submitting}
                >
                  {submitting ? "Creating…" : "Create Booking"}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </Container>
  );
}

export default AddBookingModal;
