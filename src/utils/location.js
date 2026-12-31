// Service location helpers, shared by the booking form and the booking detail views.

export const EMPTY_LOCATION = {
  serviceAddress: "",
  addressDetails: "",
  landmark: "",
  latitude: null,
  longitude: null,
  placeId: "",
};

/** Error text when the location cannot be used for a booking, else "". */
export function locationError(location) {
  if (!location?.serviceAddress?.trim()) return "Select the service location on the map.";
  if (/^Pinned location\s*\(/i.test(location.serviceAddress.trim())) return "Enter the full street address for the pinned location.";
  if (!location.addressDetails?.trim()) return "Enter the flat or house number for the service location.";
  return "";
}

/** The location fields that the booking API takes. */
export function locationBody(location) {
  return {
    serviceAddress: location.serviceAddress.trim(),
    addressDetails: location.addressDetails.trim(),
    landmark: location.landmark?.trim() || null,
    latitude: location.latitude ?? null,
    longitude: location.longitude ?? null,
    placeId: location.placeId || null,
  };
}

export function hasCoordinates(location) {
  return Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude);
}

/** "Open in Google Maps" link. A plain URL: it does not use the API key or any free requests. */
export function mapsLink(location) {
  const query = hasCoordinates(location)
    ? `${location.latitude},${location.longitude}`
    : location?.serviceAddress;
  if (!query) return null;
  const place = location.placeId ? `&query_place_id=${encodeURIComponent(location.placeId)}` : "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}${place}`;
}

/** Turn-by-turn directions to the location (for technicians). */
export function directionsLink(location) {
  const destination = hasCoordinates(location)
    ? `${location.latitude},${location.longitude}`
    : location?.serviceAddress;
  if (!destination) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

/** One line for lists: "Flat 4B, MG Road, Hyderabad". */
export function shortAddress(location) {
  return [location?.addressDetails, location?.serviceAddress].filter(Boolean).join(", ");
}
