import { useCallback, useRef, useState } from "react";
import { usePageDraft } from "../hooks/usePageDraft.js";
import { useToastMessage } from "../hooks/useToastMessage.js";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FaArrowRight, FaCar, FaCheckCircle, FaPlus } from "react-icons/fa";
import Select from "react-select";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { createBooking } from "../services/bookingService.js";
import { date, money, name } from "../components/portal/portalFormat.js";
import BookingDateField from "../components/BookingDateField.jsx";
import BookingTimeField from "../components/BookingTimeField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { appointmentTimes, bookingDateError, bookingTimeError } from "../utils/bookingDates.js";
import { PageHeader } from "../components/portal/PortalUi.jsx";
import BookingServicePicker, {
  bookingServiceOptions,
} from "../components/portal/BookingServicePicker.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { useSessionUser } from "../services/session.js";
import LocationPicker from "../components/location/LocationPicker.jsx";
import ServiceLocation from "../components/location/ServiceLocation.jsx";
import {
  EMPTY_LOCATION,
  locationBody,
  locationError,
} from "../utils/location.js";
import "../styles/CustomerBook.css";

const STEPS = [
  { number: 1, label: "Service details" },
  { number: 2, label: "Location" },
  { number: 3, label: "Schedule" },
  { number: 4, label: "Confirm" },
];
const LAST_STEP = STEPS.length;
const vehicleSelectStyles = {
  container: base => ({ ...base, minWidth: 0, width: "100%" }),
  control: base => ({ ...base, minHeight: 42, borderColor: "#cbd5e1", boxShadow: "none" }),
  menu: base => ({ ...base, width: "100%", zIndex: 5 }),
  option: base => ({ ...base, whiteSpace: "normal", overflowWrap: "anywhere", cursor: "pointer" }),
  singleValue: base => ({ ...base, whiteSpace: "normal", overflowWrap: "anywhere" }),
};

export default function CustomerBook() {
  const user = useSessionUser();
  const portal = usePortalData({ resources: ["vehicles", "catalogs", "services"] });
  return (
    <PortalPageState {...portal}>
      <div className="customer-portal customer-book">
        <CustomerBookForm
          user={user}
          data={portal.data}
        />
      </div>
    </PortalPageState>
  );
}

