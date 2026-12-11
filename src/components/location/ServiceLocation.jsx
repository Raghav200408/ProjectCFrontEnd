import { ExternalLink, MapPin, Navigation } from "lucide-react";
import { directionsLink, mapsLink, shortAddress } from "../../utils/location.js";
import "../../styles/LocationPicker.css";

/**
 * Read-only service location with a Google Maps link. The links are plain URLs:
 * they do not need the API key and do not use free requests.
 * location: any object with serviceAddress, addressDetails, landmark, latitude, longitude, placeId
 *   (a booking from the API works as it is).
 * directions: show "Get directions" (for technicians) in place of "Open in Google Maps".
 * compact: one line with the link, for lists and job cards.
 */
export default function ServiceLocation({ location, directions = false, compact = false, empty = "No location given" }) {
  if (!location?.serviceAddress) return <span className="service-location is-empty">{empty}</span>;
  const link = directions ? directionsLink(location) : mapsLink(location);
  const text = shortAddress(location);
  const linkLabel = directions ? "Get directions" : "Open in Google Maps";
  return (
    <span className={`service-location${compact ? " is-compact" : ""}`}>
      <span className="service-location-text">
        <MapPin size={14} aria-hidden="true" />
        <span title={compact ? text : undefined}>{text}</span>
      </span>
      {!compact && location.landmark && <small>Landmark: {location.landmark}</small>}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()}
          aria-label={compact ? `${linkLabel}: ${text}` : undefined}>
          {directions ? <Navigation size={13} aria-hidden="true" /> : <ExternalLink size={13} aria-hidden="true" />}
          {compact ? (directions ? "Directions" : "Map") : linkLabel}
        </a>
      )}
    </span>
  );
}
