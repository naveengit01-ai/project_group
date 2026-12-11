import { searchCareFacilities, reverseGeocode } from "../../../lib/osm";
import { BASE_URL } from "../../../api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AlertCircle,
  ArrowLeft,
  Baby,
  Building2,
  Car,
  Clock,
  Crosshair,
  ExternalLink,
  Globe,
  HeartHandshake,
  Info,
  LoaderCircle,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  Route as RouteIcon,
  Search,
  X,
} from "lucide-react";

/* ================= SETTINGS ================= */
// Everything is fetched once for the largest radius, then the smaller
// radius chips (10 / 20 / 25 km) filter the same list instantly.
const MAX_RADIUS_KM = 25;
const RADIUS_OPTIONS = [10, 20, 25];
const CACHE_MINUTES = 15;

// Backend address. No .env file is needed: when VITE_API_URL is not set, the
// live Render backend is used. For local testing, create a .env file with
// VITE_API_URL=http://localhost:5000 
const API_BASE_URL = BASE_URL;

// Render's free plan can take about a minute to wake up, and the map search
// itself can take up to ~40 seconds on a busy day.
const REQUEST_TIMEOUT_MS = 75000;
const SLOW_HINT_AFTER_MS = 8000;

const CATEGORIES = [
  { id: "all", label: "All", Icon: Building2 },
  { id: "orphanage", label: "Orphanages", Icon: Baby },
  { id: "oldage", label: "Old age homes", Icon: HeartHandshake },
  { id: "other", label: "Other care centres", Icon: Building2 },
];

const TYPE_META = {
  orphanage: { label: "Orphanage", Icon: Baby, tone: "lime", fallback: "Orphanage", emoji: "🧸" },
  oldage: { label: "Old age home", Icon: HeartHandshake, tone: "amber", fallback: "Old age home", emoji: "🏡" },
  other: { label: "Care centre", Icon: Building2, tone: "sky", fallback: "Social care centre", emoji: "🏢" },
};

/* ================= DISTANCE CALCULATION ================= */
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;

  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/* ================= HELPERS ================= */
function getPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 5 * 60 * 1000,
    });
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ================= BACKEND API ================= */
// GET helper with a timeout and automatic retries for network failures
// (which is what a sleeping Render server looks like to the browser).
async function apiGet(path, params = {}, { retries = 2 } = {}) {
  const url = new URL(`${API_BASE_URL}${path}`);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  });

  let lastError = new Error("Request failed.");

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let retryable = false;

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });

      let body;

      try {
        body = await response.json();
      } catch {
        throw new Error(
          `The server returned an unexpected response (${response.status}). Please try again in a moment.`
        );
      }

      if (!response.ok || body?.success === false) {
        throw new Error(body?.message || body?.error || `Request failed (${response.status}).`);
      }

      return body;
    } catch (error) {
      if (error.name === "AbortError") {
        lastError = new Error("The server took too long to respond. Please try again.");
      } else if (error instanceof TypeError) {
        // Network error, blocked request, or a server that is still waking up
        lastError = new Error("Can't reach the server. Check your internet connection and try again.");
        retryable = true;
      } else {
        lastError = error;
      }

      if (!retryable || attempt === retries) break;

      await sleep(3000);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

function normalizeFacilitiesResponse(body, userLat, userLng) {
  const rows = Array.isArray(body)
    ? body
    : body?.places ?? body?.facilities ?? body?.results ?? body?.data?.places ?? body?.data;

  if (!Array.isArray(rows)) {
    throw new Error("The facilities API response did not contain a list of places.");
  }

  return rows
    .map((row, index) => {
      const lat = Number(row.lat ?? row.latitude);
      const lon = Number(row.lon ?? row.lng ?? row.longitude);

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

      const rawType = String(row.type ?? row.category ?? "other").toLowerCase();

      const type =
        rawType.includes("orphan") || rawType === "childcare"
          ? "orphanage"
          : rawType.includes("old") || rawType.includes("elder") || rawType.includes("senior")
            ? "oldage"
            : "other";

      const distance = Number.isFinite(Number(row.distance))
        ? Number(row.distance)
        : getDistance(userLat, userLng, lat, lon);

      return {
        id: String(row.id ?? row.osmId ?? `${type}-${lat}-${lon}-${index}`),
        type,
        name: row.name || TYPE_META[type].fallback,
        address: row.address || "Address not available",
        distance,
        lat,
        lon,
        phone: row.phone || "",
        website: row.website || "",
        hours: row.hours || row.opening_hours || "",
      };
    })
    .filter(Boolean)
    .filter((place) => place.distance <= MAX_RADIUS_KM)
    .sort((a, b) => a.distance - b.distance);
}

async function fetchFacilities(lat, lng) {
  // 1. Search OpenStreetMap from this browser (the free map services block
  //    shared cloud servers, but allow browser-based tools).
  try {
    const result = await searchCareFacilities(lat, lng, MAX_RADIUS_KM);
    return {
      places: normalizeFacilitiesResponse(result.places, lat, lng),
      partial: Boolean(result.partial || result.stale),
    };
  } catch (browserError) {
    console.warn("Browser map search failed, asking the server:", browserError);
  }

  // 2. Fall back to the backend.
  const body = await apiGet("/nearby/facilities", { lat, lng, radiusKm: MAX_RADIUS_KM });

  return {
    places: normalizeFacilitiesResponse(body, lat, lng),
    partial: Boolean(body?.partial),
  };
}

async function fetchRoute(from, to) {
  const body = await apiGet(
    "/nearby/route",
    {
      fromLat: from.lat,
      fromLng: from.lng,
      toLat: to.lat,
      toLng: to.lon,
    },
    { retries: 1 }
  );

  const route = body.route || body.data?.route || body.data || body;
  const latlngs = route.latlngs || route.coordinates?.map(([lon, lat]) => [lat, lon]);

  if (!Array.isArray(latlngs) || latlngs.length < 2) {
    throw new Error("The route API did not return valid route coordinates.");
  }

  return {
    distanceKm: Number(route.distanceKm ?? route.distance_km),
    durationMin: Number(route.durationMin ?? route.duration_min),
    latlngs,
  };
}

async function lookupAreaName(lat, lng) {
  const local = await reverseGeocode(lat, lng);
  if (local) return local;

  try {
    const body = await apiGet("/nearby/reverse", { lat, lng }, { retries: 0 });

    return (
      body.areaName ||
      body.area ||
      body.address?.display_name ||
      body.display_name ||
      body.data?.areaName ||
      body.data?.area ||
      ""
    );
  } catch (err) {
    console.warn("Reverse-geocoding request failed:", err);
    return "";
  }
}

function formatDuration(minutes) {
  const total = Math.max(1, Math.round(minutes));
  if (total < 60) return `${total} min`;

  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function readCache(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved && Date.now() - saved.t < CACHE_MINUTES * 60 * 1000) return saved.places;
  } catch {
    /* ignore */
  }
  return null;
}

