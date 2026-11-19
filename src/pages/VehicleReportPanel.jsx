import { useEffect, useState } from "react";
import { apiRequest } from "../services/apiClient.js";

const FIELDS = [
  { name: "registrationNumber", label: "REGO", group: "Identification", maxLength: 30 },
  { name: "registrationRegion", label: "State", maxLength: 50 },
  { name: "vin", label: "VIN", maxLength: 50 },
  { name: "buildDate", label: "Build date", type: "date" },
  { name: "make", label: "Make", group: "Vehicle details", required: true, maxLength: 100 },
  { name: "model", label: "Model", required: true, maxLength: 100 },
  { name: "manufacturingYear", label: "Year", type: "number", required: true, min: 1900, max: 2200 },
  { name: "series", label: "Series", maxLength: 100 },
  { name: "engine", label: "Engine", maxLength: 150 },
  { name: "variant", label: "Variant", maxLength: 100 },
  { name: "cylinders", label: "Cylinders", group: "Specifications", type: "number", min: 1, max: 20 },
  { name: "capacityCC", label: "Capacity (cc)", type: "number", min: 1 },
  { name: "fuel", label: "Fuel", maxLength: 50 },
  { name: "transmission", label: "Transmission", maxLength: 100 },
  { name: "driveType", label: "Drive type", maxLength: 100 },
  { name: "body", label: "Body", maxLength: 100 },
  { name: "colour", label: "Colour", maxLength: 50 },
  { name: "frontTyreWidth", label: "Front tyre width", group: "Front tyres", type: "number", min: 1 },
  { name: "frontTyreProfile", label: "Front tyre profile", type: "number", min: 1 },
  { name: "frontRimSize", label: "Front rim size", maxLength: 30 },
  { name: "frontTyreLoadRating", label: "Front tyre load rating", type: "number", min: 1 },
  { name: "rearTyreWidth", label: "Rear tyre width", group: "Rear tyres", type: "number", min: 1 },
  { name: "rearTyreProfile", label: "Rear tyre profile", type: "number", min: 1 },
  { name: "rearRimSize", label: "Rear rim size", maxLength: 30 },
  { name: "rearTyreLoadRating", label: "Rear tyre load rating", type: "number", min: 1 },
];
const NUMERIC_FIELDS = new Set(FIELDS.filter((field) => field.type === "number").map((field) => field.name));

function toForm(vehicle) {
  return Object.fromEntries([
    ...FIELDS.map(({ name }) => [name, vehicle?.[name] == null ? "" : String(vehicle[name])]),
    ["description", vehicle?.description ?? ""],
  ]);
}

export default function VehicleReportPanel({ vehicleId }) {
  const [form, setForm] = useState(() => toForm(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [attempt, setAttempt] = useState(0);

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
        if (!cancelled) setForm(toForm(vehicle));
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
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
    setFieldErrors({});
    setSuccess("");
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});
    setSuccess("");
    const body = Object.fromEntries(Object.entries(form).map(([name, value]) => [
      name,
      NUMERIC_FIELDS.has(name) ? (value === "" ? null : Number(value)) : (value.trim() || null),
    ]));

    try {
      const savedVehicle = await apiRequest(`/api/vehicles/${encodeURIComponent(vehicleId)}/report`, {
        method: "POST",
        body,
      });
      setForm(toForm(savedVehicle));
      setSuccess("Vehicle report saved.");
    } catch (failure) {
      setError(failure.message || "Unable to save vehicle report.");
      setFieldErrors(failure.fieldErrors || {});
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p role="status">Loading vehicle report…</p>;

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
      {Object.entries(fieldErrors).map(([field, message]) => (
        <p className="tjd-report-message error" key={field}>{field}: {message}</p>
      ))}

      <form onSubmit={save}>
        {FIELDS.map(({ name, label, group, ...props }) => (
          <div key={name}>
            {group && <h3 className="tjd-report-group">{group}</h3>}
            <label className="tjd-report-field">
              <span>{label}{props.required ? " *" : ""}</span>
              <input
                {...props}
                name={name}
                value={form[name]}
                onChange={(event) => updateField(name, event.target.value)}
              />
            </label>
          </div>
        ))}

        <label className="tjd-report-field tjd-report-description">
          <span>Description</span>
          <textarea
            name="description"
            rows={3}
            maxLength={10000}
            value={form.description}
            onChange={(event) => updateField("description", event.target.value)}
          />
        </label>

        <div className="tjd-report-actions">
          <button type="submit" className="tjd-complete" disabled={saving || vehicleId == null}>
            {saving ? "Saving…" : "Save Vehicle Report"}
          </button>
        </div>
      </form>
    </section>
  );
}
