import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowRight, FaCar, FaCheckCircle, FaPlus, FaTools } from "react-icons/fa";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { createBooking } from "../services/bookingService.js";
import { date, money, name, today } from "../components/portal/portalFormat.js";
import { CalendarInput, PageHeader } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { useSessionUser } from "../services/session.js";
import "../styles/CustomerBook.css";

export default function CustomerBook() {
  const user = useSessionUser();
  const portal = usePortalData();
  const [vehicleModal, setVehicleModal] = useState(false);
  const customerId = user?.id ?? user?.userId;
  return <PortalPageState {...portal}><div className="customer-portal customer-book">
    <CustomerBookForm user={user} data={portal.data} refresh={portal.refresh} setVehicleModal={setVehicleModal} />
    {vehicleModal && <AddVehicleModal customer={{ id: customerId, firstName: user.firstName, lastName: user.lastName }} onClose={() => setVehicleModal(false)} onCreated={() => { setVehicleModal(false); portal.refresh(); }} />}
  </div></PortalPageState>;
}

function CustomerBookForm({ user, data, refresh, setVehicleModal }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    vehicleId: "",
    selections: [],
    preferredDate: "",
    preferredTime: "",
    preferredContactMethod: "phone",
    concern: "",
    otherConcern: "",
  });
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
    if (
      step === 2 &&
      (!form.preferredDate ||
        !form.preferredTime ||
        !form.concern ||
        (form.concern === "Other" && !form.otherConcern.trim()))
    ) {
      setMessage("Choose a date, exact time, and service concern to continue.");
      return;
    }
    setStep((current) => Math.min(3, current + 1));
  };
  const back = () => {
    setMessage("");
    setStep((current) => Math.max(1, current - 1));
  };
  const submit = async (e) => {
    e.preventDefault();
    if (step !== 3 || saving) return;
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
      />
      <form className="cp-book-form" onSubmit={submit}>
        <ol className="cp-steps" aria-label="Booking steps">
          {[
            { number: 1, label: "Service details" },
            { number: 2, label: "Schedule" },
            { number: 3, label: "Confirm" },
          ].map((item, index) => (
            <li className="cp-step-wrap" key={item.number} aria-current={step === item.number ? "step" : undefined}>
              <button
                type="button"
                className={`${step === item.number ? "active" : ""} ${step > item.number ? "complete" : ""}`}
                disabled={item.number >= step || saving}
                aria-label={item.label}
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
              {index < 2 && (
                <i aria-hidden="true" className={step > item.number ? "complete" : ""} />
              )}
            </li>
          ))}
        </ol>
        {message && <div className="cp-form-error" role="alert">{message}</div>}
        {step === 1 && (
          <div className="cp-step-panel">
            <section className="cb-vehicle-section" aria-labelledby="cb-vehicle-title">
              <h2 id="cb-vehicle-title">Select your vehicle</h2>
              <div className="cb-vehicle-row">
                <div className="cb-vehicle-picker">
                  <div className="cb-vehicle-photo">
                    {selectedVehicle?.imageBase64
                      ? <img src={selectedVehicle.imageBase64} alt="" />
                      : <FaCar aria-hidden="true" />}
                  </div>
                  <select
                    aria-labelledby="cb-vehicle-title"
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
                </div>
                <button type="button" className="cp-secondary" onClick={() => setVehicleModal(true)}>
                  <FaPlus aria-hidden="true" /> Add Vehicle
                </button>
              </div>
            </section>
            <section aria-labelledby="cb-services-title">
              <h2 id="cb-services-title">Select services or packages</h2>
              {options.length === 0 && <p className="cb-empty">No services are currently available to book.</p>}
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
                        <FaTools aria-hidden="true" />
                      )}
                      <strong>{name(o)}</strong>
                      <small>
                        {o.type} ·{" "}
                        {o.estimatedDurationMinutes
                          ? `${o.estimatedDurationMinutes} min`
                          : "Time not specified"}
                      </small>
                      <span className="cp-cart-toggle">
                        {selected ? "✓ In cart · Remove" : "Add to cart"}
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
            </section>
          </div>
        )}
        {step === 2 && (
          <div className="cp-step-panel">
            <h2>Choose a date and time</h2>
            <div className="cp-form-row">
              <label>
                Preferred date
                <CalendarInput
                  type="date"
                  min={today}
                  value={form.preferredDate}
                  onChange={(e) =>
                    setForm({ ...form, preferredDate: e.target.value })
                  }
                />
              </label>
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
        {step === 3 && (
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
            <button type="button" className="cp-secondary" disabled={saving} onClick={back}>
              Back
            </button>
          )}
          <span />
          {step < 3 ? (
            <button type="button" className="cp-primary" onClick={next}>
              Next <FaArrowRight />
            </button>
          ) : (
            <button type="submit" className="cp-primary" disabled={saving}>
              {saving ? "Booking…" : "Confirm booking"} <FaCheckCircle />
            </button>
          )}
        </div>
      </form>
    </>
  );
}
