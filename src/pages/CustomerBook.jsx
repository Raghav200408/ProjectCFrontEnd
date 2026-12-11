import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowRight, FaCheckCircle, FaPlus, FaTools } from "react-icons/fa";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { createBooking } from "../services/bookingService.js";
import { date, money, name } from "../components/portal/portalFormat.js";
import BookingDateField from "../components/BookingDateField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError } from "../utils/bookingDates.js";
import { PageHeader } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { useSessionUser } from "../services/session.js";
import LocationPicker from "../components/location/LocationPicker.jsx";
import ServiceLocation from "../components/location/ServiceLocation.jsx";
import { EMPTY_LOCATION, locationBody, locationError } from "../utils/location.js";

const STEPS = [
  { number: 1, label: "Service details" },
  { number: 2, label: "Location" },
  { number: 3, label: "Schedule" },
  { number: 4, label: "Confirm" },
];
const LAST_STEP = STEPS.length;

export default function CustomerBook() {
  const user = useSessionUser();
  const portal = usePortalData();
  const [vehicleModal, setVehicleModal] = useState(false);
  const customerId = user?.id ?? user?.userId;
  return <PortalPageState {...portal}><div className="customer-portal">
    <CustomerBookForm user={user} data={portal.data} refresh={portal.refresh} setVehicleModal={setVehicleModal} />
    {vehicleModal && <AddVehicleModal customer={{ id: customerId, firstName: user.firstName, lastName: user.lastName }} onClose={() => setVehicleModal(false)} onCreated={() => { setVehicleModal(false); portal.refresh(); }} />}
  </div></PortalPageState>;
}

function CustomerBookForm({ user, data, refresh, setVehicleModal }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const holidays = useHolidays();
  const [form, setForm] = useState({
    vehicleId: "",
    selections: [],
    preferredDate: "",
    preferredTime: "",
    preferredContactMethod: "phone",
    concern: "",
    otherConcern: "",
    location: EMPTY_LOCATION,
  });
  // The picker sends an updater function: apply it to the location inside the form.
  const setLocation = useCallback(
    (update) => setForm((current) => ({ ...current, location: update(current.location) })),
    [],
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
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
  const appointmentTimes = Array.from({ length: 19 }, (_, index) => {
    const minutes = 9 * 60 + index * 30;
    const hour = Math.floor(minutes / 60);
    return `${String(hour % 12 || 12).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
  });
  const options = [
    ...data.catalogs.map((x) => ({
      ...x,
      key: `catalog:${x.id}`,
      type: "Package",
    })),
    ...data.services
      .filter((x) => x.individuallyBookable !== false)
      .map((x) => ({
        ...x,
        key: `service:${x.id}`,
        type: "Individual service",
      })),
  ];
  const selectedVehicle = data.vehicles.find(
    (v) => Number(v.id) === Number(form.vehicleId),
  );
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
      setMessage("Choose a date, exact time, and service concern to continue.");
      return;
    }
    const dateError =
      step === 3 &&
      bookingDateError(form.preferredDate, { customer: true, holidays });
    if (dateError) {
      setMessage(dateError);
      return;
    }
    setStep((current) => Math.min(LAST_STEP, current + 1));
  };
  const back = () => {
    setMessage("");
    setStep((current) => Math.max(1, current - 1));
  };
  const submit = async (e) => {
    e.preventDefault();
    if (step !== LAST_STEP) return;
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
      await refresh();
      navigate("/bookings");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        title="Book a Service"
        subtitle="Schedule expert care for your vehicle in a few simple steps."
        action={
          <button
            className="cp-primary"
            onClick={() => setVehicleModal(true)}
          >
            <FaPlus /> Add vehicle
          </button>
        }
      />
      <form className="cp-book-form" onSubmit={(event) => event.preventDefault()}>
        <div className="cp-steps">
          {STEPS.map((item, index) => (
            <div className="cp-step-wrap" key={item.number}>
              <button
                type="button"
                className={`${step === item.number ? "active" : ""} ${step > item.number ? "complete" : ""}`}
                onClick={() => {
                  if (item.number < step) setStep(item.number);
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
        {message && <div className="cp-form-error">{message}</div>}
        {step === 1 && (
          <div className="cp-step-panel">
            <label>
              <span className="cp-book-field-label">Select your vehicle</span>
              <select
                value={form.vehicleId}
                onChange={(e) =>
                  setForm({ ...form, vehicleId: e.target.value })
                }
              >
                <option value="">Choose a vehicle</option>
                {data.vehicles
                  .filter((v) => v.status === "active")
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.make} {v.model} · {v.registrationNumber}
                    </option>
                  ))}
              </select>
            </label>
            <div>
              <span className="cp-label cp-book-field-label">
                Add services or packages to your cart
              </span>
              <div className="cp-service-options cp-book-service-tiles">
                {options.map((o) => {
                  const selected = form.selections.includes(o.key);
                  const mixedWithCart =
                    selectedOptions.length > 0 &&
                    !selected &&
                    selectedOptions[0].type !== o.type;
                  return (
                    <button
                      type="button"
                      key={o.key}
                      className={selected ? "selected" : ""}
                      aria-pressed={selected}
                      disabled={mixedWithCart}
                      onClick={() => toggleSelection(o.key)}
                    >
                      {o.imageUrl ? (
                        <img
                          className="cp-option-image"
                          src={o.imageUrl}
                          alt=""
                        />
                      ) : (
                        <FaTools />
                      )}
                      <strong>{name(o)}</strong>
                      <small>
                        {o.type} ·{" "}
                        {o.estimatedDurationMinutes
                          ? `${o.estimatedDurationMinutes} min`
                          : "Time not specified"}
                      </small>
                      <span className="cp-cart-toggle">
                        {selected ? "Added to cart · Remove" : "Add to cart"}
                      </span>
                    </button>
                  );
                })}
              </div>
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
              <span className="cp-label">Where should we service your vehicle?</span>
              <p className="cp-step-hint">
                Search for the address, or use your current location. Then move the map so that
                the pin is on the exact place. The technician uses this location to find you.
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
              <label>
                Preferred time
                <select
                  required
                  value={form.preferredTime}
                  onChange={(e) =>
                    setForm({ ...form, preferredTime: e.target.value })
                  }
                >
                  <option value="">Choose an exact time</option>
                  {appointmentTimes.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
              </label>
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
              What do you need help with?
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
                Describe your concern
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
              All selected services and packages will be included in one booking.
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
              <div>
                <small>Services in cart</small>
                <strong>
                  {selectedOptions.length} item
                  {selectedOptions.length === 1 ? "" : "s"}
                </strong>
                <span>{selectedOptions.map(name).join(", ")}</span>
              </div>
              <div>
                <small>Date &amp; time</small>
                <strong>{date(form.preferredDate)}</strong>
                <span>{form.preferredTime}</span>
              </div>
              <div className="cp-confirm-location">
                <small>Service location</small>
                <ServiceLocation location={form.location} />
              </div>
              <div>
                <small>Contact</small>
                <strong>{form.preferredContactMethod.toUpperCase()}</strong>
                <span>{user.phone || user.email}</span>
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
            <button type="button" className="cp-secondary" onClick={back}>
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
              {saving ? "Booking…" : "Confirm booking"} <FaCheckCircle />
            </button>
          )}
        </div>
      </form>
    </>
  );
}
