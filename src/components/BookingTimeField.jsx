import { appointmentTimes } from "../utils/bookingDates.js";

export default function BookingTimeField({ value, onChange, label = "Preferred time" }) {
  return (
    <label>
      <span>{label}<span className="required-mark" aria-hidden="true">*</span></span>
      <select required value={value} onChange={onChange}>
        <option value="">Choose a preferred time</option>
        {appointmentTimes.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}
