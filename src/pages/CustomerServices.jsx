import { Empty, PageHeader, PortalPageState } from "../components/portal/PortalUi.jsx";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaArrowRight, FaCheckCircle } from "react-icons/fa";
import { money, name } from "../components/portal/portalFormat.js";
import { getCatalogs, getServices } from "../services/customerPortalService.js";
import ServiceArtwork from "../components/portal/ServiceArtwork.jsx";
import "../styles/ServicesCatalog.css";

const filters = [
  ["All", "All"],
  ["Package", "Packages"],
  ["Service", "Individual services"],
];

export default function CustomerServices({ canBook = true, canManage = false }) {
  const [request, setRequest] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([getCatalogs(), getServices()])
      .then(([catalogs, services]) => {
        if (active) setRequest({ data: { catalogs, services }, loading: false });
      })
      .catch((failure) => {
        if (active) setRequest({ error: failure.message || "Unable to load services.", loading: false });
      });
    return () => { active = false; };
  }, [attempt]);

  return <div className="customer-portal services-catalog">
    <PageHeader
      title="Services"
      subtitle="Browse service packages and individual repairs."
      action={canManage && <Link className="cp-secondary" to="/services?view=manage">Manage services</Link>}
    />
    <PortalPageState {...request} onRetry={() => {
      setRequest({ loading: true });
      setAttempt((value) => value + 1);
    }}>
      {request.data && <CustomerServicesContent data={request.data} canBook={canBook} />}
    </PortalPageState>
  </div>;
}

function CustomerServicesContent({ data, canBook }) {
  const navigate = useNavigate();
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [selectedService, setSelectedService] = useState(null);
  const [filter, setFilter] = useState("All");
  const items = [
    ...data.catalogs.map((x) => ({ ...x, type: "Package" })),
    ...data.services.map((x) => ({ ...x, type: "Service" })),
  ];
  const visibleItems = items.filter((item) => filter === "All" || filter === item.type);
  const includedServices = selectedPackage
    ? data.services.filter(
        (service) =>
          Number(service.serviceCatalogId) === Number(selectedPackage.id),
      )
    : [];
  const bookItem = (item) => {
    const selection = `${item.type === "Package" ? "catalog" : "service"}:${item.id}`;
    navigate("/book", { state: { selection } });
  };
  return (
    <>
      <div className="services-catalog-toolbar">
        <div className="services-catalog-filters" role="group" aria-label="Filter services">
          {filters.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value}
              onClick={() => setFilter(value)}>{label}</button>
          ))}
        </div>
        <span role="status">{visibleItems.length} shown</span>
      </div>
      {visibleItems.length ? <div className="services-catalog-grid">
        {visibleItems.map((item) => {
          const price =
            item.type === "Package" ? item.packagePrice : item.individualPrice;
          return (
            <article className="services-catalog-card" key={`${item.type}-${item.id}`}>
              <ServiceArtwork key={item.imageUrl} item={item} />
              <div className="services-catalog-body">
                <div>
                  <small className="services-catalog-kind">{item.type}</small>
                  <h2>{name(item)}</h2>
                  {item.description && <p>{item.description}</p>}
                </div>
                <div className="services-catalog-meta">
                  <strong>{price != null ? money(price, item.currency || "INR") : "Contact us"}</strong>
                  {item.estimatedDurationMinutes > 0 && <span>{item.estimatedDurationMinutes} min</span>}
                </div>
                <div className="services-catalog-actions">
                  {canBook && item.individuallyBookable !== false && (
                    <button className="cp-primary" type="button" onClick={() => bookItem(item)}>
                      Book now <FaArrowRight aria-hidden="true" />
                    </button>
                  )}
                  <button className="cp-secondary" type="button" aria-label={`Details for ${name(item)}`}
                    onClick={() => item.type === "Package" ? setSelectedPackage(item) : setSelectedService(item)}>
                    Details
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div> : <Empty text={filter === "All" ? "No services available" : `No ${filter === "Package" ? "packages" : "individual services"} available`} />}
      {selectedService && <IndividualServiceDetails service={selectedService}
        onClose={() => setSelectedService(null)}
        onBook={canBook && selectedService.individuallyBookable !== false ? bookItem : undefined} />}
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
              {canBook && <button
                className="cp-primary"
                onClick={() => {
                  setSelectedPackage(null);
                  navigate("/book");
                }}
              >
                Book this package <FaArrowRight />
              </button>}
            </footer>
          </section>
        </div>
      )}
    </>
  );
}

function IndividualServiceDetails({ service, onClose, onBook }) {
  const dialog = useRef(null);
  const title = useId();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="cp-package-modal services-detail-dialog" aria-labelledby={title}
      onCancel={onClose}>
      <header>
        <div>
          <small>INDIVIDUAL SERVICE</small>
          <h2 id={title}>{name(service)}</h2>
        </div>
        <button type="button" aria-label="Close service details" onClick={onClose}>×</button>
      </header>
      {service.description && <p className="cp-package-description">{service.description}</p>}
      <div className="cp-package-summary services-detail-meta">
        <span><b>{service.estimatedDurationMinutes > 0 ? `${service.estimatedDurationMinutes} min` : "Not specified"}</b>
          Estimated time</span>
        <span><b>{service.individualPrice != null ? money(service.individualPrice, service.currency || "INR") : "Contact us"}</b>
          Service price</span>
      </div>
      <footer>
        <button type="button" className="cp-secondary" onClick={onClose}>Close</button>
        {onBook && <button type="button" className="cp-primary" onClick={() => onBook(service)}>
          Book now <FaArrowRight aria-hidden="true" />
        </button>}
      </footer>
    </dialog>
  );
}
