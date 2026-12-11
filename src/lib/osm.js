// Browser-side OpenStreetMap search for orphanages, old-age homes and care centres.
//
// Why in the browser: the free OpenStreetMap services (Overpass, Nominatim) are
// meant for browser-based, human-operated tools and block shared cloud servers
// such as Render. Asking from the user's own browser uses their connection,
// which is not blocked. The backend's /nearby endpoints stay as a fallback.

const OVERPASS_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const ATTEMPT_TIMEOUT_MS = 15000;
const OVERPASS_BUDGET_MS = 30000;
const RETRY_DELAYS_MS = [1500, 4000];
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_PREFIX = "dwjd:care:";

// POSIX regex for Overpass name search (no \b support, so "(^| )anath").
const OVERPASS_NAMES =
  "orphan|(^| )anath|children.?s home|child ?care|childcare|bal ?sadan|bal ?bhavan|balika|old.?age|oldage|vriddh|vridh|senior citizen|elderly|home for the aged|అనాథ|వృద్ధ";
const EXCLUDED_AMENITIES =
  "^(school|college|university|kindergarten|place_of_worship|restaurant|cafe|fuel|bank|hospital|clinic|pharmacy)$";

const ORPHANAGE_RE = /orphan|\banath|children.?s home|child ?care|childcare|bal ?sadan|bal ?bhavan|balika|అనాథ/i;
const OLD_AGE_RE = /old.?age|oldage|vriddh|vridh|senior.?citizen|elderly|home for the aged|\baged\b|వృద్ధ/i;
const CARE_NAME_RE = new RegExp(`${ORPHANAGE_RE.source}|${OLD_AGE_RE.source}|ashram|shelter home|care home|home for`, "i");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function boundingBox(lat, lng, radiusKm) {
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  return { south: lat - dLat, west: lng - dLng, north: lat + dLat, east: lng + dLng };
}

function classify(tags = {}) {
  const name = [tags.name, tags["name:en"], tags["name:te"]].filter(Boolean).join(" ");
  const socialFacility = String(tags.social_facility || "").toLowerCase();
  const socialFor = String(tags["social_facility:for"] || "").toLowerCase();
  const amenity = String(tags.amenity || "").toLowerCase();

  if (ORPHANAGE_RE.test(name)) return "orphanage";
  if (OLD_AGE_RE.test(name)) return "oldage";
  if (amenity === "orphanage" || /orphan|child|juvenile/.test(socialFor)) return "orphanage";
  if (
    amenity === "nursing_home" ||
    /nursing_home|assisted_living/.test(socialFacility) ||
    /senior|elder|old|aged|retire/.test(socialFor)
  ) {
    return "oldage";
  }
  return "other";
}

function buildAddress(tags = {}) {
  const parts = [
    tags["addr:housename"],
    tags["addr:street"],
    tags["addr:suburb"] || tags["addr:neighbourhood"],
    tags["addr:city"] || tags["addr:town"] || tags["addr:village"],
    tags["addr:state"],
    tags["addr:postcode"],
  ].filter(Boolean);
  return parts.length ? [...new Set(parts)].join(", ") : "";
}

const DEFAULT_NAME = { orphanage: "Orphanage", oldage: "Old age home", other: "Social care centre" };

