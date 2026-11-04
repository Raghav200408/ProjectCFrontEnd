import {
  FaArrowLeft,
  FaCalendarAlt,
  FaCheckCircle,
  FaMapMarkerAlt,
  FaPause,
  FaTools,
  FaUser,
} from "react-icons/fa";
import "../styles/TechnicianJobDetails.css";

export default function TechnicianJobDetails({ onBack, onOpenInspection }) {
  return (
    <section
      className="technician-job-details"
      aria-labelledby="job-details-heading"
    >
      <button type="button" className="tjd-back" onClick={onBack}>
        <FaArrowLeft /> Back to Jobs
      </button>
      <header className="tjd-header">
        <div>
          <div className="tjd-title-row">
            <h1 id="job-details-heading">Job #AC-1042</h1>
            <span className="tjd-job-status">
              <i /> In Progress
            </span>
          </div>
          <p>
            Suspension inspection <b>•</b> Hyundai Creta <b>•</b> TS08AB1234
          </p>
        </div>
        <div className="tjd-header-actions">
          <button type="button" className="tjd-pause">
            <FaPause /> Pause Job
          </button>
          <button type="button" className="tjd-complete">
            <FaCheckCircle /> Complete Job
          </button>
        </div>
      </header>
      <nav className="tjd-tabs" aria-label="Job detail sections">
        <button type="button" className="active">
          Overview
        </button>
        <button type="button" onClick={onOpenInspection}>
          Inspection Checklist
        </button>
        <button type="button">Repair Tasks</button>
        <button type="button">Parts</button>
        <button type="button">Notes</button>
        <button type="button">Customer</button>
      </nav>
      <div className="tjd-grid">
        <div className="tjd-column">
          <article className="tjd-card">
            <h2>Vehicle Information</h2>
            <div className="tjd-vehicle">
              <div>
                <strong>Hyundai Creta</strong>
                <p>TS08AB1234</p>
                <small>
                  2022 · Petrol
                  <br />
                  90,000 km
                </small>
              </div>
            </div>
          </article>
          <article className="tjd-card">
            <h2>Customer Information</h2>
            <div className="tjd-customer">
              <span>
                <FaUser />
              </span>
              <div>
                <strong>Abhimanyu</strong>
                <p>+91 98765 43210</p>
                <button type="button">View History</button>
              </div>
            </div>
          </article>
          <article className="tjd-card">
            <h2>Customer Concern</h2>
            <p className="tjd-concern">
              “Hearing noise from front suspension on rough roads. Please check
              and advise.”
            </p>
          </article>
        </div>
        <div className="tjd-column">
          <article className="tjd-card">
            <h2>Job Information</h2>
            <dl className="tjd-info-list">
              <div>
                <dt>
                  <FaTools /> Service Type
                </dt>
                <dd>Suspension inspection</dd>
              </div>
              <div>
                <dt>
                  <FaCalendarAlt /> Scheduled Time
                </dt>
                <dd>28 Oct 2026, 09:00 AM</dd>
              </div>
              <div>
                <dt>
                  <FaUser /> Assigned By
                </dt>
                <dd>Manager</dd>
              </div>
              <div>
                <dt>
                  <FaMapMarkerAlt /> Priority
                </dt>
                <dd>Normal</dd>
              </div>
            </dl>
          </article>
          <article className="tjd-card">
            <h2>Work Progress</h2>
            <div className="tjd-progress-heading">
              <span>Completed steps</span>
              <strong>60%</strong>
            </div>
            <div className="tjd-progress">
              <i />
            </div>
            <ul className="tjd-progress-list">
              <li className="complete">Initial inspection</li>
              <li className="complete">Check suspension components</li>
              <li>Record measurements</li>
              <li>Generate findings</li>
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
