import { APIProvider, APILoadingStatus, Map, useApiLoadingStatus } from "@vis.gl/react-google-maps";
import { MapPin } from "lucide-react";
import { hasCoordinates } from "../../utils/location.js";
import "../../styles/LocationPicker.css";

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

/**
 * Small read-only map with a pin on the service location (for managers and technicians).
 * Shows nothing when there is no API key, the booking has no map pin, or Google Maps fails to load:
 * the address text and the Google Maps link stay available in all of these cases.
 */
export default function LocationMap({ location, height = 180 }) {
  if (!API_KEY || !hasCoordinates(location)) return null;
  return (
    <APIProvider apiKey={API_KEY} region="IN" language="en">
      <PreviewMap center={{ lat: location.latitude, lng: location.longitude }} height={height} />
    </APIProvider>
  );
}

function PreviewMap({ center, height }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) return null;
  return (
    <div className="lp-map lp-map--preview" style={{ height }} role="img" aria-label="Map of the service location">
      {/* No gestures: the pin is drawn at the centre, so the map must not move under it. */}
      <Map defaultCenter={center} defaultZoom={16} gestureHandling="none" disableDefaultUI
        clickableIcons={false} keyboardShortcuts={false} />
      <div className="lp-pin" aria-hidden="true">
        <MapPin size={32} strokeWidth={2.2} />
        <i />
      </div>
    </div>
  );
}
