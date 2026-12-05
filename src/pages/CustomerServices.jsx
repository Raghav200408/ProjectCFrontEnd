import { usePortalData } from "../components/portal/usePortalData.js";
import { PortalPageState } from "../components/portal/PortalUi.jsx";
import { PageHeader } from "../components/portal/PortalUi.jsx";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowRight, FaCheckCircle, FaTools } from "react-icons/fa";
import { money, name } from "../components/portal/portalFormat.js";

export default function CustomerServices() {
  const portal = usePortalData();
  return <PortalPageState {...portal}><div className="customer-portal"><CustomerServicesContent data={portal.data} /></div></PortalPageState>;
}


function CustomerServicesContent({ data }) {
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