/** Turns raw elements ({type,id,lat,lon|center,tags}) into the page's place shape. */
function formatPlaces(elements, lat, lng, radiusKm) {
  const seen = new Set();
  const places = [];

  for (const el of elements) {
    const plat = Number(el.lat ?? el.center?.lat);
    const plon = Number(el.lon ?? el.center?.lon);
    if (!Number.isFinite(plat) || !Number.isFinite(plon)) continue;

    const id = `${el.type}-${el.id}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const distance = distanceKm(lat, lng, plat, plon);
    if (distance > radiusKm) continue;

    const tags = el.tags || {};
    const type = classify(tags);
    places.push({
      id,
      type,
      name: tags.name || tags["name:en"] || tags["name:te"] || DEFAULT_NAME[type],
      address: buildAddress(tags),
      distance: Number(distance.toFixed(2)),
      lat: plat,
      lon: plon,
      phone: tags.phone || tags["contact:phone"] || tags["contact:mobile"] || "",
      website: tags.website || tags["contact:website"] || "",
      hours: tags.opening_hours || "",
    });
  }

  return places.sort((a, b) => a.distance - b.distance);
}

/* ---------------- Overpass ---------------- */

function overpassQuery(lat, lng, radiusKm) {
  const { south, west, north, east } = boundingBox(lat, lng, radiusKm);
  const bbox = `${south},${west},${north},${east}`;
  return `[out:json][timeout:25];
(
  nwr["social_facility"](${bbox});
  nwr["amenity"~"^(nursing_home|orphanage)$"](${bbox});
  nw["name"~"${OVERPASS_NAMES}",i]["amenity"!~"${EXCLUDED_AMENITIES}"](${bbox});
);
out center tags;`;
}

/** Asks every Overpass server at once; the first valid answer wins. */
async function overpassOnce(query, timeoutMs) {
  const controllers = OVERPASS_SERVERS.map(() => new AbortController());

  const attempts = OVERPASS_SERVERS.map(async (server, i) => {
    const timer = setTimeout(() => controllers[i].abort(), timeoutMs);
    try {
      const res = await fetch(server, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controllers[i].signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json(); // broken mirrors answer with HTML -> throws
      if (!Array.isArray(data?.elements)) throw new Error("Invalid response");
      return data.elements;
    } finally {
      clearTimeout(timer);
    }
  });

  try {
    const elements = await Promise.any(attempts);
    controllers.forEach((c) => c.abort());
    return elements;
  } catch {
    throw new Error("All Overpass servers failed.");
  }
}

async function overpassWithRetry(query) {
  const deadline = Date.now() + OVERPASS_BUDGET_MS;
  let lastError = new Error("Overpass time budget used up.");

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    if (attempt > 0) await sleep(RETRY_DELAYS_MS[attempt - 1]);
    const remaining = deadline - Date.now();
    if (remaining < 2000) break;
    try {
      return await overpassOnce(query, Math.min(ATTEMPT_TIMEOUT_MS, remaining));
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

/* ---------------- Nominatim ---------------- */

const NOMINATIM_QUERIES = ["orphanage", "old age home", "senior citizen", "nursing home", "children home", "social facility"];
const CARE_TYPES = new Set(["social_facility", "orphanage", "nursing_home"]);

async function nominatimSearch(lat, lng, radiusKm) {
  const { south, west, north, east } = boundingBox(lat, lng, radiusKm);
  const elements = [];
  let ok = 0;

  for (const q of NOMINATIM_QUERIES) {
    const params = new URLSearchParams({
      q,
      format: "jsonv2",
      extratags: "1",
      addressdetails: "1",
      limit: "50",
      bounded: "1",
      viewbox: `${west},${north},${east},${south}`,
    });
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = await res.json();
      ok += 1;
      for (const item of items) {
        if (!CARE_TYPES.has(item.type) && !CARE_NAME_RE.test(item.name || "")) continue;
        const a = item.address || {};
        elements.push({
          type: item.osm_type,
          id: item.osm_id,
          lat: Number(item.lat),
          lon: Number(item.lon),
          tags: {
            ...(item.extratags || {}),
            name: item.name || "",
            [item.category]: item.type,
            "addr:street": a.road,
            "addr:suburb": a.suburb || a.neighbourhood,
            "addr:city": a.city || a.town || a.village,
            "addr:state": a.state,
            "addr:postcode": a.postcode,
          },
        });
      }
    } catch {
      /* try the next phrase */
    }
    await sleep(1100); // Nominatim policy: at most one request per second
  }

  if (!ok) throw new Error("Nominatim is unavailable.");
  return elements;
}

/* ---------------- cache ---------------- */

const cacheKey = (lat, lng, radiusKm) => `${CACHE_PREFIX}${lat.toFixed(2)},${lng.toFixed(2)},${radiusKm}`;

function readCache(key, maxAgeMs) {
  try {
    const entry = JSON.parse(localStorage.getItem(key) || "null");
    if (entry && Date.now() - entry.time <= maxAgeMs) return entry.value;
  } catch {
    /* ignore */
  }
  return null;
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify({ time: Date.now(), value }));
  } catch {
    /* storage full or blocked */
  }
}

/* ---------------- public API ---------------- */

/**
 * Finds care facilities around a point, from the browser.
 * Resolves to { places, partial, source } or rejects if every source fails.
 */
export async function searchCareFacilities(lat, lng, radiusKm = 25) {
  const key = cacheKey(lat, lng, radiusKm);
  const fresh = readCache(key, CACHE_TTL_MS);
  if (fresh) return { ...fresh, cached: true };

  try {
    const elements = await overpassWithRetry(overpassQuery(lat, lng, radiusKm));
    const value = { places: formatPlaces(elements, lat, lng, radiusKm), partial: false, source: "overpass" };
    writeCache(key, value);
    return value;
  } catch {
    try {
      const elements = await nominatimSearch(lat, lng, radiusKm);
      return { places: formatPlaces(elements, lat, lng, radiusKm), partial: true, source: "nominatim" };
    } catch (error) {
      const stale = readCache(key, 7 * 24 * 60 * 60 * 1000);
      if (stale) return { ...stale, cached: true, stale: true };
      throw error;
    }
  }
}

/** Short area name ("Gachibowli, Hyderabad") for a point, or "" on failure. */
export async function reverseGeocode(lat, lng) {
  try {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lng), format: "jsonv2", zoom: "14", "accept-language": "en" });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`);
    if (!res.ok) return "";
    const data = await res.json();
    const a = data.address || {};
    return [a.suburb || a.neighbourhood || a.village, a.city || a.town || a.county, a.state].filter(Boolean).join(", ");
  } catch {
    return "";
  }
}

/**
 * Road route between two points: backend first (cached there), then the
 * public OSRM server straight from the browser. Resolves to
 * { latlngs: [[lat, lng], ...], km, min } or null.
 */
export async function fetchRoadRoute(baseUrl, from, to) {
  const qs = new URLSearchParams({ fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng });
  try {
    const res = await fetch(`${baseUrl}/nearby/route?${qs}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.latlngs?.length > 1) return { latlngs: data.latlngs, km: data.distanceKm, min: data.durationMin };
    }
  } catch {
    /* fall through to OSRM */
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;
    return {
      latlngs: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      km: Number((route.distance / 1000).toFixed(2)),
      min: Number((route.duration / 60).toFixed(1)),
    };
  } catch {
    return null;
  }
}