function CustomerBookForm({ user, data }) {
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const options = bookingServiceOptions(data);
  const params = new URLSearchParams(search);
  const selection = params.get("selection") ?? state?.selection;
  const requestedDate = params.get("date") || "";
  const requestedTime = params.get("time");
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [addedVehicles, setAddedVehicles] = useState([]);
  const holidays = useHolidays();
  // Keep a new landing-page request separate from the customer's dashboard draft.
  const draftPage = selection && requestedDate && requestedTime
    ? `landing-${selection}-${requestedDate}-${requestedTime}-book`
    : "customer-book";
  const [draft, setDraft, clearDraft] = usePageDraft(draftPage, user.id ?? user.userId, () => ({ step: 1, form: {
    vehicleId: "",
    selections: options.some((option) => option.key === selection)
      ? [selection]
      : [],
    preferredDate: /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && !bookingDateError(requestedDate, { customer: true }) ? requestedDate : "",
    preferredTime: appointmentTimes.some(([value]) => value === requestedTime) ? requestedTime : "",
    preferredContactMethod: "phone",
    concern: "",
    otherConcern: "",
    location: EMPTY_LOCATION,
  }}));
  const { step, form } = draft;
  const setStep = (update) => setDraft((current) => ({ ...current, step: typeof update === "function" ? update(current.step) : update }));
  const setForm = useCallback((update) => setDraft((current) => ({
    ...current, form: typeof update === "function" ? update(current.form) : update,
  })), [setDraft]);
  // The picker sends an updater function: apply it to the location inside the form.
  const setLocation = useCallback(
    (update) =>
      setForm((current) => ({
        ...current,
        location: update(current.location),
      })),
    [setForm],
  );
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [, setMessage] = useToastMessage();
  const concerns = [
    "Routine maintenance",
    "Engine or oil concern",
    "Brake concern",
    "Tyre or wheel concern",
    "Battery or electrical concern",
    "Steering or suspension concern",
    "Fluid leak",
    "Warning light",
    "Air conditioning concern",
    "Other",
  ];
  const vehicles = [...data.vehicles, ...addedVehicles].filter((vehicle) => vehicle.status === "active");
  const selectedVehicle = vehicles.find((vehicle) => String(vehicle.id) === form.vehicleId);

  const handleVehicleCreated = (vehicle) => {
    setAddedVehicles((current) => [...current, vehicle]);
    setForm((current) => ({ ...current, vehicleId: String(vehicle.id) }));
    setMessage("");
    setVehicleModalOpen(false);
  };
  const selectedOptions = options.filter((option) =>
    form.selections.includes(option.key),
  );
  const toggleSelection = (key) => {
    const option = options.find((item) => item.key === key);
    if (!option) return;
    const alreadySelected = form.selections.includes(key);
    if (
      !alreadySelected &&
      selectedOptions.some((item) => item.type !== option.type)
    ) {
      setMessage(
        "Choose packages or individual services for one booking. You can’t mix both.",
      );
      return;
    }
    setMessage("");
    setForm((current) => ({
      ...current,
      selections: alreadySelected
        ? current.selections.filter((item) => item !== key)
        : [...current.selections, key],
    }));
  };
  const next = () => {
    setMessage("");
    if (step === 1 && (!form.vehicleId || !form.selections.length)) {
      setMessage(
        "Select a vehicle and add at least one service or package to your cart.",
      );
      return;
    }
    const placeError = step === 2 && locationError(form.location);
    if (placeError) {
      setMessage(placeError);
      return;
    }
    if (
      step === 3 &&
      (!form.preferredDate ||
        !form.preferredTime ||
        !form.concern ||
        (form.concern === "Other" && !form.otherConcern.trim()))
    ) {
      setMessage("Choose a date, preferred time, and service concern to continue.");
      return;
    }
    const dateError =
      step === 3 &&
      bookingDateError(form.preferredDate, { customer: true, holidays });
    if (dateError) {
      setMessage(dateError);
      return;
    }
    const timeError = step === 3 && bookingTimeError(form.preferredDate, form.preferredTime);
    if (timeError) { setMessage(timeError); return; }
    setStep((current) => Math.min(LAST_STEP, current + 1));
  };
  const back = () => {
    setMessage("");
    setStep((current) => Math.max(1, current - 1));
  };
  const submit = async () => {
    if (step !== LAST_STEP || submitting.current) return;
    const dateError = bookingDateError(form.preferredDate, { customer: true, holidays });
    const timeError = bookingTimeError(form.preferredDate, form.preferredTime);
    if (dateError || timeError) { setMessage(dateError || timeError); setStep(3); return; }
    const placeError = locationError(form.location);
    if (placeError) {
      setMessage(placeError);
      setStep(2);
      return;
    }
    if (form.preferredContactMethod === "email" && !user.email?.trim()) {
      setMessage("Add an email address to your profile before requesting email contact.");
      return;
    }
    if (!/^[0-9]{10}$/.test((user.phone || "").trim())) {
      setMessage("Add a valid 10-digit phone number to your profile before confirming this booking.");
      return;
    }
    submitting.current = true;
    setSaving(true);
    setMessage("");
    try {
      await createBooking({
        customerId: user.id ?? user.userId,
        vehicleId: Number(form.vehicleId),
        items: form.selections.map((key) => {
          const [kind, id] = key.split(":");
          return kind === "catalog"
            ? { serviceCatalogId: Number(id) }
            : { serviceId: Number(id) };
        }),
        preferredDate: form.preferredDate,
        preferredTime: form.preferredTime,
        preferredContactMethod: form.preferredContactMethod,
        ...locationBody(form.location),
        customerNotes:
          form.concern === "Other" ? form.otherConcern : form.concern,
        currency: "INR",
        status: "requested",
      });
      clearDraft();
      navigate("/bookings");
    } catch (err) {
      setMessage(err.message);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        title="Book a Service"
        subtitle="Schedule expert care for your vehicle in a few simple steps."
      />
      <form className="cp-book-form" onSubmit={(event) => event.preventDefault()}>
        <div className="cp-steps">
          {STEPS.map((item, index) => (
            <div className="cp-step-wrap" key={item.number}>
              <button
                type="button"
                aria-label={item.label}
                aria-current={step === item.number ? "step" : undefined}
                className={`${step === item.number ? "active" : ""} ${step > item.number ? "complete" : ""}`}
                disabled={item.number >= step || saving}
                onClick={() => {
                  setMessage("");
                  setStep(item.number);
                }}
              >
                {step > item.number ? <FaCheckCircle /> : item.number}
              </button>
              <span className={step === item.number ? "active" : ""}>
                {item.label}
              </span>
              {index < STEPS.length - 1 && (
                <i className={step > item.number ? "complete" : ""} />
              )}
            </div>
          ))}
        </div>
        {step === 1 && (
          <div className="cp-step-panel">
            <section className="cb-vehicle-section" aria-labelledby="cb-vehicle-heading">
              <h2 id="cb-vehicle-heading">Select Your Vehicle</h2>
              <div className="cb-vehicle-row">
                <div className="cb-vehicle-picker">
                  <div className="cb-vehicle-photo">
                    {selectedVehicle?.imageBase64
                      ? <img src={selectedVehicle.imageBase64} alt="" />
                      : <FaCar aria-hidden="true" />}
                  </div>
                  <div className="cb-vehicle-choice">
                    <Select
                      classNamePrefix="cb-vehicle-select"
                      inputId="cb-vehicle-select"
                      aria-labelledby="cb-vehicle-heading"
                      isSearchable={false}
                      isDisabled={!vehicles.length}
                      menuPlacement="bottom"
                      maxMenuHeight={220}
                      styles={vehicleSelectStyles}
                      placeholder={vehicles.length ? "Choose a vehicle" : "No vehicles yet"}
                      options={vehicles.map(vehicle => ({
                        value: String(vehicle.id),
                        label: `${vehicle.make} ${vehicle.model}${vehicle.registrationNumber ? ` · ${vehicle.registrationNumber}` : ""}`,
                      }))}
                      value={form.vehicleId ? {
                        value: form.vehicleId,
                        label: `${selectedVehicle?.make ?? ""} ${selectedVehicle?.model ?? ""}${selectedVehicle?.registrationNumber ? ` · ${selectedVehicle.registrationNumber}` : ""}`,
                      } : null}
                      onChange={(option) => {
                        setForm((current) => ({ ...current, vehicleId: option?.value ?? "" }));
                      }}
                    />
                    {selectedVehicle && (
                      <small>{[selectedVehicle.manufacturingYear, selectedVehicle.fuel].filter(Boolean).join(" · ")}</small>
                    )}
                  </div>
                </div>
                <div className="cb-add-vehicle">
                  <strong>Or Add New Vehicle</strong>
                  <button type="button" className="cp-secondary" onClick={() => setVehicleModalOpen(true)}>
                    <FaPlus aria-hidden="true" /> Add Vehicle
                  </button>
                </div>
              </div>
            </section>
            <div>
              <span className="cp-label cp-book-field-label">
                Add services or packages to your cart
              </span>
              <BookingServicePicker
                options={options}
                services={data.services}
                selections={form.selections}
                selectedOptions={selectedOptions}
                onToggle={toggleSelection}
              />
              <div className="cp-cart-summary">
                <b>
                  Your cart · {selectedOptions.length} item
                  {selectedOptions.length === 1 ? "" : "s"}
                </b>
                <span>
                  Choose packages or individual services; one booking can’t mix
                  both.
                </span>
                {selectedOptions.length > 0 && (
                  <span>{selectedOptions.map(name).join(" · ")}</span>
                )}
              </div>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="cp-step-panel">
            <div>
              <span className="cp-label">
                Where should we service your vehicle?
              </span>
              <p className="cp-step-hint">
                Search for the address, or use your current location. Then move
                the map so that the pin is on the exact place. The technician
                uses this location to find you.
              </p>
            </div>
            <LocationPicker value={form.location} onChange={setLocation} />
          </div>
        )}
        {step === 3 && (
          <div className="cp-step-panel">
            <div className="cp-form-row">
              <BookingDateField
                customer={true}
                holidays={holidays}
                value={form.preferredDate}
                onChange={(e) =>
                  setForm({ ...form, preferredDate: e.target.value })
                }
              />
              <BookingTimeField
                date={form.preferredDate}
                value={form.preferredTime}
                onChange={(e) => setForm({ ...form, preferredTime: e.target.value })}
              />
              <label>
                Contact by
                <select
                  value={form.preferredContactMethod}
                  onChange={(e) =>
                    setForm({ ...form, preferredContactMethod: e.target.value })
                  }
                >
                  <option value="phone">Phone</option>
                  <option value="sms">SMS</option>
                  <option value="email">Email</option>
                </select>
              </label>
            </div>
            <label>
              <span>
                What do you need help with?
                <span className="required-mark" aria-hidden="true">
                  *
                </span>
              </span>
              <select
                required
                value={form.concern}
                onChange={(e) =>
                  setForm({
                    ...form,
                    concern: e.target.value,
                    otherConcern: "",
                  })
                }
              >
                <option value="">Choose a concern</option>
                {concerns.map((concern) => (
                  <option key={concern}>{concern}</option>
                ))}
              </select>
            </label>
            {form.concern === "Other" && (
              <label>
                <span>
                  Describe your concern
                  <span className="required-mark" aria-hidden="true">
                    *
                  </span>
                </span>
                <textarea
                  required
                  rows="4"
                  maxLength={2000}
                  placeholder="Tell us about the issue you are experiencing"
                  value={form.otherConcern}
                  onChange={(e) =>
                    setForm({ ...form, otherConcern: e.target.value })
                  }
                />
              </label>
            )}
          </div>
        )}
        {step === LAST_STEP && (
          <div className="cp-confirm">
            <h2>Review your booking</h2>
            <p>
              All selected services and packages will be included in one
              booking.
            </p>
            <div className="cp-confirm-grid">
              <div>
                <small>Vehicle</small>
                <strong>
                  {selectedVehicle
                    ? `${selectedVehicle.make} ${selectedVehicle.model}`
                    : "—"}
                </strong>
                <span>{selectedVehicle?.registrationNumber}</span>
              </div>
              <div className="cp-confirm-services">
                <small>Selected services and packages</small>
                <strong>{selectedOptions.length} {selectedOptions.length === 1 ? "item" : "items"}</strong>
                <ul>
                  {selectedOptions.map((item) => (
                    <li key={item.key}>
                      <span>{name(item)} <small>({item.type})</small></span>
                      <strong>{money(item.type === "Package" ? item.packagePrice : item.individualPrice, item.currency || "INR")}</strong>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <small>Date &amp; time</small>
                <strong>{date(form.preferredDate)}</strong>
                <span>{form.preferredTime ? form.preferredTime[0].toUpperCase() + form.preferredTime.slice(1) : "—"}</span>
              </div>
              <div className="cp-confirm-location">
                <small>Service location</small>
                <ServiceLocation location={form.location} />
              </div>
              <div>
                <small>Customer and contact</small>
                <strong>{[user.firstName, user.lastName].filter(Boolean).join(" ") || user.name || "—"}</strong>
                <span>Phone: {user.phone || "No phone number added"}</span>
                <span>Email: {user.email || "No email address added"}</span>
                <span>Preferred contact: {form.preferredContactMethod === "sms" ? "SMS" : form.preferredContactMethod === "email" ? "Email" : "Phone"}</span>
              </div>
              <div>
                <small>Estimated total time</small>
                <strong>
                  {selectedOptions.reduce(
                    (total, item) =>
                      total + Number(item.estimatedDurationMinutes || 0),
                    0,
                  )}{" "}
                  minutes
                </strong>
              </div>
              <div>
                <small>Estimated total price</small>
                <strong>
                  {money(
                    selectedOptions.reduce(
                      (total, item) =>
                        total +
                        Number(
                          item.type === "Package"
                            ? item.packagePrice
                            : item.individualPrice || 0,
                        ),
                      0,
                    ),
                    selectedOptions[0]?.currency || "INR",
                  )}
                </strong>
              </div>
            </div>
            {!/^[0-9]{10}$/.test((user.phone || "").trim()) && (
              <p className="cp-form-error" role="alert">
                A valid 10-digit phone number is required to confirm your booking. <Link to="/profile">Add it in your profile</Link>, then return here.
              </p>
            )}
            {form.concern && (
              <div className="cp-confirm-notes">
                <small>Customer concern</small>
                <p>
                  {form.concern === "Other" ? form.otherConcern : form.concern}
                </p>
              </div>
            )}
          </div>
        )}
        <div className="cp-wizard-actions">
          {step > 1 && (
            <button
              type="button"
              className="cp-secondary"
              disabled={saving}
              onClick={back}
            >
              Back
            </button>
          )}
          <span />
          {step < LAST_STEP ? (
            <button type="button" className="cp-primary" onClick={next}>
              Next <FaArrowRight />
            </button>
          ) : (
            <button type="button" className="cp-primary" disabled={saving} onClick={submit}>
              {saving ? "Booking…" : "Request booking"} <FaCheckCircle />
            </button>
          )}
        </div>
      </form>
      {vehicleModalOpen && (
        <AddVehicleModal
          customer={{ id: user.id ?? user.userId, firstName: user.firstName, lastName: user.lastName }}
          onClose={() => setVehicleModalOpen(false)}
          onCreated={handleVehicleCreated}
        />
      )}
    </>
  );
}
