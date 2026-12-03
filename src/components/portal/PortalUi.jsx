import { FaCar, FaTools } from "react-icons/fa";
import { date, name, statusLabel } from "./portalFormat.js";
import "../../styles/CustomerPortal.css";

export function PageHeader({ title, subtitle, action }) {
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

export function Empty({ text }) {
  return (
    <div className="cp-empty">
      <FaTools />
      <strong>{text}</strong>
      <span>Your information will appear here when available.</span>
    </div>
  );
}

export function Status({ value }) {
  return (
    <span className={`cp-status cp-status--${value}`}>
      {statusLabel(value)}
    </span>
  );
}

export function Stat({ icon, label, value }) {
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

export function VehicleCard({ vehicle }) {
  return (
    <article className="cp-vehicle-card">
      <div className="cp-car-art">
        {vehicle.imageBase64
          ? <img src={vehicle.imageBase64} alt={`${vehicle.make} ${vehicle.model}`} />
          : <FaCar />}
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

export function BookingTable({ rows, actionColumns = [] }) {
  if (!rows.length) return <Empty text="No bookings found" />;

  return (
    <div className="cp-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Booking</th>
            <th>Vehicle</th>
            <th>Service</th>
            <th>Date</th>
            <th>Status</th>
            {actionColumns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((booking) => (
            <tr key={booking.id}>
              <td>
                <b>{booking.bookingReference}</b>
              </td>
              <td>
                {booking.vehicle
                  ? `${booking.vehicle.make} ${booking.vehicle.model}`
                  : `Vehicle #${booking.vehicleId}`}
              </td>
              <td>{name(booking.service)}</td>
              <td>{date(booking.preferredDate)}</td>
              <td>
                <Status value={booking.status} />
              </td>
              {actionColumns.map((column) => (
                <td key={column.key}>{column.render(booking)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PortalPageState({ loading, error, onRetry, children }) {
  if (loading)
    return <div className="cp-loading">Loading your AutoCare account…</div>;
  if (error) {
    return (
      <div className="cp-error">
        <strong>We could not load this page.</strong>
        <span>{error}</span>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return children;
}
