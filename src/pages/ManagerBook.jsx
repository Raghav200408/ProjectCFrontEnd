import { useState } from "react";
import { usePageDraft } from "../hooks/usePageDraft.js";
import { useToastMessage } from "../hooks/useToastMessage.js";
import { useLocation, useNavigate } from "react-router-dom";
import { FaArrowRight, FaCheckCircle, FaPlus } from "react-icons/fa";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { createBooking } from "../services/bookingService.js";
import { getCustomer } from "../services/customerPortalService.js";
import { date, money, name } from "../components/portal/portalFormat.js";
import BookingDateField from "../components/BookingDateField.jsx";
import { useHolidays } from "../hooks/useHolidays.js";
import { bookingDateError, bookingTimeError } from "../utils/bookingDates.js";
import { PageHeader } from "../components/portal/PortalUi.jsx";
import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { useSessionUser } from "../services/session.js";
import BookingServicePicker, { bookingServiceOptions } from "../components/portal/BookingServicePicker.jsx";
import "../styles/CustomerBook.css";

export default function ManagerBook() {
  const user = useSessionUser();
  const portal = usePortalData({ resources: ["vehicles", "catalogs", "services"] });
  const [vehicleOwner, setVehicleOwner] = useState(null);
  return (
    <PortalPageState {...portal}>
      <div className="customer-portal customer-book">
        <ManagerBookForm
          user={user}
          data={portal.data}
          refresh={portal.refresh}
          openVehicleModal={setVehicleOwner}
        />
        {vehicleOwner && (
          <AddVehicleModal
            customer={vehicleOwner}
            onClose={() => setVehicleOwner(null)}
            onCreated={() => {
              setVehicleOwner(null);
              portal.refresh();
            }}
          />
        )}
      </div>
    </PortalPageState>
  );
}

function ManagerBookForm({ user, data, refresh, openVehicleModal }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const options = bookingServiceOptions(data);
  const holidays = useHolidays();
  const [draft, setDraft, clearDraft] = usePageDraft("manager-book", user.id ?? user.userId, () => ({ step: 1, form: {
    vehicleId: "",
    selections: options.some((option) => option.key === state?.selection) ? [state.selection] : [],
    preferredDate: "",
    preferredTime: "",
    preferredContactMethod: "phone",
    concern: "",
    otherConcern: "",
  }}));
  const { step, form } = draft;
  const setStep = (update) => setDraft((current) => ({ ...current, step: typeof update === "function" ? update(current.step) : update }));
  const setForm = (update) => setDraft((current) => ({ ...current, form: typeof update === "function" ? update(current.form) : update }));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useToastMessage();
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
  const appointmentTimes = [["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"]];
  const selectedVehicle = data.vehicles.find(
    (v) => Number(v.id) === Number(form.vehicleId),
  );
  const selectedOptions = options.filter((option) =>
    form.selections.includes(option.key),
  );
  const addVehicle = async () => {
    if (!selectedVehicle?.customerId) {
      navigate("/customers");
      return;
    }
    try {
      openVehicleModal(await getCustomer(selectedVehicle.customerId));
    } catch (error) {
      setMessage(error.message || "Unable to load the vehicle owner.");
    }
  };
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
    if (step === 1 && (!selectedVehicle?.customerId || !form.selections.length)) {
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
      setMessage("Choose a date, preferred time, and service concern to continue.");
      return;
    }
    const dateError =
      step === 2 &&
      bookingDateError(form.preferredDate, { customer: false, holidays });
    if (dateError) {
      setMessage(dateError);
      return;
    }
    const timeError = step === 2 && bookingTimeError(form.preferredDate, form.preferredTime);
    if (timeError) { setMessage(timeError); return; }
    setStep((current) => Math.min(3, current + 1));
  };
  const back = () => {
    setMessage("");
    setStep((current) => Math.max(1, current - 1));
  };
  const submit = async (e) => {
    e.preventDefault();
    const dateError = bookingDateError(form.preferredDate, { holidays });
    const timeError = bookingTimeError(form.preferredDate, form.preferredTime);
    if (dateError || timeError) { setMessage(dateError || timeError); setStep(2); return; }
    setSaving(true);
    setMessage("");
    try {
      await createBooking({
        customerId: selectedVehicle.customerId,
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
      clearDraft();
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
            onClick={addVehicle}
          >
            <FaPlus /> Add vehicle
          </button>
        }
      />
      <form className="cp-book-form" onSubmit={submit}>
        <div className="cp-steps">
          {[
            { number: 1, label: "Service details" },
            { number: 2, label: "Schedule" },
            { number: 3, label: "Confirm" },
          ].map((item, index) => (
            <div className="cp-step-wrap" key={item.number}>
              <button
                type="button"
                aria-label={item.label}
                aria-current={step === item.number ? "step" : undefined}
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
              {index < 2 && (
                <i className={step > item.number ? "complete" : ""} />
              )}
            </div>
          ))}
        </div>
        {step === 1 && (
          <div className="cp-step-panel">
            <label>
              Select your vehicle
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
              <span className="cp-label">
                Add services or packages to your cart
              </span>
              <BookingServicePicker options={options} services={data.services} selections={form.selections}
                selectedOptions={selectedOptions} onToggle={toggleSelection} />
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
            <div className="cp-form-row">
              <BookingDateField
                customer={false}
                holidays={holidays}
                value={form.preferredDate}
                onChange={(e) =>
                  setForm({ ...form, preferredDate: e.target.value })
                }
              />
              <label>
                <span>Preferred time<span className="required-mark" aria-hidden="true">*</span></span>
                <select
                  required
                  value={form.preferredTime}
                  onChange={(e) =>
                    setForm({ ...form, preferredTime: e.target.value })
                  }
                >
                  <option value="">Choose a preferred time</option>
                  {appointmentTimes.map(([value, label]) => (
                    <option key={value} value={value} disabled={Boolean(bookingTimeError(form.preferredDate, value))}>
                      {label}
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
              <span>What do you need help with?<span className="required-mark" aria-hidden="true">*</span></span>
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
                <span>Describe your concern<span className="required-mark" aria-hidden="true">*</span></span>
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
              Each cart item will be created as its own booking, together in one
              request.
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
                <span>{form.preferredTime ? form.preferredTime[0].toUpperCase() + form.preferredTime.slice(1) : "—"}</span>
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