function writeCache(key, places) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), places }));
  } catch {
    /* ignore */
  }
}

const mapsSearchUrl = (term, lat, lng) =>
  `https://www.google.com/maps/search/${encodeURIComponent(term)}/@${lat},${lng},12z`;

const directionsUrl = (lat, lon) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;

/* ===== MAP ICONS (CSS pins, so no image files are needed) ===== */
const meIcon = L.divIcon({
  className: "nb-pin-wrap",
  html: '<span class="nb-me"><i></i></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function pinIcon(type, selected) {
  return L.divIcon({
    className: "nb-pin-wrap",
    html: `<span class="nb-pin ${type}${selected ? " sel" : ""}">${TYPE_META[type].emoji}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

/* ================= PAGE ================= */
export default function NearbyOrphanages() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [places, setPlaces] = useState([]);
  const [partial, setPartial] = useState(false);
  const [coords, setCoords] = useState(null);
  const [areaName, setAreaName] = useState("");
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState(null); // { kind, message }

  const [category, setCategory] = useState("all");
  const [radius, setRadius] = useState(MAX_RADIUS_KM);
  const [query, setQuery] = useState("");

  // Map and route
  const [selectedId, setSelectedId] = useState(null);
  const [route, setRoute] = useState(null);
  const [routeLoadingId, setRouteLoadingId] = useState(null);
  const [routeError, setRouteError] = useState("");

  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const circleRef = useRef(null);
  const routeCache = useRef(new Map());
  const visibleRef = useRef([]);
  const routeActiveRef = useRef(false);
  const loadIdRef = useRef(0);

  /* ===== GET USER LOCATION + LOAD PLACES FROM THE BACKEND ===== */
  const load = useCallback(async () => {
    // Ignore results from an older search if the user taps Refresh again
    const loadId = ++loadIdRef.current;
    const isStale = () => loadId !== loadIdRef.current;

    setLoading(true);
    setSlow(false);
    setError(null);
    setPartial(false);
    setRoute(null);
    setRouteError("");
    setSelectedId(null);
    routeCache.current.clear();

    if (!navigator.geolocation) {
      setError({ kind: "unsupported", message: "Geolocation is not supported in this browser." });
      setLoading(false);
      return;
    }

    let position;

    try {
      position = await getPosition();
    } catch (err) {
      if (isStale()) return;

      setError({
        kind: "denied",
        message:
          err?.code === 1
            ? "Location permission was denied."
            : "We couldn't get your location. Check that location is turned on.",
      });
      setLoading(false);
      return;
    }

    if (isStale()) return;

    const { latitude: lat, longitude: lng } = position.coords;
    setCoords({ lat, lng });

    lookupAreaName(lat, lng).then((name) => {
      if (!isStale()) setAreaName(name);
    });

    const cacheKey = `dwjd-nearby:${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cached = readCache(cacheKey);

    if (cached) {
      setPlaces(cached);
      setLoading(false);
      return;
    }

    const slowTimer = setTimeout(() => {
      if (!isStale()) setSlow(true);
    }, SLOW_HINT_AFTER_MS);

    try {
      const result = await fetchFacilities(lat, lng);

      if (isStale()) return;

      setPlaces(result.places);
      setPartial(result.partial);

      // Only complete results are cached
      if (!result.partial) writeCache(cacheKey, result.places);
    } catch (err) {
      if (isStale()) return;

      console.error("Nearby facilities API error:", err);

      setError({
        kind: "network",
        message: err?.message || "Failed to load nearby facilities. Please try again.",
      });
    } finally {
      clearTimeout(slowTimer);

      if (!isStale()) {
        setLoading(false);
        setSlow(false);
      }
    }
  }, []);

  useEffect(() => {
    load();

    return () => {
      // Cancel any in-flight search when leaving the page
      loadIdRef.current += 1;
    };
  }, [load]);

  /* ===== FILTERS ===== */
  const withinRadius = useMemo(
    () => places.filter((place) => place.distance <= radius),
    [places, radius]
  );

  const counts = useMemo(
    () => ({
      all: withinRadius.length,
      orphanage: withinRadius.filter((p) => p.type === "orphanage").length,
      oldage: withinRadius.filter((p) => p.type === "oldage").length,
      other: withinRadius.filter((p) => p.type === "other").length,
    }),
    [withinRadius]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    return withinRadius.filter((place) => {
      const matchesCategory = category === "all" || place.type === category;
      const matchesQuery = !q || `${place.name} ${place.address}`.toLowerCase().includes(q);

      return matchesCategory && matchesQuery;
    });
  }, [withinRadius, category, query]);

  visibleRef.current = visible;
  routeActiveRef.current = Boolean(route);

  /* ===== MAP ===== */
  const mapReady = Boolean(coords) && !error;
  const mapKey = mapReady ? `${coords.lat},${coords.lng}` : "";

  // 1. Create the map once the location is known
  useEffect(() => {
    if (!mapKey || !mapElRef.current) return undefined;

    const map = L.map(mapElRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 12,
      zoomControl: true,
      // Zoom animations and wheel-zoom use delayed timers inside Leaflet. If the
      // map is removed while one is pending (for example when an error message
      // replaces the map), Leaflet throws "_leaflet_pos" errors. Turning them
      // off avoids that, and it also stops the map from hijacking page scrolling.
      zoomAnimation: false,
      scrollWheelZoom: false,
    });

    // Scroll-wheel zoom only works after the map is clicked
    map.on("click", () => map.scrollWheelZoom.enable());
    map.on("mouseout", () => map.scrollWheelZoom.disable());

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors · Routing by <a href="https://project-osrm.org" target="_blank" rel="noopener noreferrer">OSRM</a>',
    }).addTo(map);

    L.marker([coords.lat, coords.lng], { icon: meIcon, zIndexOffset: 1000, keyboard: false })
      .addTo(map)
      .bindTooltip("You are here", { direction: "top", offset: [0, -12], className: "nb-tip" });

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeTimer = setTimeout(() => map.invalidateSize(), 0);

    return () => {
      clearTimeout(resizeTimer);

      // Stop anything still running before the map is destroyed
      try {
        map.scrollWheelZoom.disable();
        map.stop();
        map.remove();
      } catch (cleanupError) {
        console.warn("Map cleanup warning:", cleanupError);
      }

      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapKey]);

  const selectPlace = useCallback((id, { fly = false, scroll = false } = {}) => {
    setSelectedId(id);

    if (fly) {
      const place = visibleRef.current.find((p) => p.id === id);

      if (place && mapRef.current) {
        mapRef.current.flyTo([place.lat, place.lon], Math.max(mapRef.current.getZoom(), 14), {
          duration: 0.6,
        });
      }
    }

    if (scroll) {
      document.getElementById(`nb-card-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  // 2. Draw a pin for every visible place
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    visible.forEach((place) => {
      const selected = place.id === selectedId;

      const marker = L.marker([place.lat, place.lon], {
        icon: pinIcon(place.type, selected),
        zIndexOffset: selected ? 500 : 0,
        keyboard: false,
      });

      // textContent keeps names from the map data safe from HTML injection
      const label = document.createElement("span");
      label.textContent = `${place.name} · ${place.distance.toFixed(1)} km`;

      marker.bindTooltip(label, { direction: "top", offset: [0, -18], className: "nb-tip" });
      marker.on("click", () => selectPlace(place.id, { scroll: true }));
      marker.addTo(layer);
    });
  }, [visible, selectedId, mapKey, selectPlace]);

  // 3. Fit the map around the user and the visible places
  const fitAll = useCallback(() => {
    const map = mapRef.current;
    if (!map || !coords) return;

    const points = [[coords.lat, coords.lng], ...visibleRef.current.map((p) => [p.lat, p.lon])];

    if (points.length === 1) {
      map.setView(points[0], 12);
      return;
    }

    map.fitBounds(L.latLngBounds(points), { padding: [44, 44], maxZoom: 15 });
  }, [coords]);

  useEffect(() => {
    if (!routeActiveRef.current) fitAll();
  }, [visible, mapKey, fitAll]);

  // 4. Search-radius circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords) return;

    circleRef.current?.remove();
    circleRef.current = L.circle([coords.lat, coords.lng], {
      radius: radius * 1000,
      color: "#4ade80",
      weight: 1,
      opacity: 0.5,
      fillColor: "#16a34a",
      fillOpacity: 0.05,
      interactive: false,
    }).addTo(map);
  }, [radius, mapKey, coords]);

  // 5. Draw the route line
  useEffect(() => {
    const layer = routeLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    if (!route) return;

    L.polyline(route.latlngs, { color: "#f5f5f5", weight: 10, opacity: 0.55, lineCap: "round", interactive: false }).addTo(layer);
    L.polyline(route.latlngs, { color: "#4ade80", weight: 6, opacity: 0.95, lineCap: "round", lineJoin: "round", interactive: false }).addTo(layer);

    map.fitBounds(L.latLngBounds(route.latlngs), { padding: [56, 56] });
  }, [route, mapKey]);

  /* ===== ROUTE ACTIONS ===== */
  const showRoute = async (place) => {
    if (!coords || routeLoadingId) return;

    setRouteError("");
    setSelectedId(place.id);

    const cached = routeCache.current.get(place.id);

    if (cached) {
      setRoute(cached);
      return;
    }

    setRouteLoadingId(place.id);

    try {
      const result = await fetchRoute(coords, place);
      const full = { ...result, placeId: place.id };

      routeCache.current.set(place.id, full);
      setRoute(full);
    } catch (err) {
      console.error("Route error:", err);
      setRoute(null);
      setRouteError("We couldn't get the road route right now. You can still open it in Google Maps.");
    } finally {
      setRouteLoadingId(null);
    }
  };

  const clearRoute = () => {
    setRoute(null);
    setRouteError("");
    routeActiveRef.current = false;
    fitAll();
  };

  const routePlace = route ? places.find((p) => p.id === route.placeId) : null;
  const loadingPlace = routeLoadingId ? places.find((p) => p.id === routeLoadingId) : null;

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  const lat = coords?.lat;
  const lng = coords?.lng;

  /* ================= UI ================= */
  return (
    <div className="nb-root">
      <style>{CSS}</style>

      <div className="nb-wrap">
        <motion.button
          type="button"
          onClick={() => navigate("/afterlogin/donate")}
          className="nb-btn nb-btn-glass nb-btn-sm nb-back"
          {...item(0)}
        >
          <ArrowLeft size={16} />
          Back to donation types
        </motion.button>

        {/* HERO */}
        <header className="nb-hero">
          <motion.div
            className="nb-badge"
            animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <MapPin size={26} />
          </motion.div>
          <motion.p className="nb-eyebrow" {...item(1)}>Near you</motion.p>
          <motion.h1 className="nb-title" {...item(2)}>
            Orphanages and old age homes <span>around you.</span>
          </motion.h1>
          <motion.p className="nb-lead" {...item(3)}>
            Find care homes within {MAX_RADIUS_KM} km of your current location, see them on the map and
            get the road route, so your donation reaches someone close by.
          </motion.p>
        </header>

        {/* CONTROLS */}
        <motion.section className="nb-glass nb-controls" {...item(4)}>
          <div className="nb-where">
            <span className="nb-where-icon">
              <MapPin size={18} />
            </span>
            <div>
              <p className="nb-where-label">Searching near</p>
              <p className="nb-where-value">
                {coords
                  ? areaName || `${lat.toFixed(3)}, ${lng.toFixed(3)}`
                  : loading
                    ? "Finding your location…"
                    : "Location unavailable"}
              </p>
            </div>

            <button
              type="button"
              className="nb-btn nb-btn-glass nb-btn-sm nb-refresh"
              onClick={load}
              disabled={loading}
              aria-label="Search again"
            >
              <RefreshCw size={15} className={loading ? "nb-spin" : ""} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="nb-control-row">
            <div className="nb-search">
              <Search size={17} />
              <input
                type="search"
                className="nb-input"
                placeholder="Search by name or area"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search places"
              />
            </div>

            <LayoutGroup id="radius">
              <div className="nb-seg" role="radiogroup" aria-label="Distance">
                {RADIUS_OPTIONS.map((km) => {
                  const active = radius === km;

                  return (
                    <button
                      key={km}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRadius(km)}
                      className={active ? "on" : ""}
                    >
                      {active && (
                        <motion.span
                          layoutId="radius-pill"
                          className="pill"
                          transition={reduceMotion ? { duration: 0 } : { type: "spring", damping: 30, stiffness: 400 }}
                        />
                      )}
                      <span>{km} km</span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>

          <LayoutGroup id="category">
            <div className="nb-tabs" role="tablist" aria-label="Type of place">
              {CATEGORIES.map(({ id, label, Icon }) => {
                const active = category === id;

                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(id)}
                    className={`nb-tab ${active ? "on" : ""}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="category-pill"
                        className="pill"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", damping: 30, stiffness: 400 }}
                      />
                    )}
                    <span className="nb-tab-in">
                      <Icon size={15} />
                      {label}
                      <b>{counts[id]}</b>
                    </span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </motion.section>

        {/* PARTIAL RESULTS NOTICE */}
        {partial && !loading && !error && (
          <motion.div
            className="nb-notice"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Info size={16} />
            <span>
              Showing quick results. Places that are listed only by name may be missing. Tap Refresh to try
              the full search again.
            </span>
          </motion.div>
        )}

        {/* RESULTS: list + map */}
        {error ? (
          <motion.div
            className="nb-glass nb-state nb-state-error"
            role="alert"
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="nb-state-icon">
              <AlertCircle size={26} />
            </span>
            <h3>{error.kind === "denied" ? "Location access needed" : "Something went wrong"}</h3>
            <p>{error.message}</p>
            {error.kind === "denied" && (
              <p className="nb-state-hint">
                Allow location for this site in your browser settings, then try again.
              </p>
            )}
            <button type="button" className="nb-btn nb-btn-primary" onClick={load}>
              <RefreshCw size={16} /> Try again
            </button>
          </motion.div>
        ) : (
          <div className="nb-split">
            {/* LIST */}
            <div className="nb-list">
              {loading ? (
                <div aria-busy="true" role="status">
                  <p className="nb-loading-text">
                    <LoaderCircle size={18} className="nb-spin" />
                    Finding care homes near you…
                  </p>

                  {slow && (
                    <p className="nb-wake">
                      The server may be waking up or the map service is busy. The first search can take up
                      to a minute. Thanks for your patience.
                    </p>
                  )}

                  <div className="nb-grid">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="nb-glass nb-card nb-skeleton">
                        <span className="s1" />
                        <span className="s2" />
                        <span className="s3" />
                        <span className="s4" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : visible.length === 0 ? (
                <motion.div
                  className="nb-glass nb-state"
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <span className="nb-state-icon lime">
                    <Info size={26} />
                  </span>
                  <h3>No listed places found</h3>
                  <p>
                    OpenStreetMap doesn't list every care home yet, especially in smaller towns. Try a
                    larger distance, or search on Google Maps below.
                  </p>

                  {coords && (
                    <div className="nb-links">
                      <a className="nb-btn nb-btn-lime" href={mapsSearchUrl("orphanages", lat, lng)} target="_blank" rel="noopener noreferrer">
                        <Baby size={16} /> Orphanages on Maps <ExternalLink size={14} />
                      </a>
                      <a className="nb-btn nb-btn-lime" href={mapsSearchUrl("old age homes", lat, lng)} target="_blank" rel="noopener noreferrer">
                        <HeartHandshake size={16} /> Old age homes on Maps <ExternalLink size={14} />
                      </a>
                    </div>
                  )}
                </motion.div>
              ) : (
                <>
                  <p className="nb-count" aria-live="polite">
                    Showing <strong>{visible.length}</strong> place{visible.length === 1 ? "" : "s"} within {radius} km
                  </p>

                  <div className="nb-grid">
                    <AnimatePresence mode="popLayout">
                      {visible.map((place, index) => {
                        const meta = TYPE_META[place.type];
                        const Icon = meta.Icon;
                        const isSelected = selectedId === place.id;
                        const hasRoute = route?.placeId === place.id;
                        const routing = routeLoadingId === place.id;

                        return (
                          <motion.article
                            key={place.id}
                            id={`nb-card-${place.id}`}
                            layout={!reduceMotion}
                            className={`nb-glass nb-card ${isSelected ? "sel" : ""}`}
                            initial={reduceMotion ? false : { opacity: 0, y: 22 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.3) }}
                            whileHover={reduceMotion ? undefined : { y: -4 }}
                            onClick={() => selectPlace(place.id, { fly: true })}
                          >
                            <div className="nb-card-top">
                              <span className={`nb-type ${meta.tone}`}>
                                <Icon size={14} /> {meta.label}
                              </span>
                              <span className="nb-dist">
                                <MapPin size={13} /> {place.distance.toFixed(1)} km
                              </span>
                            </div>

                            <h3 className="nb-name">{place.name}</h3>
                            <p className="nb-address">{place.address}</p>

                            {hasRoute && (
                              <p className="nb-road">
                                <Car size={15} />
                                {route.distanceKm.toFixed(1)} km by road · about {formatDuration(route.durationMin)}
                              </p>
                            )}

                            {(place.phone || place.hours) && (
                              <ul className="nb-meta">
                                {place.phone && (
                                  <li>
                                    <Phone size={14} /> {place.phone}
                                  </li>
                                )}
                                {place.hours && (
                                  <li>
                                    <Clock size={14} /> {place.hours}
                                  </li>
                                )}
                              </ul>
                            )}

                            <div className="nb-actions" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                className="nb-btn nb-btn-primary nb-btn-sm"
                                onClick={() => (hasRoute ? clearRoute() : showRoute(place))}
                                disabled={Boolean(routeLoadingId)}
                              >
                                {routing ? (
                                  <>
                                    <LoaderCircle size={15} className="nb-spin" /> Finding route…
                                  </>
                                ) : hasRoute ? (
                                  <>
                                    <X size={15} /> Hide route
                                  </>
                                ) : (
                                  <>
                                    <RouteIcon size={15} /> Show route
                                  </>
                                )}
                              </button>

                              <a
                                className="nb-btn nb-btn-glass nb-btn-sm"
                                href={directionsUrl(place.lat, place.lon)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Navigation size={15} /> Open in Maps
                              </a>

                              {place.phone && (
                                <a
                                  className="nb-btn nb-btn-glass nb-btn-sm"
                                  href={`tel:${place.phone.split(/[;,]/)[0].replace(/\s+/g, "")}`}
                                >
                                  <Phone size={15} /> Call
                                </a>
                              )}

                              {place.website && (
                                <a
                                  className="nb-btn nb-btn-glass nb-btn-sm"
                                  href={/^https?:\/\//i.test(place.website) ? place.website : `https://${place.website}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Globe size={15} /> Website
                                </a>
                              )}
                            </div>
                          </motion.article>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </>
              )}
            </div>

            {/* MAP */}
            <aside className="nb-mapcol" aria-label="Map">
              <div className="nb-glass nb-mapwrap">
                <div
                  ref={mapElRef}
                  className="nb-map"
                  role="application"
                  aria-label="Map of nearby care homes"
                />

                {!coords && (
                  <div className="nb-map-wait">
                    <LoaderCircle size={22} className="nb-spin" />
                    Getting your location…
                  </div>
                )}

                {coords && (
                  <button type="button" className="nb-recenter" onClick={fitAll}>
                    <Crosshair size={15} /> Recenter
                  </button>
                )}

                <AnimatePresence>
                  {(routeLoadingId || route || routeError) && (
                    <motion.div
                      key="routebar"
                      className="nb-glass nb-routebar"
                      role="status"
                      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 16 }}
                      transition={{ duration: 0.25 }}
                    >
                      {routeLoadingId ? (
                        <p className="nb-routebar-text">
                          <LoaderCircle size={17} className="nb-spin" />
                          Finding the road route{loadingPlace ? ` to ${loadingPlace.name}` : ""}…
                        </p>
                      ) : routeError ? (
                        <>
                          <p className="nb-routebar-text err">
                            <AlertCircle size={17} />
                            {routeError}
                          </p>
                          <button type="button" className="nb-x" onClick={clearRoute} aria-label="Dismiss">
                            <X size={16} />
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="nb-routebar-main">
                            <span className="nb-routebar-icon">
                              <Car size={18} />
                            </span>
                            <div>
                              <p className="nb-routebar-title">{routePlace?.name || "Selected place"}</p>
                              <p className="nb-routebar-sub">
                                <strong>{route.distanceKm.toFixed(1)} km</strong> by road ·{" "}
                                <strong>{formatDuration(route.durationMin)}</strong> by car
                              </p>
                            </div>
                          </div>

                          <div className="nb-routebar-actions">
                            {routePlace && (
                              <a
                                className="nb-btn nb-btn-lime nb-btn-sm"
                                href={directionsUrl(routePlace.lat, routePlace.lon)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Navigation size={14} /> Navigate
                              </a>
                            )}
                            <button type="button" className="nb-x" onClick={clearRoute} aria-label="Hide route">
                              <X size={16} />
                            </button>
                          </div>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <ul className="nb-legend" aria-label="Map legend">
                <li><i className="me" /> You</li>
                <li><i className="lime" /> Orphanage</li>
                <li><i className="amber" /> Old age home</li>
                <li><i className="sky" /> Other</li>
              </ul>
            </aside>
          </div>
        )}

        {!error && !loading && coords && visible.length > 0 && (
          <div className="nb-glass nb-more">
            <p>Can't find the place you're looking for? Search on Google Maps too.</p>
            <div className="nb-links">
              <a className="nb-btn nb-btn-lime nb-btn-sm" href={mapsSearchUrl("orphanages", lat, lng)} target="_blank" rel="noopener noreferrer">
                Orphanages <ExternalLink size={14} />
              </a>
              <a className="nb-btn nb-btn-lime nb-btn-sm" href={mapsSearchUrl("old age homes", lat, lng)} target="_blank" rel="noopener noreferrer">
                Old age homes <ExternalLink size={14} />
              </a>
            </div>
          </div>
        )}

        <p className="nb-note">
          <Info size={14} />
          Public data from OpenStreetMap contributors. It may be incomplete or out of date, so please
          call before visiting. Road routes are estimates.
        </p>
      </div>
    </div>
  );
}

/* Transparent root: the Afterlogin gradient shows through, same width and
   padding as the other donation pages. */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.nb-root{position:relative;width:100%;padding:38px 16px 100px;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif;overflow-x:clip}
.nb-root *,.nb-root *::before,.nb-root *::after{box-sizing:border-box}
.nb-root button{font-family:inherit}
.nb-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.nb-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.nb-glass{background:#141414}}

.nb-spin{animation:nbSpin .8s linear infinite}
@keyframes nbSpin{to{transform:rotate(360deg)}}

/* Hero */
.nb-back{margin-bottom:22px}
.nb-hero{text-align:center;max-width:780px;margin:0 auto 30px}
.nb-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 20px;color:#ffffff;
  background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.nb-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.nb-title{font-size:clamp(30px,5.2vw,54px);line-height:1.1;margin:0 0 14px;font-weight:800;letter-spacing:-.03em}
.nb-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.nb-lead{margin:0 auto;max-width:600px;color:#a3a3a3;font-size:15px;line-height:1.75}

/* Controls */
.nb-controls{position:relative;margin-bottom:26px;padding:clamp(18px,3vw,26px);border-radius:26px}
.nb-controls::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.nb-controls>*{position:relative}
.nb-where{display:flex;align-items:center;gap:14px;margin-bottom:18px}
.nb-where>div{flex:1;min-width:0}
.nb-where-icon{display:grid;place-items:center;width:44px;height:44px;flex-shrink:0;border-radius:14px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.nb-where-label{margin:0;font-size:12px;color:#a3a3a3}
.nb-where-value{margin:2px 0 0;font-size:16px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nb-control-row{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:16px}
.nb-search{position:relative;flex:1;min-width:220px}
.nb-search svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#737373;pointer-events:none;transition:color .25s}
.nb-search:focus-within svg{color:#4ade80}
.nb-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;color-scheme:dark;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.nb-input::placeholder{color:#737373}
.nb-input:hover{border-color:#262626}
.nb-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}

.nb-seg{position:relative;display:inline-grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;padding:4px;border-radius:15px;background:#141414;border:1px solid #262626}
.nb-seg button{position:relative;border:0;border-radius:11px;padding:11px 18px;background:none;color:#a3a3a3;font-size:13px;font-weight:800;cursor:pointer;transition:color .25s}
.nb-seg button.on{color:#f5f5f5}
.nb-seg button:focus-visible,.nb-tab:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.16)}
.nb-seg .pill,.nb-tab .pill{position:absolute;inset:0;border-radius:11px;background:#16a34a;box-shadow:0 8px 20px -8px rgba(34,197,94,0.24)}
.nb-seg span{position:relative}

.nb-tabs{display:flex;gap:6px;padding:4px;overflow-x:auto;border-radius:16px;background:#141414;border:1px solid #262626;scrollbar-width:none}
.nb-tabs::-webkit-scrollbar{display:none}
.nb-tab{position:relative;flex-shrink:0;border:0;border-radius:12px;padding:11px 16px;background:none;color:#a3a3a3;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap;transition:color .25s}
.nb-tab.on{color:#f5f5f5}
.nb-tab-in{position:relative;display:inline-flex;align-items:center;gap:8px}
.nb-tab b{display:grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:99px;font-size:11px;background:#1a1a1a}
.nb-tab.on b{background:rgba(15,23,42,0.45)}

/* Notices */
.nb-notice{display:flex;align-items:flex-start;gap:10px;margin:0 0 20px;padding:13px 16px;border-radius:16px;font-size:13px;line-height:1.6;color:#fbbf24;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.35)}
.nb-notice svg{flex-shrink:0;margin-top:2px}
.nb-wake{margin:-6px 0 18px;padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.6;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}

/* Split: list + map */
.nb-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:22px;align-items:start}
.nb-list{min-width:0}
.nb-mapcol{position:sticky;top:110px;min-width:0}

.nb-count{margin:0 0 16px;font-size:14px;color:#a3a3a3}
.nb-count strong{color:#4ade80}
.nb-grid{display:grid;grid-template-columns:1fr;gap:18px}
.nb-card{position:relative;display:flex;flex-direction:column;padding:22px;border-radius:24px;cursor:pointer;transition:border-color .3s,box-shadow .3s}
.nb-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.nb-card>*{position:relative}
.nb-card:hover{border-color:rgba(34,197,94,.35)}
.nb-card.sel{border-color:#16a34a;box-shadow:0 0 0 4px rgba(34,197,94,0.05),0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
.nb-card-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px}
.nb-type{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:12px;font-weight:800;border:1px solid}
.nb-type.lime{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.nb-type.amber{color:#fbbf24;background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.35)}
.nb-type.sky{color:#2dd4bf;background:rgba(20,184,166,.12);border-color:rgba(20,184,166,.35)}
.nb-dist{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:800;color:#4ade80}
.nb-name{margin:0;font-size:20px;font-weight:800;letter-spacing:-.02em;line-height:1.3;overflow-wrap:anywhere}
.nb-address{margin:8px 0 0;color:#a3a3a3;font-size:14px;line-height:1.65;overflow-wrap:anywhere}
.nb-road{display:flex;align-items:center;gap:8px;margin:12px 0 0;padding:9px 12px;border-radius:12px;font-size:13px;font-weight:700;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.nb-meta{margin:14px 0 0;padding:14px 0 0;list-style:none;display:grid;gap:8px;border-top:1px solid #222222}
.nb-meta li{display:flex;align-items:flex-start;gap:9px;font-size:13px;color:#d4d4d4;overflow-wrap:anywhere}
.nb-meta svg{flex-shrink:0;margin-top:2px;color:#4ade80}
.nb-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:auto;padding-top:20px;cursor:default}

.nb-skeleton{gap:12px;min-height:190px;animation:nbPulse 1.4s ease-in-out infinite;cursor:default}
.nb-skeleton span{display:block;height:14px;border-radius:8px;background:#1a1a1a}
.nb-skeleton .s1{width:38%;height:24px;border-radius:99px}
.nb-skeleton .s2{width:75%;height:20px}
.nb-skeleton .s3{width:55%}
.nb-skeleton .s4{width:45%;height:38px;border-radius:12px;margin-top:auto}
@keyframes nbPulse{0%,100%{opacity:1}50%{opacity:.55}}
.nb-loading-text{display:flex;align-items:center;gap:10px;margin:0 0 18px;font-size:14px;color:#d4d4d4}

/* Map */
.nb-mapwrap{position:relative;isolation:isolate;z-index:0;overflow:hidden;height:min(74vh,700px);min-height:440px;border-radius:26px}
.nb-map{position:absolute;inset:0;background:#141414;font-family:inherit}
.nb-map .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) saturate(.6) brightness(.82) contrast(.92)}
.nb-map .leaflet-control-zoom{border:1px solid #262626!important;border-radius:14px!important;overflow:hidden;box-shadow:0 10px 30px -10px rgba(0,0,0,0.40)!important}
.nb-map .leaflet-control-zoom a{background:#141414;color:#f5f5f5;border-bottom-color:#262626}
.nb-map .leaflet-control-zoom a:hover{background:rgba(34,197,94,.16);color:#f5f5f5}
.nb-map .leaflet-control-attribution{background:rgba(0,0,0,.65);color:#a3a3a3;font-size:10px;border-radius:8px 0 0 0}
.nb-map .leaflet-control-attribution a{color:#4ade80}
.nb-map .nb-tip{background:#141414;color:#f5f5f5;border:1px solid rgba(34,197,94,.35);border-radius:10px;padding:6px 10px;font-size:12px;font-weight:700;box-shadow:0 10px 24px -8px rgba(0,0,0,0.40)}
.nb-map .leaflet-tooltip-top.nb-tip::before{border-top-color:#262626}
.nb-pin-wrap{background:none;border:0}
.nb-pin{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;font-size:18px;background:#141414;border:3px solid;box-shadow:0 8px 18px rgba(0,0,0,0.40);transition:transform .2s,box-shadow .2s}
.nb-pin.orphanage{border-color:#16a34a}
.nb-pin.oldage{border-color:#d97706}
.nb-pin.other{border-color:#0d9488}
.nb-pin.sel{transform:scale(1.3);box-shadow:0 0 0 6px rgba(34,197,94,0.14),0 10px 24px rgba(0,0,0,0.40)}
.nb-me{position:relative;display:block;width:22px;height:22px}
.nb-me i{position:absolute;inset:3px;border-radius:50%;background:#0d9488;border:3px solid #3a3a3a;box-shadow:0 4px 12px rgba(0,0,0,0.40)}
.nb-me::after{content:"";position:absolute;inset:0;border-radius:50%;background:rgba(20,184,166,.22);animation:nbPing 2s ease-out infinite}
@keyframes nbPing{from{transform:scale(.6);opacity:1}to{transform:scale(2.4);opacity:0}}
.nb-map-wait{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;gap:10px;font-size:14px;color:#d4d4d4;background:rgba(0,0,0,.65)}
.nb-recenter{position:absolute;top:12px;right:12px;z-index:1000;display:inline-flex;align-items:center;gap:7px;padding:9px 13px;border-radius:12px;font-size:12px;font-weight:800;color:#f5f5f5;cursor:pointer;
  background:#141414;border:1px solid #262626;box-shadow:0 10px 24px -10px rgba(0,0,0,0.40);transition:background .2s}
.nb-recenter:hover{background:rgba(34,197,94,.16)}
.nb-recenter:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.16)}

.nb-routebar{position:absolute;left:12px;right:12px;bottom:28px;z-index:1000;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:18px;background:#141414}
.nb-routebar-main{display:flex;align-items:center;gap:12px;min-width:0}
.nb-routebar-icon{display:grid;place-items:center;width:40px;height:40px;flex-shrink:0;border-radius:13px;color:#ffffff;background:#16a34a}
.nb-routebar-title{margin:0;font-size:14px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nb-routebar-sub{margin:3px 0 0;font-size:12px;color:#d4d4d4}
.nb-routebar-sub strong{color:#4ade80}
.nb-routebar-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
.nb-routebar-text{display:flex;align-items:center;gap:10px;margin:0;font-size:13px;line-height:1.5;color:#d4d4d4}
.nb-routebar-text.err{color:#f87171}
.nb-routebar-text svg{flex-shrink:0}
.nb-x{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border-radius:10px;border:1px solid #262626;background:#1a1a1a;color:#f5f5f5;cursor:pointer;transition:background .2s}
.nb-x:hover{background:#222222}
.nb-x:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.16)}

.nb-legend{display:flex;flex-wrap:wrap;gap:14px;margin:12px 4px 0;padding:0;list-style:none;font-size:12px;color:#a3a3a3}
.nb-legend li{display:flex;align-items:center;gap:7px}
.nb-legend i{width:12px;height:12px;border-radius:50%;border:2px solid}
.nb-legend i.me{background:#0d9488;border-color:#3a3a3a}
.nb-legend i.lime{border-color:#16a34a;background:#141414}
.nb-legend i.amber{border-color:#d97706;background:#141414}
.nb-legend i.sky{border-color:#0d9488;background:#141414}

/* States */
.nb-state{display:flex;flex-direction:column;align-items:center;max-width:620px;margin:10px auto 0;padding:clamp(28px,5vw,48px);border-radius:28px;text-align:center}
.nb-list .nb-state{margin:0;max-width:none}
.nb-state h3{margin:18px 0 8px;font-size:22px;font-weight:800}
.nb-state p{margin:0;max-width:460px;color:#d4d4d4;font-size:14px;line-height:1.75}
.nb-state-hint{margin-top:10px!important;color:#a3a3a3!important;font-size:13px!important}
.nb-state .nb-btn-primary{margin-top:22px}
.nb-state-icon{display:grid;place-items:center;width:58px;height:58px;border-radius:50%;color:#f87171;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35)}
.nb-state-icon.lime{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.nb-state-error{border-color:rgba(239,68,68,.35)}
.nb-links{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:22px}
.nb-more{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;margin-top:26px;padding:18px 22px;border-radius:22px}
.nb-more p{margin:0;font-size:13px;color:#d4d4d4}
.nb-more .nb-links{margin:0}
.nb-note{display:flex;align-items:flex-start;justify-content:center;gap:8px;margin:34px auto 0;max-width:680px;text-align:center;font-size:12px;line-height:1.7;color:#737373}
.nb-note svg{flex-shrink:0;margin-top:3px;color:#4ade80}

/* Buttons */
.nb-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;text-decoration:none;
  padding:13px 18px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;white-space:nowrap;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.nb-btn:active:not(:disabled){transform:scale(.98)}
.nb-btn:disabled{opacity:.55;cursor:not-allowed}
.nb-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.nb-btn-sm{padding:10px 14px;font-size:13px}
.nb-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.nb-btn-glass:hover:not(:disabled){background:#222222}
.nb-btn-lime{color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.nb-btn-lime:hover{background:rgba(34,197,94,.10)}
.nb-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.nb-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.nb-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.nb-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}

@media (max-width:1020px){
  .nb-split{grid-template-columns:1fr}
  .nb-mapcol{position:static;order:-1}
  .nb-mapwrap{height:360px;min-height:0}
}
@media (max-width:560px){
  .nb-root{padding:26px 11px 80px}
  .nb-refresh span{display:none}
  .nb-more{flex-direction:column;align-items:flex-start}
  .nb-routebar{flex-wrap:wrap}
}
@media (prefers-reduced-motion:reduce){
  .nb-root *,.nb-root *::before,.nb-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
