import { useEffect, useRef, useState } from "react";
import { money, name } from "./portalFormat.js";
import ServiceArtwork from "./ServiceArtwork.jsx";

export function bookingServiceOptions(data) {
  return [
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
}

export default function BookingServicePicker({ options, services = [], selections, selectedOptions, onToggle }) {
  const [details, setDetails] = useState(null);
  const renderCard = (o) => {
    const selected = selections.includes(o.key);
    const mixedWithCart = selectedOptions.length > 0 && !selected && selectedOptions[0].type !== o.type;
    const price = o.type === "Package" ? o.packagePrice : o.individualPrice;
    return <article key={o.key} className={`cp-book-service-card${selected ? " selected" : ""}`}>
      <ServiceArtwork key={o.imageUrl} item={o} />
      <span className="customer-book-option-body">
        <small className="customer-book-option-kind">{o.type}</small>
        <strong>{name(o)}</strong>
        <span className="customer-book-option-meta">
          <b>{price != null ? money(price, o.currency || "INR") : "Contact us"}</b>
          {o.estimatedDurationMinutes > 0 && <small>{o.estimatedDurationMinutes} min</small>}
        </span>
        <span className="cp-book-service-actions">
          <button type="button" className="cp-cart-toggle" aria-pressed={selected}
            disabled={mixedWithCart} onClick={() => onToggle(o.key)}>
            {selected ? "Added to cart · Remove" : "Add to cart"}
          </button>
          <button type="button" className="cp-book-service-details"
            aria-label={`Details for ${name(o)}`} onClick={() => setDetails(o)}>Details</button>
        </span>
      </span>
    </article>;
  };
  return (
    <>
    <div className="cp-book-service-groups">
      {[["Package", "Service packages", "Bundled services at one package price"],
        ["Individual service", "Individual services", "Choose the specific work your vehicle needs"]]
        .map(([type, title, subtitle]) => {
          const group = options.filter((option) => option.type === type);
          return group.length ? <section className="cp-book-service-group" key={type}>
            <header><div><h3>{title}</h3><p>{subtitle}</p></div><span>{group.length}</span></header>
            <div className="cp-service-options cp-book-service-tiles">{group.map(renderCard)}</div>
          </section> : null;
        })}
    </div>
    {details && <BookingServiceDetails option={details} services={services} onClose={() => setDetails(null)} />}
    </>
  );
}

function BookingServiceDetails({ option, services, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  const included = option.type === "Package"
    ? services.filter((service) => Number(service.serviceCatalogId) === Number(option.id))
    : [];
  const price = option.type === "Package" ? option.packagePrice : option.individualPrice;
  return <dialog ref={dialog} className="cp-book-service-dialog" onCancel={onClose}
    aria-label={`${name(option)} details`}>
    <header><div><small>{option.type}</small><h2>{name(option)}</h2></div>
      <button type="button" aria-label="Close details" onClick={onClose}>×</button></header>
    <p>{option.description || "No description is available for this service yet."}</p>
    <dl>
      <div><dt>Price</dt><dd>{price != null ? money(price, option.currency || "INR") : "Contact us"}</dd></div>
      <div><dt>Estimated time</dt><dd>{option.estimatedDurationMinutes > 0 ? `${option.estimatedDurationMinutes} min` : "Not specified"}</dd></div>
    </dl>
    {option.type === "Package" && <section><h3>Included services</h3>
      {included.length ? <ul>{included.map((service) => <li key={service.id}>
        <strong>{name(service)}</strong>{service.description && <p>{service.description}</p>}
      </li>)}</ul> : <p>No included services are listed yet.</p>}
    </section>}
    <footer><button type="button" onClick={onClose}>Close</button></footer>
  </dialog>;
}
