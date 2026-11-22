import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaCalendarAlt,
  FaCar,
  FaCheckCircle,
  FaFileInvoiceDollar,
  FaHeadset,
  FaHistory,
  FaPlus,
  FaTools,
  FaUser,
  FaWallet,
} from "react-icons/fa";
import AddVehicleModal from "../components/AddVehicleModal.jsx";
import { createBooking } from "../services/bookingService.js";
import { updateCustomer } from "../services/customerService.js";
import { apiRequest } from "../services/apiClient.js";
import { loadCustomerPortal } from "../services/customerPortalService.js";
import { setSessionUser, useSessionUser } from "../services/session.js";
import "../styles/CustomerPortal.css";

const money = (value, currency = "INR") =>
  value == null
    ? "—"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(
        value,
      );
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
const name = (record) => record?.name || record?.title || "Service";
const statusLabel = (value) => (value || "requested").replaceAll("_", " ");
const today = new Date().toISOString().slice(0, 10);

function PageHeader({ title, subtitle, action }) {
  return (
    <div className="cp-page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Empty({ text }) {
  return (
    <div className="cp-empty">
      <FaTools />
      <strong>{text}</strong>
      <span>Your information will appear here when available.</span>
    </div>
  );
}
function Status({ value }) {
  return (
    <span className={`cp-status cp-status--${value}`}>
      {statusLabel(value)}
    </span>
  );
}

export default function CustomerPortal() {
  const user = useSessionUser();
  const location = useLocation();
  const lastPathSegment = location.pathname.split("/").filter(Boolean).at(-1);
  const section =
    lastPathSegment === "dashboard" ? "dashboard" : lastPathSegment;
  const customerId = user?.id ?? user?.userId;
  const [data, setData] = useState({
    vehicles: [],
    bookings: [],
    catalogs: [],
    services: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [vehicleModal, setVehicleModal] = useState(false);
  const refresh = () => {
    setLoading(true);
    setError("");
    loadCustomerPortal(customerId, user?.role)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    // Profile is shared by customers, managers, and technicians. It has its own
    // profile endpoint, so do not load customer-owned vehicles/bookings here.
    if (section === "profile") {
      setLoading(false);
      setError("");
      return undefined;
    }

    refresh();
    return undefined;
  }, [customerId, section]);
  if (loading)
    return <div className="cp-loading">Loading your AutoCare account…</div>;
  if (error)
    return (
      <div className="cp-error">
        <strong>We could not load this page.</strong>
        <span>{error}</span>
        <button onClick={refresh}>Try again</button>
      </div>
    );
  const props = { user, data, refresh, setVehicleModal };
  const pages = {
    dashboard: Dashboard,
    book: BookService,
    bookings: MyBookings,
    vehicles: Vehicles,
    services: Services,
    history: History,
    invoices: Invoices,
    support: Support,
    profile: Profile,
  };
  const Page = pages[section] || Dashboard;
  return (
    <div className="customer-portal">
      <Page {...props} />
      {vehicleModal && (
        <AddVehicleModal
          customer={{
            id: customerId,
            firstName: user.firstName,
            lastName: user.lastName,
          }}
          onClose={() => setVehicleModal(false)}
          onCreated={() => {
            setVehicleModal(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}

function Dashboard({ user, data }) {
  const navigate = useNavigate();
  const active = data.bookings.filter((b) =>
    ["requested", "confirmed", "assigned", "in_progress"].includes(b.status),
  );
  const upcoming = active.sort((a, b) =>
    String(a.preferredDate).localeCompare(String(b.preferredDate)),
  )[0];
  const completed = data.bookings.filter((b) => b.status === "completed");
  const lastService = completed
    .slice()
    .sort((a, b) =>
      String(b.completedAt || b.preferredDate || "").localeCompare(
        String(a.completedAt || a.preferredDate || ""),
      ),
    )[0];
  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.firstName}!`}
        subtitle="Manage your vehicles and keep them in top condition."
      />
      <section className="cp-hero">
        <div>
          <span>TRUSTED AUTOCARE</span>
          <h2>
            Reliable Service
            <br />
            for a Smoother Drive
          </h2>
          <p>Expert care, transparent updates and dependable service.</p>
          <button onClick={() => navigate("/book")}>
            Book a Service <FaArrowRight />
          </button>
        </div>
      </section>
      <div className="cp-stats">
        <Stat
          icon={<FaCalendarAlt />}
          label="Upcoming service"
          value={upcoming ? date(upcoming.preferredDate) : "None"}
        />
        <Stat
          icon={<FaTools />}
          label="Active bookings"
          value={active.length}
        />
        <Stat icon={<FaCar />} label="Vehicles" value={data.vehicles.length} />
        <Stat
          icon={<FaHistory />}
          label="Last service"
          value={
            lastService
              ? date(lastService.completedAt || lastService.preferredDate)
              : "No service yet"
          }
        />
      </div>
      <section className="cp-panel">
        <div className="cp-panel-title">
          <h2>My Vehicles</h2>
          <button onClick={() => navigate("/vehicles")}>
            View all <FaArrowRight />
          </button>
        </div>
        {data.vehicles.length ? (
          <div className="cp-vehicle-grid">
            {data.vehicles.slice(0, 2).map((v) => (
              <VehicleCard key={v.id} vehicle={v} />
            ))}
          </div>
        ) : (
          <Empty text="No vehicles added yet" />
        )}
      </section>
    </>
  );
}
function Stat({ icon, label, value }) {
  return (
    <article className="cp-stat">
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </article>
  );
}
function VehicleCard({ vehicle }) {
  return (
    <article className="cp-vehicle-card">
      <div className="cp-car-art">
        <FaCar />
      </div>
      <div>
        <h3>
          {vehicle.make} {vehicle.model}
        </h3>
        <p>{vehicle.registrationNumber || "Registration pending"}</p>
        <span>
          {vehicle.manufacturingYear}
          {vehicle.variant ? ` · ${vehicle.variant}` : ""}
        </span>
      </div>
    </article>
  );
}

function BookService({ user, data, refresh, setVehicleModal }) {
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
        action={
          <button
            className="cp-secondary"
            onClick={() => setVehicleModal(true)}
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
        {message && <div className="cp-form-error">{message}</div>}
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
              <div className="cp-service-options">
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
            <div className="cp-form-row">
              <label>
                Preferred date
                <input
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

function MyBookings({ data }) {
  const [filter, setFilter] = useState("all");
  const rows = data.bookings.filter(
    (b) => filter === "all" || b.status === filter,
  );
  return (
    <>
      <PageHeader
        title="My Bookings"
        subtitle="Track and manage your service bookings."
      />
      <div className="cp-tabs">
        {["all", "requested", "in_progress", "completed", "cancelled"].map(
          (x) => (
            <button
              key={x}
              className={filter === x ? "active" : ""}
              onClick={() => setFilter(x)}
            >
              {statusLabel(x)}
            </button>
          ),
        )}
      </div>
      <BookingTable rows={rows} />
    </>
  );
}
function BookingTable({ rows }) {
  return rows.length ? (
    <div className="cp-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Booking</th>
            <th>Vehicle</th>
            <th>Service</th>
            <th>Date</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td>
                <b>{b.bookingReference}</b>
              </td>
              <td>
                {b.vehicle
                  ? `${b.vehicle.make} ${b.vehicle.model}`
                  : `Vehicle #${b.vehicleId}`}
              </td>
              <td>{name(b.service)}</td>
              <td>{date(b.preferredDate)}</td>
              <td>
                <Status value={b.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty text="No bookings found" />
  );
}
function Vehicles({ data, setVehicleModal, user }) {
  const manager = user.role === "manager";
  return (
    <>
      <PageHeader
        title={manager ? "Vehicles" : "My Vehicles"}
        subtitle={
          manager
            ? "View vehicles registered by all customers."
            : "Manage your vehicles and keep their information up to date."
        }
        action={
          !manager && (
            <button
              className="cp-primary"
              onClick={() => setVehicleModal(true)}
            >
              <FaPlus /> Add Vehicle
            </button>
          )
        }
      />
      {data.vehicles.length ? (
        <div className="cp-vehicle-grid cp-vehicle-grid--large">
          {data.vehicles.map((v) => (
            <VehicleCard key={v.id} vehicle={v} />
          ))}
        </div>
      ) : (
        <Empty text="No vehicles added yet" />
      )}
    </>
  );
}
function Services({ data }) {
  const navigate = useNavigate();
  const [selectedPackage, setSelectedPackage] = useState(null);
  const items = [
    ...data.catalogs.map((x) => ({ ...x, type: "Package" })),
    ...data.services.map((x) => ({ ...x, type: "Service" })),
  ];
  const includedServices = selectedPackage
    ? data.services.filter(
        (service) =>
          Number(service.serviceCatalogId) === Number(selectedPackage.id),
      )
    : [];
  return (
    <>
      <PageHeader
        title="Services"
        subtitle="Explore available service packages and individual repairs."
      />
      <div className="cp-catalog-grid">
        {items.map((item, index) => {
          const price =
            item.type === "Package" ? item.packagePrice : item.individualPrice;
          return (
            <article key={`${item.type}-${item.id}`}>
              {item.imageUrl ? (
                <img
                  className="cp-catalog-image"
                  src={item.imageUrl}
                  alt={name(item)}
                />
              ) : (
                <span className={`cp-service-icon tone-${index % 4}`}>
                  <FaTools />
                </span>
              )}
              <small>{item.type}</small>
              <h3>{name(item)}</h3>
              <p>
                {item.description ||
                  "Professional inspection and servicing by AutoCare technicians."}
              </p>
              <div className="cp-service-meta">
                <span>
                  <small>Estimated time</small>
                  <b>
                    {item.estimatedDurationMinutes
                      ? `${item.estimatedDurationMinutes} min`
                      : "Not specified"}
                  </b>
                </span>
                <span>
                  <small>
                    {item.type === "Package"
                      ? "Package price"
                      : "Service price"}
                  </small>
                  <b>
                    {price != null
                      ? money(price, item.currency || "INR")
                      : "Contact us"}
                  </b>
                </span>
              </div>
              <div className="cp-card-actions">
                {item.type === "Package" && (
                  <button
                    className="cp-details-btn"
                    onClick={() => setSelectedPackage(item)}
                  >
                    View details
                  </button>
                )}
                <button onClick={() => navigate("/book")}>
                  Book now <FaArrowRight />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {selectedPackage && (
        <div
          className="cp-package-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedPackage(null);
          }}
        >
          <section
            className="cp-package-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="package-title"
          >
            <header>
              <div>
                <small>SERVICE PACKAGE</small>
                <h2 id="package-title">{name(selectedPackage)}</h2>
              </div>
              <button
                aria-label="Close package details"
                onClick={() => setSelectedPackage(null)}
              >
                ×
              </button>
            </header>
            <p className="cp-package-description">
              {selectedPackage.description}
            </p>
            <div className="cp-package-summary">
              <span>
                <b>{selectedPackage.estimatedDurationMinutes || "—"}</b> minutes
              </span>
              <span>
                <b>
                  {money(
                    selectedPackage.packagePrice,
                    selectedPackage.currency || "INR",
                  )}
                </b>{" "}
                package price
              </span>
              <span>
                <b>{includedServices.length}</b> included services
              </span>
            </div>
            <h3>Services included in this package</h3>
            {includedServices.length ? (
              <div className="cp-included-services">
                {includedServices.map((service, index) => (
                  <article key={service.id}>
                    <span>{index + 1}</span>
                    <div>
                      <strong>{name(service)}</strong>
                      <p>
                        {service.description || "Included vehicle service."}
                      </p>
                      {service.estimatedDurationMinutes && (
                        <small>
                          Estimated time: {service.estimatedDurationMinutes}{" "}
                          minutes
                        </small>
                      )}
                    </div>
                    <FaCheckCircle />
                  </article>
                ))}
              </div>
            ) : (
              <div className="cp-package-empty">
                No services have been linked to this package yet.
              </div>
            )}
            <footer>
              <button
                className="cp-secondary"
                onClick={() => setSelectedPackage(null)}
              >
                Close
              </button>
              <button
                className="cp-primary"
                onClick={() => {
                  setSelectedPackage(null);
                  navigate("/book");
                }}
              >
                Book this package <FaArrowRight />
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
function History({ data, user }) {
  const rows = data.bookings.filter((b) => b.status === "completed");
  return (
    <>
      <PageHeader
        title="Service History"
        subtitle={
          user.role === "manager"
            ? "View completed service records across all customers."
            : "View completed service records for your vehicles."
        }
      />
      <BookingTable rows={rows} />
    </>
  );
}
function Invoices({ data }) {
  const rows = data.bookings.filter(
    (b) => b.status === "completed" && b.bookingPrice != null,
  );
  return (
    <>
      <PageHeader
        title="Invoices"
        subtitle="Review charges recorded against completed services."
      />
      {rows.length ? (
        <div className="cp-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Booking</th>
                <th>Vehicle</th>
                <th>Service</th>
                <th>Date</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>{b.bookingReference}</td>
                  <td>
                    {b.vehicle?.make} {b.vehicle?.model}
                  </td>
                  <td>{name(b.service)}</td>
                  <td>{date(b.completedAt)}</td>
                  <td>
                    <b>{money(b.bookingPrice, b.currency || "INR")}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="cp-note">
            Invoice document downloads require a future invoice API.
          </p>
        </div>
      ) : (
        <Empty text="No invoice records yet" />
      )}
    </>
  );
}
function Support() {
  return (
    <>
      <PageHeader
        title="Support & Help"
        subtitle="Get help, track requests, or contact our team."
      />
      <div className="cp-support-grid">
        <section className="cp-panel">
          <h2>Popular topics</h2>
          {[
            "Booking a service",
            "Service process",
            "Payments and invoices",
            "Vehicle care tips",
            "Account and profile",
          ].map((x) => (
            <div className="cp-topic" key={x}>
              <FaCheckCircle />
              {x}
              <FaArrowRight />
            </div>
          ))}
        </section>
        <section className="cp-panel">
          <h2>Contact us</h2>
          <div className="cp-contact">
            <FaHeadset />
            <div>
              <b>Customer care</b>
              <span>+91 40 1234 5678</span>
              <small>Monday–Saturday, 9:00 AM–7:00 PM</small>
            </div>
          </div>
          <div className="cp-contact">
            <FaFileInvoiceDollar />
            <div>
              <b>Email support</b>
              <span>support@autocare.com</span>
              <small>We usually reply within 24 hours.</small>
            </div>
          </div>
          <p className="cp-note">
            Support-ticket submission will be enabled when its backend module is
            available.
          </p>
        </section>
      </div>
    </>
  );
}
function Profile({ user }) {
  const manager = user.role === "manager";
  const technician = user.role === "technician";
  const staff = manager || technician;
  const id = user.id ?? user.userId;
  const [form, setForm] = useState({
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
    phone: user.phone || "",
    employeeCode: "",
    joiningDate: "",
    designation: "",
    department: "",
    specialization: "",
    experienceYears: "",
    availabilityStatus: "available",
  });
  const [message, setMessage] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(staff);
  useEffect(() => {
    if (!staff) return;
    let active = true;
    const type = manager ? "manager" : "technician";
    apiRequest(`/api/users/${id}/${type}-profile`)
      .then((profile) => {
        if (active)
          setForm({
            firstName: profile.firstName || "",
            lastName: profile.lastName || "",
            email: profile.email || "",
            phone: profile.phone || "",
            employeeCode: profile.employeeCode || "",
            joiningDate: profile.joiningDate || "",
            designation: profile.designation || "",
            department: profile.department || "",
            specialization: profile.specialization || "",
            experienceYears: profile.experienceYears ?? "",
            availabilityStatus: profile.availabilityStatus || "available",
          });
      })
      .catch((error) => active && setMessage(error.message))
      .finally(() => active && setLoadingProfile(false));
    return () => {
      active = false;
    };
  }, [id, manager, staff]);
  const save = async (e) => {
    e.preventDefault();
    setMessage("");
    try {
      const saved = staff
        ? await apiRequest(
            `/api/users/${id}/${manager ? "manager" : "technician"}-profile`,
            {
              method: "PUT",
              body: {
                ...form,
                experienceYears:
                  technician && form.experienceYears !== ""
                    ? Number(form.experienceYears)
                    : null,
              },
            },
          )
        : await updateCustomer(id, form);
      setSessionUser({ ...user, ...saved, userId: saved.id });
      setMessage("Profile updated successfully.");
    } catch (err) {
      setMessage(err.message);
    }
  };
  const roleLabel = manager
    ? "Manager"
    : technician
      ? "Technician"
      : "Customer";
  return (
    <>
      <PageHeader
        title="My Profile"
        subtitle="Manage your account information."
      />
      <div className="cp-profile">
        <aside>
          <span>
            <FaUser />
          </span>
          <strong>
            {user.firstName} {user.lastName}
          </strong>
          <small>{roleLabel}</small>
        </aside>
        <form onSubmit={save}>
          <h2>Personal Information</h2>
          {message && <div className="cp-message">{message}</div>}
          {loadingProfile ? (
            <p>Loading {roleLabel.toLowerCase()} profile…</p>
          ) : (
            <>
              <div className="cp-form-row">
                <label>
                  First name
                  <input
                    required
                    value={form.firstName}
                    onChange={(e) =>
                      setForm({ ...form, firstName: e.target.value })
                    }
                  />
                </label>
                <label>
                  Last name
                  <input
                    value={form.lastName}
                    onChange={(e) =>
                      setForm({ ...form, lastName: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Email
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </label>
              <label>
                Phone
                <input
                  pattern="[0-9]{10}"
                  value={form.phone || ""}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </label>
              {staff && (
                <>
                  <div className="cp-form-row">
                    <label>
                      Employee code
                      <input
                        required
                        value={form.employeeCode}
                        onChange={(e) =>
                          setForm({ ...form, employeeCode: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Joining date
                      <input
                        type="date"
                        value={form.joiningDate}
                        onChange={(e) =>
                          setForm({ ...form, joiningDate: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  {manager ? (
                    <div className="cp-form-row">
                      <label>
                        Designation
                        <input
                          value={form.designation}
                          onChange={(e) =>
                            setForm({ ...form, designation: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Department
                        <input
                          value={form.department}
                          onChange={(e) =>
                            setForm({ ...form, department: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  ) : (
                    <>
                      <div className="cp-form-row">
                        <label>
                          Specialization
                          <input
                            value={form.specialization}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                specialization: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label>
                          Experience years
                          <input
                            type="number"
                            min="0"
                            value={form.experienceYears}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                experienceYears: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <label>
                        Availability
                        <select
                          value={form.availabilityStatus}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              availabilityStatus: e.target.value,
                            })
                          }
                        >
                          <option value="available">Available</option>
                          <option value="unavailable">Unavailable</option>
                          <option value="on_leave">On leave</option>
                        </select>
                      </label>
                    </>
                  )}
                </>
              )}
              <div className="cp-form-actions">
                <button>Save changes</button>
              </div>
            </>
          )}
        </form>
      </div>
    </>
  );
}
