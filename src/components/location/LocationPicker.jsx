import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  APIProvider,
  APILoadingStatus,
  Map,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { LoaderCircle, LocateFixed, MapPin, Search, X } from "lucide-react";
import { EMPTY_LOCATION, hasCoordinates } from "../../utils/location.js";
import "../../styles/LocationPicker.css";

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
// Optional "lat,lng" for the first map view, for example the workshop's city. Default: all of India.
const DEFAULT_CENTER = parseCenter(import.meta.env.VITE_MAP_DEFAULT_CENTER) ?? { lat: 20.5937, lng: 78.9629 };
const DEFAULT_ZOOM = import.meta.env.VITE_MAP_DEFAULT_CENTER ? 11 : 5;
const PIN_ZOOM = 17;
// Free-request saving: search only after 3 letters and a 300 ms pause in typing.
const SEARCH_MIN_LENGTH = 3;
const SEARCH_DELAY_MS = 300;

function parseCenter(text) {
  const [lat, lng] = String(text ?? "").split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/** Approximate distance in metres; enough to tell "the user moved the map" from rounding. */
function metresBetween(a, b) {
  const toRad = Math.PI / 180;
  const x = (b.lng - a.lng) * toRad * Math.cos(((a.lat + b.lat) / 2) * toRad);
  const y = (b.lat - a.lat) * toRad;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}

/**
 * Service location picker in the pattern most delivery and ride apps use:
 * a search box, "use my current location", a map with a fixed centre pin
 * (the user moves the map under the pin), then flat/house number and landmark fields.
 *
 * value: a location (see EMPTY_LOCATION). onChange: receives an updater `(previous) => next`,
 * so a parent can pass a state setter or `(fn) => setForm((f) => ({ ...f, location: fn(f.location) }))`.
 */
export default function LocationPicker({ value, onChange }) {
  const location = value ?? EMPTY_LOCATION;
  const setLocation = useCallback((updater) => onChange((previous) => updater(previous ?? EMPTY_LOCATION)), [onChange]);

  return (
    <div className="lp">
      {API_KEY ? (
        <APIProvider apiKey={API_KEY} region="IN" language="en">
          <MapSection location={location} setLocation={setLocation} />
        </APIProvider>
      ) : (
        <ManualAddress location={location} setLocation={setLocation}
          note="The map is not set up (VITE_GOOGLE_MAPS_API_KEY is empty). Type the full address." />
      )}

      <div className="lp-details">
        <label>
          <span>Flat / House no. / Floor<span className="required-mark" aria-hidden="true">*</span></span>
          <input value={location.addressDetails} maxLength={200} required autoComplete="address-line2"
            placeholder="For example: Flat 4B, 2nd floor"
            onChange={(event) => { const addressDetails = event.target.value; setLocation((previous) => ({ ...previous, addressDetails })); }} />
        </label>
        <label>
          Landmark (optional)
          <input value={location.landmark} maxLength={200}
            placeholder="For example: Near City Hospital"
            onChange={(event) => { const landmark = event.target.value; setLocation((previous) => ({ ...previous, landmark })); }} />
        </label>
      </div>
    </div>
  );
}

/** Shown when there is no API key, or Google refused the key or the daily limit was reached. */
function ManualAddress({ location, setLocation, note }) {
  return (
    <div className="lp-manual">
      <p className="lp-note" role="status">{note}</p>
      <label>
        <span>Address (street, area, city, PIN code)<span className="required-mark" aria-hidden="true">*</span></span>
        <textarea rows={3} maxLength={500} required value={location.serviceAddress} autoComplete="street-address"
          onChange={(event) => {
            const serviceAddress = event.target.value;
            setLocation((previous) => ({ ...previous, serviceAddress,
              latitude: hasCoordinates(previous) && !previous.placeId ? previous.latitude : null,
              longitude: hasCoordinates(previous) && !previous.placeId ? previous.longitude : null,
              placeId: "" }));
          }} />
      </label>
    </div>
  );
}

function MapSection({ location, setLocation }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <ManualAddress location={location} setLocation={setLocation}
      note="Google Maps could not load (the key may be wrong, or today's free limit is used). Type the full address." />;
  }
  return <>
    <MapPicker location={location} setLocation={setLocation} />
    {(hasCoordinates(location) && !location.placeId) &&
      <ManualAddress location={location} setLocation={setLocation}
        note="The pin has no street address. Enter the full address before continuing." />}
  </>;
}

