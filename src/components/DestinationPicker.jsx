import { useCallback, useEffect, useMemo, useState } from "react";
import { Bike, Check, MapPin, Search, Navigation, RefreshCw } from "lucide-react";
import { BASE_URL } from "../api";
import { searchCareFacilities } from "../lib/osm";
import { distanceKm, formatKm } from "../lib/geo";

/*
 * "Where should your donation go?"
 *   - Let the rider choose: the rider picks the nearest place after pickup.
 *   - Choose a place: the donor picks from the same orphanages / old-age homes
 *     riders see (within 25 km of the pickup point). The rider must deliver there.
 *
 * value / onChange: null (rider chooses) or { name, address, type, lat, lng }.
 */

const RADIUS_KM = 25;
const TYPE_LABEL = { orphanage: "Orphanage", oldage: "Old-age home", other: "Care home" };
const TYPE_ICON = { orphanage: "🧒", oldage: "👵", other: "🏡" };
const FILTERS = [
  { id: "all", label: "All" },
  { id: "orphanage", label: "Orphanages" },
  { id: "oldage", label: "Old-age homes" },
  { id: "other", label: "Care homes" },
];
const PAGE = 12;

async function loadPlaces(lat, lng) {
  try {
    // From the browser first: the free map services often block cloud servers.
    return (await searchCareFacilities(lat, lng, RADIUS_KM)).places;
  } catch {
    const qs = new URLSearchParams({ lat, lng, radiusKm: RADIUS_KM });
    const res = await fetch(`${BASE_URL}/nearby/facilities?${qs}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Could not load nearby places.");
    return data.places || [];
  }
}

function locate() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Location isn't available on this device."));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(new Error(err.code === 1 ? "Location is blocked. Allow it, or tap Use GPS for the pickup address." : "Couldn't get your location.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
}

export default function DestinationPicker({ origin, value, onChange, disabled = false }) {
  const [mode, setMode] = useState(value ? "choose" : "rider");
  const [ownPoint, setOwnPoint] = useState(null);
  const [places, setPlaces] = useState(null); // null = not loaded
  const [state, setState] = useState("idle"); // idle | loading | error
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  // Search around the pickup point when we have it, otherwise around the device.
  const point = origin && Number.isFinite(origin.lat) ? origin : ownPoint;
  const pointKey = point ? `${point.lat.toFixed(3)},${point.lng.toFixed(3)}` : "";

  const fetchPlaces = useCallback(async (p) => {
    setState("loading");
    setError("");
    try {
      const list = await loadPlaces(p.lat, p.lng);
      setPlaces([...list].sort((a, b) => a.distance - b.distance));
      setState("idle");
    } catch (err) {
      setError(err.message || "Could not load nearby places.");
      setPlaces([]);
      setState("error");
    }
  }, []);

  useEffect(() => {
    if (mode !== "choose" || !point) return;
    fetchPlaces(point);
    setShown(PAGE);
    // pointKey captures the meaningful change in `point`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, pointKey, fetchPlaces]);

  // A chosen place must stay within range of the (possibly updated) pickup point.
  useEffect(() => {
    if (value && point && distanceKm(point, value) > RADIUS_KM) onChange(null);
  }, [pointKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const useMyLocation = async () => {
    setState("loading");
    setError("");
    try {
      setOwnPoint(await locate());
    } catch (err) {
      setError(err.message);
      setState("error");
    }
  };

  const pickMode = (next) => {
    setMode(next);
    if (next === "rider") onChange(null);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (places || []).filter(
      (p) =>
        (filter === "all" || p.type === filter) &&
        (!q || `${p.name} ${p.address || ""}`.toLowerCase().includes(q))
    );
  }, [places, filter, query]);

  const selectedId = value ? `${value.lat},${value.lng}` : "";
  const select = (p) =>
    onChange({ name: p.name, address: p.address || "", type: p.type, lat: p.lat, lng: p.lon ?? p.lng });

  return (
    <div className="dsp" aria-disabled={disabled}>
      <style>{CSS}</style>

      <div className="dsp-modes" role="radiogroup" aria-label="Where should your donation go?">
        <button
          type="button"
          role="radio"
          aria-checked={mode === "rider"}
          className={`dsp-mode ${mode === "rider" ? "on" : ""}`}
          onClick={() => pickMode("rider")}
          disabled={disabled}
        >
          <span className="dsp-mode-ic"><Bike size={18} /></span>
          <span>
            <b>Let the rider choose</b>
            <small>Fastest. The rider takes it to the nearest orphanage or home.</small>
          </span>
          <span className="dsp-radio" aria-hidden />
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === "choose"}
          className={`dsp-mode ${mode === "choose" ? "on" : ""}`}
          onClick={() => pickMode("choose")}
          disabled={disabled}
        >
          <span className="dsp-mode-ic"><MapPin size={18} /></span>
          <span>
            <b>Choose a specific place</b>
            <small>Pick an orphanage, old-age home or care home within {RADIUS_KM} km.</small>
          </span>
          <span className="dsp-radio" aria-hidden />
        </button>
      </div>

      {mode === "choose" && (
        <div className="dsp-panel">
          {value && (
            <div className="dsp-chosen">
              <Check size={16} />
              <span>
                Delivering to <b>{value.name}</b>
                {point ? ` · ${formatKm(distanceKm(point, value))} from pickup` : ""}
              </span>
            </div>
          )}

          {!point ? (
            <div className="dsp-empty">
              <p>Add your pickup location with <b>Use GPS</b> above, or search around where you are now.</p>
              <button type="button" className="dsp-btn" onClick={useMyLocation} disabled={state === "loading" || disabled}>
                {state === "loading" ? <span className="dsp-spin" /> : <Navigation size={15} />}
                {state === "loading" ? "Locating…" : "Find places near me"}
              </button>
              {error && <p className="dsp-err">{error}</p>}
            </div>
          ) : state === "loading" ? (
            <div className="dsp-empty">
              <span className="dsp-spin" /> Finding orphanages and homes within {RADIUS_KM} km…
            </div>
          ) : (
            <>
              <div className="dsp-tools">
                <div className="dsp-search">
                  <Search size={15} />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setShown(PAGE);
                    }}
                    placeholder="Search by name or area"
                    aria-label="Search places"
                  />
                </div>
                <div className="dsp-filters">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`dsp-filter ${filter === f.id ? "on" : ""}`}
                      onClick={() => {
                        setFilter(f.id);
                        setShown(PAGE);
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="dsp-empty">
                  <p className="dsp-err">{error}</p>
                  <button type="button" className="dsp-btn" onClick={() => fetchPlaces(point)}>
                    <RefreshCw size={14} /> Try again
                  </button>
                </div>
              )}

              {!error && visible.length === 0 && (
                <div className="dsp-empty">
                  <p>
                    {places?.length
                      ? "No places match. Try another filter or search."
                      : `We couldn't find care homes within ${RADIUS_KM} km. Let the rider choose instead.`}
                  </p>
                </div>
              )}

              <ul className="dsp-list">
                {visible.slice(0, shown).map((p) => {
                  const on = selectedId === `${p.lat},${p.lon ?? p.lng}`;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={`dsp-place ${on ? "on" : ""}`}
                        onClick={() => select(p)}
                        aria-pressed={on}
                        disabled={disabled}
                      >
                        <span className="dsp-place-ic" aria-hidden>{TYPE_ICON[p.type] || "🏡"}</span>
                        <span className="dsp-place-txt">
                          <b>{p.name}</b>
                          <small>
                            {TYPE_LABEL[p.type] || "Care home"}
                            {p.address ? ` · ${p.address}` : ""}
                          </small>
                        </span>
                        <em>{formatKm(p.distance)}</em>
                        <span className="dsp-tick" aria-hidden>{on && <Check size={13} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {visible.length > shown && (
                <button type="button" className="dsp-more" onClick={() => setShown((n) => n + PAGE)}>
                  Show {Math.min(PAGE, visible.length - shown)} more
                </button>
              )}

              <p className="dsp-note">
                The rider will deliver to the place you choose. Places come from OpenStreetMap; distances are straight-line.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const CSS = `
.dsp{display:grid;gap:12px;font-family:inherit;color:#f5f5f5}
.dsp *{box-sizing:border-box}
.dsp button{font-family:inherit}
.dsp-modes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.dsp-mode{position:relative;display:flex;align-items:flex-start;gap:11px;text-align:left;padding:14px;border-radius:16px;cursor:pointer;color:#f5f5f5;
  background:#1a1a1a;border:1px solid #262626;transition:border-color .2s,background .2s}
.dsp-mode:hover{border-color:#3f3f46}
.dsp-mode.on{border-color:#16a34a;background:rgba(34,197,94,.08)}
.dsp-mode b{display:block;font-size:13.5px;margin-bottom:3px;padding-right:20px}
.dsp-mode small{display:block;font-size:12px;line-height:1.5;color:#a3a3a3}
.dsp-mode-ic{flex:0 0 36px;height:36px;border-radius:11px;display:grid;place-items:center;color:#4ade80;background:rgba(34,197,94,.12)}
.dsp-radio{position:absolute;top:14px;right:14px;width:16px;height:16px;border-radius:50%;border:2px solid #525252}
.dsp-mode.on .dsp-radio{border-color:#22c55e;box-shadow:inset 0 0 0 3px #1a1a1a;background:#22c55e}
.dsp-panel{display:grid;gap:12px;padding:14px;border-radius:16px;background:#111;border:1px solid #262626}
.dsp-chosen{display:flex;align-items:center;gap:9px;padding:10px 12px;border-radius:12px;font-size:13px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.dsp-chosen b{color:#f5f5f5}
.dsp-chosen svg{flex:0 0 auto}
.dsp-tools{display:grid;gap:10px}
.dsp-search{display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;background:#1a1a1a;border:1px solid #262626;color:#737373}
.dsp-search input{flex:1;min-width:0;height:40px;border:0;outline:0;background:transparent;color:#f5f5f5;font:inherit;font-size:13px}
.dsp-filters{display:flex;flex-wrap:wrap;gap:6px}
.dsp-filter{padding:7px 12px;border-radius:99px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;background:#1a1a1a;border:1px solid #262626}
.dsp-filter.on{color:#fff;background:#16a34a;border-color:transparent}
.dsp-list{list-style:none;margin:0;padding:0;display:grid;gap:7px;max-height:360px;overflow:auto}
.dsp-place{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:13px;cursor:pointer;color:#f5f5f5;
  background:#1a1a1a;border:1px solid #262626;transition:border-color .2s,background .2s}
.dsp-place:hover{border-color:#3f3f46}
.dsp-place.on{border-color:#16a34a;background:rgba(34,197,94,.10)}
.dsp-place-ic{flex:0 0 34px;height:34px;border-radius:10px;display:grid;place-items:center;font-size:17px;background:#141414}
.dsp-place-txt{flex:1;min-width:0}
.dsp-place-txt b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsp-place-txt small{display:block;font-size:11.5px;color:#a3a3a3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsp-place em{flex:0 0 auto;font-style:normal;font-size:12px;font-weight:800;color:#4ade80}
.dsp-tick{flex:0 0 20px;height:20px;border-radius:50%;display:grid;place-items:center;border:1.5px solid #3f3f46;color:#fff}
.dsp-place.on .dsp-tick{background:#16a34a;border-color:#16a34a}
.dsp-more{justify-self:center;padding:8px 14px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;color:#4ade80;background:transparent;border:1px solid #262626}
.dsp-empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px 8px;text-align:center;font-size:13px;color:#a3a3a3}
.dsp-empty p{margin:0;line-height:1.6}
.dsp-empty b{color:#f5f5f5}
.dsp-btn{display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border:0;border-radius:11px;cursor:pointer;font-size:12.5px;font-weight:800;color:#fff;background:#16a34a}
.dsp-btn:disabled{opacity:.7}
.dsp-err{margin:0;font-size:12px;color:#f87171}
.dsp-note{margin:0;font-size:11px;line-height:1.5;color:#737373}
.dsp-spin{display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:dspSpin .7s linear infinite;vertical-align:middle}
@keyframes dspSpin{to{transform:rotate(360deg)}}
@media (max-width:600px){.dsp-modes{grid-template-columns:1fr}}
`;
