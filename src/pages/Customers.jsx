import { useEffect, useState } from "react";
import { FaSearch, FaPlus, FaDownload } from "react-icons/fa";
import { customerCsv, listCustomers } from "../services/customerService.js";
import CustomerModal from "../components/CustomerModal.jsx";
import "../styles/Customers.css";

const PAGE_SIZE = 20;

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState(null);
  const [success, setSuccess] = useState("");

  const exportCustomers = () => {
    const url = URL.createObjectURL(
      new Blob([customerCsv(filtered)], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "customers.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    let cancelled = false;
    listCustomers()
      .then((data) => {
        if (!cancelled) setCustomers(data);
      })
      .catch((failure) => {
        if (!cancelled)
          setError(failure.message || "Unable to load customers.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const query = search.trim().toLowerCase();
  const filtered = customers.filter((customer) =>
    [
      `${customer.firstName} ${customer.lastName ?? ""}`,
      customer.phone,
      customer.email,
      ...customer.vehicles.map(
        (vehicle) =>
          `${vehicle.make} ${vehicle.model} ${vehicle.registrationNumber}`,
      ),
    ].some((value) => value?.toLowerCase().includes(query)),
  );
  const rows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  return (
    <section className="customers-page" aria-labelledby="customers-heading">
      <div className="form-heading">
        <h2 id="customers-heading">Customers</h2>
        <p>View customer contact information, vehicles and booking activity.</p>
      </div>
      {success && (
        <p className="customer-success" role="status">
          {success}
        </p>
      )}
      {modal && (
        <CustomerModal
          customerId={modal.customerId}
          onClose={() => setModal(null)}
          onActivityUpdated={(updated) => {
            setCustomers((previous) =>
              previous.map((customer) =>
                customer.id === updated.id
                  ? { ...customer, ...updated }
                  : customer,
              ),
            );
          }}
          onUpdated={(customer) => {
            setCustomers((previous) =>
              previous.map((existing) =>
                existing.id === customer.id
                  ? { ...existing, ...customer }
                  : existing,
              ),
            );
            setPage(0);
          }}
          onCreated={(customer) => {
            setModal(null);
            setSuccess(`Customer ${customer.firstName} created successfully.`);
            setSearch("");
            setPage(0);
            setError("");
            setLoading(true);
            setAttempt((value) => value + 1);
          }}
        />
      )}
      <div className="customers-card">
        <div className="customers-toolbar">
          <label className="customers-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              aria-label="Search customers by name, phone, email or vehicle"
              placeholder="Search by name, phone, email or vehicle…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
            />
          </label>
          {!loading && !error && (
            <span className="customers-count">
              {filtered.length}{" "}
              {filtered.length === 1 ? "customer" : "customers"}
            </span>
          )}
          <div className="customers-toolbar-actions">
            <button
              type="button"
              className="customer-primary"
              onClick={() => {
                setSuccess("");
                setModal({});
              }}
            >
              <FaPlus aria-hidden="true" /> Add Customer
            </button>
            <button
              type="button"
              disabled={loading || !!error || filtered.length === 0}
              onClick={exportCustomers}
              title="Export all customers matching the current search"
            >
              <FaDownload aria-hidden="true" /> Export
            </button>
          </div>
        </div>
        {loading ? (
          <div className="customers-feedback" role="status">
            Loading customers…
          </div>
        ) : error ? (
          <div className="customers-feedback" role="alert">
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
          <div className="customers-feedback" role="status">
            {query ? "No customers match your search." : "No customers found."}
          </div>
        ) : (
          <>
            <div className="customers-table-wrap">
              <table className="customers-table">
                <caption>Customer directory</caption>
                <thead>
                  <tr>
                    {[
                      "Name",
                      "Phone",
                      "Email",
                      "Vehicles",
                      "Total Bookings",
                      "Last Visit",
                      "Actions",
                    ].map((heading) => (
                      <th key={heading} scope="col">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((customer) => (
                    <tr key={customer.id}>
                      <td>
                        <div className="customer-name">
                          <span className="customer-avatar" aria-hidden="true">
                            {customer.firstName?.[0]?.toUpperCase() ?? "?"}
                          </span>
                          <span>
                            {customer.firstName} {customer.lastName}
                          </span>
                        </div>
                      </td>
                      <td>
                        {customer.phone ? (
                          <a href={`tel:${customer.phone}`}>{customer.phone}</a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {customer.email ? (
                          <a href={`mailto:${customer.email}`}>
                            {customer.email}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="customer-number">
                        {customer.vehicles.length}
                      </td>
                      <td className="customer-number">
                        {customer.totalBookings}
                      </td>
                      <td>
                        {customer.lastVisit
                          ? new Date(customer.lastVisit).toLocaleDateString(
                              "en-IN",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )
                          : "No completed visits"}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="customer-view-button"
                          aria-label={`View details for ${customer.firstName} ${customer.lastName ?? ""}`}
                          onClick={() => setModal({ customerId: customer.id })}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="customers-footer">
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
      <p className="customers-note">
        Last visit is based on the latest completed service.
      </p>
    </section>
  );
}

export default Customers;
