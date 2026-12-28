import { useEffect, useState } from "react";
import Skeleton from "../components/Skeleton.jsx";
import { Link } from "react-router-dom";
import { FaSearch, FaPlus, FaDownload } from "react-icons/fa";
import TechnicianModal from "../components/TechnicianModal.jsx";
import {
  listTechnicians,
  technicianCsv,
} from "../services/technicianService.js";
import { attendanceLabel } from "../services/attendanceService.js";
import "../styles/Technicians.css";
import ReusableAgGrid from "../components/ReusableAgGrid.jsx";

const PAGE_SIZE = 20;
const availabilityLabel = (status) =>
  ({
    available: "Available",
    unavailable: "Unavailable",
    on_leave: "On leave",
  })[status] ?? "Unknown";

function Technicians() {
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("");
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState(null);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    listTechnicians()
      .then((data) => {
        if (!cancelled) setTechnicians(data);
      })
      .catch((failure) => {
        if (!cancelled)
          setError(failure.message || "Unable to load technicians.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const query = search.trim().toLowerCase();
  const filtered = technicians.filter(
    (technician) =>
      (!availability || technician.shownAvailability === availability) &&
      [
        `${technician.firstName} ${technician.lastName ?? ""}`,
        technician.phone,
        technician.email,
        technician.employeeCode,
        technician.specialization,
      ].some((value) => value?.toLowerCase().includes(query)),
  );
  const rows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const exportTechnicians = () => {
    const url = URL.createObjectURL(
      new Blob([technicianCsv(filtered)], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "technicians.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="technicians-page" aria-labelledby="technicians-heading">
      <div className="technicians-header">
        <div className="form-heading">
          <h2 id="technicians-heading">Technicians</h2>
          <p>View technician skills, availability and current workload.</p>
        </div>
      </div>
      {success && (
        <p role="status" className="customer-success">
          {success}
        </p>
      )}
      {modal && (
        <TechnicianModal
          technicianId={modal.id}
          onClose={() => setModal(null)}
          onSaved={(technician, created) => {
            if (created) {
              setModal(null);
              setSuccess(
                `Technician ${technician.firstName} created successfully.`,
              );
              setSearch("");
              setAvailability("");
              setPage(0);
              setError("");
              setLoading(true);
              setAttempt((value) => value + 1);
            } else {
              setTechnicians((previous) =>
                previous.map((current) =>
                  current.id === technician.id
                    ? { ...current, ...technician }
                    : current,
                ),
              );
              setPage(0);
            }
          }}
        />
      )}
      <div className="technicians-card">
        <div className="technicians-toolbar">
          <label className="technicians-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              aria-label="Search technicians"
              placeholder="Search by name, phone, employee code or skills…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
            />
          </label>
          <select
            aria-label="Filter by availability"
            value={availability}
            onChange={(event) => {
              setAvailability(event.target.value);
              setPage(0);
            }}
          >
            <option value="">All availability</option>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
            <option value="on_leave">On leave</option>
          </select>
          {!loading && !error && (
            <span className="technicians-count">
              {filtered.length}{" "}
              {filtered.length === 1 ? "technician" : "technicians"}
            </span>
          )}
          <div className="technicians-toolbar-actions">
            <button
              type="button"
              className="technician-add-button"
              onClick={() => {
                setSuccess("");
                setModal({});
              }}
            >
              <FaPlus aria-hidden="true" /> Add Technician
            </button>
            <button
              type="button"
              className="technician-export-button"
              disabled={loading || !!error || filtered.length === 0}
              title="Export all technicians matching the current search and availability filter"
              onClick={exportTechnicians}
            >
              <FaDownload aria-hidden="true" /> Export
            </button>
          </div>
        </div>
        {loading ? (
          <Skeleton label="Loading technicians" />
        ) : error ? (
          <div className="technicians-feedback" role="alert">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setError("");
                setLoading(true);
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="technicians-feedback" role="status">
            {query || availability
              ? "No technicians match your filters."
              : "No technicians found."}
          </div>
        ) : (
          <>
            <div className="technicians-table-wrap">
              <ReusableAgGrid
                pageSize={0}
                label="Technician directory"
                captionClassName="customers-grid-caption"
                className="technicians-table"
                headers={[
                  "Name",
                  "Phone",
                  "Skills",
                  "Experience",
                  "Active Jobs",
                  "Availability",
                  "Account Status",
                  "Actions",
                ]}
                rows={rows.map((technician) => ({
                  id: technician.id,
                  cells: [
                    <div key="cell-0">
                      <div className="technician-name">
                        <span className="technician-avatar" aria-hidden="true">
                          {technician.firstName?.[0]?.toUpperCase() ?? "?"}
                        </span>
                        <div>
                          <strong>
                            {technician.firstName} {technician.lastName}
                          </strong>
                          <small>{technician.employeeCode}</small>
                        </div>
                      </div>
                    </div>,
                    technician.phone ? (
                      <a key="cell-1" href={`tel:${technician.phone}`}>
                        {technician.phone}
                      </a>
                    ) : (
                      "—"
                    ),
                    <div key="cell-2" className="technician-skills">
                      {technician.specialization || "Not specified"}
                    </div>,
                    technician.experienceYears != null
                      ? `${technician.experienceYears} ${technician.experienceYears === 1 ? "year" : "years"}`
                      : "—",
                    <div key="cell-4" className="technician-jobs">
                      {technician.activeJobs}
                    </div>,
                    <div key="cell-5">
                      {/* Absent today shows as unavailable (display only; see listTechnicians). */}
                      <span
                        className={`technician-status technician-status--${technician.shownAvailability}`}
                      >
                        {availabilityLabel(technician.shownAvailability)}
                      </span>
                      {technician.attendanceToday &&
                        technician.attendanceToday.status !== "present" && (
                          <small
                            className={`technician-attendance technician-attendance--${technician.attendanceToday.status}`}
                          >
                            {attendanceLabel(technician.attendanceToday)} today
                          </small>
                        )}
                    </div>,
                    <div key="cell-6" className="technician-account-status">
                      {technician.status}
                    </div>,
                    <div key="cell-7" className="technician-actions">
                      <button
                        type="button"
                        className="customer-view-button"
                        aria-label={`View details for ${technician.firstName} ${technician.lastName ?? ""}`}
                        onClick={() => setModal({ id: technician.id })}
                      >
                        View Details
                      </button>
                      <Link
                        className="customer-view-button technician-schedule-link"
                        to={`/technician-schedule?user=${technician.id}`}
                        aria-label={`View schedule for ${technician.firstName} ${technician.lastName ?? ""}`}
                      >
                        Schedule
                      </Link>
                    </div>,
                  ],
                }))}
              />
            </div>
            <div className="technicians-footer">
              <span>
                Showing {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + rows.length}{" "}
                of {filtered.length}
              </span>
              <div>
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {page + 1} of {pages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= pages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      <p className="technicians-note">
        Active jobs include assigned, accepted and in-progress assignments for
        open bookings. Availability is recorded separately from workload.
      </p>
    </section>
  );
}
export default Technicians;
