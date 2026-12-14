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

export default function BookingServicePicker({ options, selections, selectedOptions, onToggle }) {
  return (
    <div className="cp-service-options cp-book-service-tiles">
      {options.map((o) => {
        const selected = selections.includes(o.key);
        const mixedWithCart =
          selectedOptions.length > 0 &&
          !selected &&
          selectedOptions[0].type !== o.type;
        const price = o.type === "Package" ? o.packagePrice : o.individualPrice;
        return (
          <button
            type="button"
            key={o.key}
            className={selected ? "selected" : ""}
            aria-pressed={selected}
            disabled={mixedWithCart}
            onClick={() => onToggle(o.key)}
          >
            <ServiceArtwork key={o.imageUrl} item={o} />
            <span className="customer-book-option-body">
              <small className="customer-book-option-kind">{o.type}</small>
              <strong>{name(o)}</strong>
              <span className="customer-book-option-meta">
                <b>{price != null ? money(price, o.currency || "INR") : "Contact us"}</b>
                {o.estimatedDurationMinutes > 0 && <small>{o.estimatedDurationMinutes} min</small>}
              </span>
              <span className="cp-cart-toggle">{selected ? "Added to cart · Remove" : "Add to cart"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