function MapPicker({ location, setLocation }) {
  const mapId = useId();
  const map = useMap(mapId);
  const placesLibrary = useMapsLibrary("places");
  const geocodingLibrary = useMapsLibrary("geocoding");
  const geocoder = useMemo(() => geocodingLibrary && new geocodingLibrary.Geocoder(), [geocodingLibrary]);

  const startCenter = useRef(hasCoordinates(location)
    ? { lat: location.latitude, lng: location.longitude }
    : DEFAULT_CENTER).current;
  const startZoom = useRef(hasCoordinates(location) ? PIN_ZOOM : DEFAULT_ZOOM).current;
  // The position the address belongs to. When the map stops farther away, the user moved it.
  const resolvedAt = useRef(startCenter);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const sessionToken = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");

  const moveTo = useCallback((target) => {
    if (!map) return;
    resolvedAt.current = target;
    map.panTo(target);
    if ((map.getZoom() ?? 0) < PIN_ZOOM) map.setZoom(PIN_ZOOM);
  }, [map]);

  const reverseGeocode = useCallback(async (position) => {
    resolvedAt.current = position;
    const coordinates = { latitude: position.lat, longitude: position.lng };
    if (!geocoder) {
      setLocation((previous) => ({ ...previous, ...coordinates }));
      return;
    }
    setResolving(true);
    setNote("");
    try {
      const { results } = await geocoder.geocode({ location: position });
      const best = results.find((result) => !result.types.includes("plus_code")) ?? results[0];
      if (resolvedAt.current !== position) return; // the user moved again meanwhile
      setLocation((previous) => ({
        ...previous,
        ...coordinates,
        serviceAddress: best?.formatted_address ?? `Pinned location (${position.lat.toFixed(5)}, ${position.lng.toFixed(5)})`,
        placeId: best?.place_id ?? "",
      }));
    } catch {
      if (resolvedAt.current !== position) return;
      setLocation((previous) => ({
        ...previous,
        ...coordinates,
        serviceAddress: `Pinned location (${position.lat.toFixed(5)}, ${position.lng.toFixed(5)})`,
        placeId: "",
      }));
      setNote("The street address for this pin was not found. Add details in the fields below.");
    } finally {
      if (resolvedAt.current === position) setResolving(false);
    }
  }, [geocoder, setLocation]);

  // Autocomplete, limited to India and biased to the area that the map shows.
  useEffect(() => {
    const input = query.trim();
    if (!placesLibrary || input.length < SEARCH_MIN_LENGTH) { setSuggestions([]); return undefined; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      sessionToken.current ??= new placesLibrary.AutocompleteSessionToken();
      const zoom = map?.getZoom() ?? 0;
      try {
        const { suggestions: rows } = await placesLibrary.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input,
          sessionToken: sessionToken.current,
          includedRegionCodes: ["in"],
          ...(map && zoom >= 10 ? { locationBias: map.getCenter() } : {}),
        });
        if (!cancelled) {
          setSuggestions(rows.map((row) => row.placePrediction).filter(Boolean).slice(0, 5));
          setActiveIndex(-1);
        }
      } catch {
        if (!cancelled) { setSuggestions([]); setNote("Address search is not available now. Move the map to place the pin."); }
      }
    }, SEARCH_DELAY_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, placesLibrary, map]);

  const choose = async (prediction) => {
    setSuggestions([]);
    setQuery("");
    setNote("");
    setResolving(true);
    try {
      // Only Essentials fields (address and position): other fields cost more.
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ["formattedAddress", "location"] });
      sessionToken.current = null; // the search session ends with this lookup
      const position = { lat: place.location.lat(), lng: place.location.lng() };
      const name = prediction.mainText?.text;
      const address = name && !place.formattedAddress.includes(name) ? `${name}, ${place.formattedAddress}` : place.formattedAddress;
      moveTo(position);
      setLocation((previous) => ({
        ...previous, serviceAddress: address, latitude: position.lat, longitude: position.lng, placeId: place.id,
      }));
    } catch {
      setNote("That place could not be loaded. Move the map to place the pin.");
    } finally {
      setResolving(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) { setNote("This browser cannot share your location. Search for the address instead."); return; }
    setLocating(true);
    setNote("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const position = { lat: coords.latitude, lng: coords.longitude };
        moveTo(position);
        reverseGeocode(position);
      },
      (failure) => {
        setLocating(false);
        setNote(failure.code === failure.PERMISSION_DENIED
          ? "Location permission is off. Search for the address, or move the map to place the pin."
          : "Your current location is not available. Search for the address instead.");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const onIdle = () => {
    const center = map?.getCenter();
    if (!center) return;
    const position = { lat: center.lat(), lng: center.lng() };
    // Look up the address only when the map stopped at a new place (not after zoom or our own moves).
    if (metresBetween(resolvedAt.current, position) > 15) reverseGeocode(position);
  };

  const onSearchKey = (event) => {
    // Enter in the search box must never submit the booking form.
    if (event.key === "Enter" && !suggestions.length) { event.preventDefault(); return; }
    if (!suggestions.length) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex((index) => (index + 1) % suggestions.length); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex((index) => (index <= 0 ? suggestions.length : index) - 1); }
    else if (event.key === "Enter") { event.preventDefault(); choose(suggestions[Math.max(activeIndex, 0)]); }
    else if (event.key === "Escape") { setSuggestions([]); }
  };

  const listId = `${mapId}-suggestions`;
  return (
    <div className="lp-map-section">
      <div className="lp-search">
        <Search aria-hidden="true" size={16} />
        <input type="search" value={query} placeholder="Search area, street or landmark" autoComplete="off"
          role="combobox" aria-expanded={suggestions.length > 0} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          aria-label="Search for the service location"
          onChange={(event) => setQuery(event.target.value)} onKeyDown={onSearchKey} />
        {query && <button type="button" className="lp-icon-button" aria-label="Clear search" onClick={() => setQuery("")}><X size={14} /></button>}
      </div>
      {suggestions.length > 0 && (
        <ul className="lp-suggestions" id={listId} role="listbox" aria-label="Address suggestions">
          {suggestions.map((prediction, index) => (
            <li key={prediction.placeId} id={`${listId}-${index}`} role="option" aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()} onClick={() => choose(prediction)}>
              <MapPin aria-hidden="true" size={16} />
              <span>
                <strong>{prediction.mainText?.text ?? prediction.text.text}</strong>
                {prediction.secondaryText?.text && <small>{prediction.secondaryText.text}</small>}
              </span>
            </li>
          ))}
          <li className="lp-attribution" aria-hidden="true">powered by Google</li>
        </ul>
      )}

      <button type="button" className="lp-gps" onClick={useCurrentLocation} disabled={locating}>
        {locating ? <LoaderCircle className="lp-spin" size={16} aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />}
        {locating ? "Finding your location…" : "Use my current location"}
      </button>

      <div className="lp-map">
        <Map id={mapId} defaultCenter={startCenter} defaultZoom={startZoom} gestureHandling="greedy"
          disableDefaultUI zoomControl clickableIcons={false}
          onDragstart={() => setDragging(true)} onDragend={() => setDragging(false)} onIdle={onIdle} />
        <div className={`lp-pin ${dragging ? "is-lifted" : ""}`} aria-hidden="true">
          <MapPin size={38} strokeWidth={2.2} />
          <i />
        </div>
        {!location.serviceAddress && !dragging && (
          <p className="lp-map-hint">Move the map to place the pin on the exact location</p>
        )}
      </div>

      <div className="lp-address" aria-live="polite">
        <MapPin aria-hidden="true" size={18} />
        {resolving ? (
          <span className="lp-muted"><LoaderCircle className="lp-spin" size={14} aria-hidden="true" /> Finding the address…</span>
        ) : location.serviceAddress ? (
          <span><strong>Service location</strong>{location.serviceAddress}</span>
        ) : (
          <span className="lp-muted">No location selected yet</span>
        )}
      </div>
      {note && <p className="lp-note" role="status">{note}</p>}
    </div>
  );
}
