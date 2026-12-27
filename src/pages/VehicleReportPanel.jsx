import { CalendarInput } from "../components/portal/PortalUi.jsx";
import Skeleton from "../components/Skeleton.jsx";
import { Fragment, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { apiRequest } from "../services/apiClient.js";
import "../styles/VehicleReportPanel.css";

const FIELDS = [
  { name: "registrationNumber", label: "Registration number", group: "Identification", required: true, maxLength: 30 },
  { name: "vin", label: "VIN", required: true, maxLength: 50 },
  { name: "make", label: "Make", group: "Vehicle details", required: true, maxLength: 100 },
  { name: "model", label: "Model", required: true, maxLength: 100 },
  { name: "manufacturingYear", label: "Year", type: "number", required: true, min: 1900, max: 2200 },
  { name: "series", label: "Series", maxLength: 100 },
  { name: "engine", label: "Engine", maxLength: 150 },
  { name: "variant", label: "Variant", maxLength: 100 },
  { name: "cylinders", label: "Cylinders", group: "Specifications", type: "number", min: 1, max: 20 },
  { name: "capacityCC", label: "Engine capacity (cc)", type: "number", options: [
    ["1000", "1000 cc"], ["1200", "1200 cc"], ["1500", "1500 cc"],
    ["2000", "2000 cc"], ["2200", "2200 cc"], ["2500", "2500 cc"],
    ["2600", "2600 cc"], ["3000", "3000 cc"],
  ] },
  { name: "fuel", label: "Fuel type", required: true, options: [
    ["petrol", "Petrol"], ["diesel", "Diesel"], ["electric", "Electric"], ["cng", "CNG"],
  ] },
  { name: "transmission", label: "Transmission", required: true, options: [
    ["automatic", "Automatic"], ["manual", "Manual"],
  ] },
  { name: "driveType", label: "Drive type", required: true, options: [
    ["front_wheel_drive", "Front-wheel drive"],
    ["rear_wheel_drive", "Rear-wheel drive"],
    ["all_wheel_drive", "All-wheel drive (AWD)"],
    ["4x4", "4x4"],
  ] },
  { name: "body", label: "Body type", required: true, options: [
    ["hatchback", "Hatchback"], ["sedan", "Sedan"], ["suv", "SUV"],
    ["mpv", "MPV"], ["pickup_truck", "Pickup truck"],
  ] },
  { name: "colour", label: "Colour", required: true, maxLength: 50 },
  { name: "frontRideHeightRhMm", label: "Front ride height — RH (mm)", group: "Ride heights", required: true, type: "number", min: 1, step: 1 },
  { name: "frontRideHeightLhMm", label: "Front ride height — LH (mm)", required: true, type: "number", min: 1, step: 1 },
  { name: "rearRideHeightRhMm", label: "Rear ride height — RH (mm)", required: true, type: "number", min: 1, step: 1 },
  { name: "rearRideHeightLhMm", label: "Rear ride height — LH (mm)", required: true, type: "number", min: 1, step: 1 },
  { name: "frontTyreWidth", label: "Front tyre width", group: "Tyres", required: true, type: "number", min: 1 },
  { name: "frontTyreProfile", label: "Front tyre profile", required: true, type: "number", min: 1 },
  { name: "frontRimSize", label: "Front rim size", required: true, maxLength: 30 },
  { name: "frontTyreLoadRating", label: "Front tyre load rating", required: true, type: "number", min: 1 },
  { name: "rearTyreWidth", label: "Rear tyre width", group: "Rear tyres", required: true, type: "number", min: 1 },
  { name: "rearTyreProfile", label: "Rear tyre profile", required: true, type: "number", min: 1 },
  { name: "rearRimSize", label: "Rear rim size", required: true, maxLength: 30 },
  { name: "rearTyreLoadRating", label: "Rear tyre load rating", required: true, type: "number", min: 1 },
];
const NUMERIC_FIELDS = new Set(FIELDS.filter((field) => field.type === "number").map((field) => field.name));
const RIDE_HEIGHT_FIELDS = FIELDS.filter((field) => field.group === "Ride heights" || field.name.includes("RideHeight"));
const REQUIRED_REPORT_FIELDS = FIELDS.filter((field) => field.required).map((field) => field.name);

function fieldValue(field, value) {
  if (value == null) return "";
  if (!field.options) return String(value);
  const direct = field.options.find(([option]) => String(option) === String(value));
  if (direct) return direct[0];
  const normalized = String(value).trim().toLowerCase().replaceAll("-", "_").replaceAll(" ", "_");
  const aliases = {
    front_wheel_drive: "front_wheel_drive",
    rear_wheel_drive: "rear_wheel_drive",
    rare_wheel_drive: "rear_wheel_drive",
    all_wheel_drive: "all_wheel_drive",
    awd: "all_wheel_drive",
    pickup: "pickup_truck",
    pickup_truck: "pickup_truck",
  };
  return aliases[normalized] ?? normalized;
}

function toForm(vehicle) {
  return Object.fromEntries([
    ...FIELDS.map((field) => [field.name, fieldValue(field, vehicle?.[field.name])]),
    ["registrationRegion", vehicle?.registrationRegion ?? ""],
    ["description", vehicle?.description ?? ""],
  ]);
}

const VehicleReportPanel = forwardRef(function VehicleReportPanel({ vehicleId }, ref) {
  const [form, setForm] = useState(() => toForm(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [attempt, setAttempt] = useState(0);
  const formRef = useRef(form);
  const saveTimerRef = useRef(null);
  const saveQueueRef = useRef(Promise.resolve());
  const editVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const queuedVersionRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    if (vehicleId == null) {
      setError("This job does not have a linked vehicle.");
      setLoading(false);
      return undefined;
    }

    apiRequest(`/api/vehicles/${encodeURIComponent(vehicleId)}`)
      .then((vehicle) => {
        if (!cancelled) {
          const loaded = toForm(vehicle);
          formRef.current = loaded;
          setForm(loaded);
          editVersionRef.current = savedVersionRef.current = queuedVersionRef.current = 0;
        }
      })
      .catch((failure) => {
        if (!cancelled) setError(failure.message || "Unable to load vehicle information.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [vehicleId, attempt]);

  const updateField = (name, value) => {
    setFieldErrors((current) => { const nextErrors = { ...current }; delete nextErrors[name]; return nextErrors; });
    const next = { ...formRef.current, [name]: value };
    formRef.current = next;
    setForm(next);
    editVersionRef.current += 1;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      queueSave().catch(() => {});
    }, 900);
    setError("");
    setFieldErrors({});
    setSuccess("");
  };

  const save = async (values, version) => {
    setSaving(true);
    setError("");
    setFieldErrors({});
    setSuccess("");
    const body = Object.fromEntries(Object.entries(values).map(([name, value]) => [
      name,
      NUMERIC_FIELDS.has(name) ? (value === "" ? null : Number(value)) : (value.trim() || null),
    ]));

    try {
      const savedVehicle = await apiRequest(`/api/vehicles/${encodeURIComponent(vehicleId)}/report`, {
        method: "POST",
        body,
      });
      savedVersionRef.current = version;
      if (editVersionRef.current === version) {
        const savedForm = toForm(savedVehicle);
        formRef.current = savedForm;
        setForm(savedForm);
        setSuccess("Vehicle details saved automatically.");
      }
      return savedVehicle;
    } catch (failure) {
      setError(failure.message || "Unable to save vehicle report.");
      setFieldErrors(failure.fieldErrors || {});
      throw failure;
    } finally {
      setSaving(false);
    }
  };

  const queueSave = () => {
    if (editVersionRef.current === savedVersionRef.current) return saveQueueRef.current;
    if (editVersionRef.current === queuedVersionRef.current) return saveQueueRef.current;
    const values = { ...formRef.current };
    const version = editVersionRef.current;
    queuedVersionRef.current = version;
    saveQueueRef.current = saveQueueRef.current.catch(() => {}).then(() => save(values, version))
      .catch((failure) => {
        if (queuedVersionRef.current === version) queuedVersionRef.current = savedVersionRef.current;
        throw failure;
      });
    return saveQueueRef.current;
  };

  const renderField = ({ name, label, options, group, ...props }) => {
    const Input = props.type === "date" ? CalendarInput : "input";
    return (
      <label className="tjd-report-field" key={name}>
        <span>{label}{props.required && <b aria-hidden="true"> *</b>}</span>
        {options ? (
          <select name={name} aria-invalid={Boolean(fieldErrors[name])} value={form[name]} onChange={(event) => updateField(name, event.target.value)}>
            <option value="">Select {label.toLowerCase()}</option>
            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        ) : (
          <Input {...props} aria-invalid={Boolean(fieldErrors[name])} name={name} value={form[name]} onChange={(event) => updateField(name, event.target.value)} />
        )}
      </label>
    );
  };

  useImperativeHandle(ref, () => ({ flush: () => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    return queueSave();
  }, validateRequired: () => {
    if (loading) return false;
    const missing = REQUIRED_REPORT_FIELDS.filter((name) => !String(formRef.current[name] ?? "").trim());
    if (missing.length) {
      setFieldErrors(Object.fromEntries(missing.map((name) => [name, "This field is required."])));
      setError("");
      return false;
    }
    return true;
  } }));

  useEffect(() => () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      queueSave().catch(() => {});
    }
  }, [vehicleId]);

  if (loading) return <Skeleton variant="form" label="Loading vehicle report" />;

  return (
    <section className="tjd-card tjd-report-panel" aria-labelledby="vehicle-report-heading">
      <div className="tjd-report-heading">
        <div>
          <h2 id="vehicle-report-heading">Vehicle Report</h2>
          <p>Vehicle specifications for this job.</p>
        </div>
        <button type="button" className="tjd-report-retry" onClick={() => setAttempt((value) => value + 1)}>
          Reload
        </button>
      </div>

      {error && <p className="tjd-report-message error" role="alert">{error}</p>}
      {success && <p className="tjd-report-message success" role="status">{success}</p>}

      <form onSubmit={(event) => { event.preventDefault(); queueSave().catch(() => {}); }}>
        {FIELDS.map((field) => {
          if (field.name.includes("RideHeight") && field.name !== RIDE_HEIGHT_FIELDS[0].name) return null;
          if (["frontTyreWidth", "frontTyreProfile", "frontRimSize", "frontTyreLoadRating", "rearTyreWidth", "rearTyreProfile", "rearRimSize", "rearTyreLoadRating"].includes(field.name)) return field.name === "frontTyreWidth" ? <div className="tjd-tyre-section" key="tyres"><h3 className="tjd-report-group">Tyres</h3><div className="tjd-tyre-grid">{["Front", "Rear"].map((side) => <div className="tjd-tyre-row" key={side}><strong>{side}</strong>{FIELDS.filter((item) => item.name.startsWith(`${side.toLowerCase()}Tyre`) || item.name === `${side.toLowerCase()}RimSize`).map((item) => renderField(item))}</div>)}</div></div> : null;
          if (field.name === RIDE_HEIGHT_FIELDS[0].name) return (
            <div className="tjd-ride-height-section" key="ride-heights">
              <h3 className="tjd-report-group">Ride heights (mm)</h3>
              <div className="tjd-ride-height-grid">
                <span aria-hidden="true" />
                <strong>LH</strong><strong>RH</strong>
                {[["Front", "frontRideHeightLhMm", "frontRideHeightRhMm"], ["Rear", "rearRideHeightLhMm", "rearRideHeightRhMm"]].map(([position, left, right]) => (
                  <div className="tjd-ride-height-row" key={position}>
                    <strong>{position}</strong>
                    {renderField({ ...FIELDS.find(({ name }) => name === left), label: `${position} LH (mm)` })}
                    {renderField({ ...FIELDS.find(({ name }) => name === right), label: `${position} RH (mm)` })}
                  </div>
                ))}
              </div>
            </div>
          );
          return <Fragment key={field.name}>
            {field.group && <h3 className="tjd-report-group">{field.group}</h3>}
            {renderField(field)}
            {field.name === "variant" && <label className="tjd-report-field tjd-report-description">
              <span>Additional vehicle information</span>
              <textarea name="description" rows={3} maxLength={10000} placeholder="Enter any additional vehicle details or observations"
                value={form.description} onChange={(event) => updateField("description", event.target.value)} />
            </label>}
          </Fragment>;
        })}

        {saving && <p className="tjd-report-saving" role="status">Saving vehicle details…</p>}
      </form>
    </section>
  );
});

export default VehicleReportPanel;
