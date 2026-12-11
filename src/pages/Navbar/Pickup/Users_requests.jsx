import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { apiFetch } from "../../../api";
import { getSocket } from "../../../lib/realtime";
import { formatKm, isCoord, timeAgo, useGeolocation } from "../../../lib/geo";
import LiveMap from "../../../components/LiveMap";
import DonorWarning from "../../../components/DonorWarning";
import "../../../styles/live.css";

import CatIcon from "../../../components/CatIcon";
/*
 * Rider: available pickups, nearest first, refreshed live when donors create
 * requests or other riders accept them.
 */

const TYPES = [
  { key: "all", label: "All" },
  { key: "food", label: "🍲 Food" },
  { key: "clothes", label: "👕 Clothes" },
  { key: "other", label: "🎁 Other" },
];

export default function UsersRequests() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const { position, error: gpsError } = useGeolocation(true);

  const [pickups, setPickups] = useState([]);
  const [activeRideId, setActiveRideId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [type, setType] = useState("all");
  const [view, setView] = useState("list");
  const [accepting, setAccepting] = useState(null);
  const [toast, setToast] = useState("");
  const [fresh, setFresh] = useState(0);
  const positionRef = useRef(null);
  const toastTimer = useRef(null);

  positionRef.current = position;

  const flash = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const pos = positionRef.current;
      const qs = pos ? `?lat=${pos.lat}&lng=${pos.lng}` : "";
      const data = await apiFetch(`/rider/available-pickups${qs}`);
      setPickups(Array.isArray(data.donations) ? data.donations : []);
      setActiveRideId(data.active_ride_id || null);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Re-sort once the first GPS fix arrives
  const hadFix = useRef(false);
  useEffect(() => {
    if (position && !hadFix.current) {
      hadFix.current = true;
      load({ quiet: true });
    }
  }, [position, load]);

  // Let waiting donors see this rider nearby: share position about once a minute
  const lastShared = useRef(0);
  useEffect(() => {
    if (!position || Date.now() - lastShared.current < 60000) return;
    lastShared.current = Date.now();
    apiFetch("/rider/location", { method: "POST", body: { lat: position.lat, lng: position.lng, accuracy: position.accuracy } }).catch(() => {});
  }, [position]);

  // Live list updates
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const onNew = () => {
      setFresh((n) => n + 1);
      load({ quiet: true });
    };
    const onRemoved = ({ id }) => setPickups((list) => list.filter((p) => String(p._id) !== String(id)));
    socket.on("pickups:new", onNew);
    socket.on("pickups:removed", onRemoved);
    const poll = window.setInterval(() => load({ quiet: true }), 30000);
    return () => {
      socket.off("pickups:new", onNew);
      socket.off("pickups:removed", onRemoved);
      window.clearInterval(poll);
    };
  }, [load]);

  useEffect(() => {
    if (!fresh) return undefined;
    const t = window.setTimeout(() => setFresh(0), 4000);
    return () => window.clearTimeout(t);
  }, [fresh]);

  const accept = async (donation) => {
    setAccepting(donation._id);
    try {
      const body = { donation_id: donation._id, ...(position ? { lat: position.lat, lng: position.lng } : {}) };
      await apiFetch("/rider/pickup", { method: "POST", body });
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      navigate("/afterlogin/pickup/active", { state: { justAccepted: true } });
    } catch (err) {
      if (err.status === "active_ride_exists") {
        setActiveRideId(err.data?.donation_id || activeRideId || "active");
      }
      flash(err.message);
      if (err.status === "already_taken") {
        setPickups((list) => list.filter((p) => p._id !== donation._id));
      }
    } finally {
      setAccepting(null);
    }
  };

  const list = useMemo(() => (type === "all" ? pickups : pickups.filter((p) => p.item_type === type)), [pickups, type]);

  const markers = useMemo(() => {
    const out = list
      .filter((p) => isCoord(p.pickup_coords))
      .map((p) => ({
        id: p._id,
        kind: "pickup",
        lat: p.pickup_coords.lat,
        lng: p.pickup_coords.lng,
        label: `${p.item_name} · ${p.quantity} item(s)`,
      }));
    if (position) out.push({ id: "me", kind: "rider", lat: position.lat, lng: position.lng, heading: position.heading, label: "You" });
    return out;
  }, [list, position]);

  const fade = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    exit: reduceMotion ? undefined : { opacity: 0, scale: 0.96 },
    transition: { duration: 0.35, delay: Math.min(i, 8) * 0.04 },
  });

  return (
    <div className="lv-root">
      <div className="lv-wrap">
        <div className="lv-top">
          <div>
            <p className="lv-eyebrow">Rider</p>
            <h1 className="lv-title">
              Available <span>pickups</span>
            </h1>
            <p className="lv-sub">
              {position ? "Sorted by distance from you." : "Allow location access to see the nearest pickups first."}
            </p>
          </div>
          <div className="lv-row" style={{ alignItems: "center" }}>
            <span className="lv-pill live">{pickups.length} open</span>
            <button className="lv-btn lv-btn-glass lv-btn-sm" onClick={() => navigate("/afterlogin/pickup/my-rides")}>
              My rides
            </button>
          </div>
        </div>

        <AnimatePresence>
          {activeRideId && (
            <motion.button
              type="button"
              className="lv-alert info"
              style={{ width: "100%", marginBottom: 16, cursor: "pointer", border: 0, textAlign: "left", fontFamily: "inherit" }}
              onClick={() => navigate("/afterlogin/pickup/active")}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              🛵 <span style={{ flex: 1 }}>You have a ride in progress. Finish it before accepting another.</span>
              <b>Open ride →</b>
            </motion.button>
          )}
        </AnimatePresence>

        {gpsError && <div className="lv-alert warn" style={{ marginBottom: 16 }}>📍 {gpsError}</div>}

        <div className="lv-row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div className="lv-tabs" role="tablist" aria-label="Item type">
            {TYPES.map((t) => (
              <button key={t.key} role="tab" aria-selected={type === t.key} className={`lv-tab ${type === t.key ? "on" : ""}`} onClick={() => setType(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="lv-tabs" role="tablist" aria-label="View">
            <button className={`lv-tab ${view === "list" ? "on" : ""}`} onClick={() => setView("list")}>☰ List</button>
            <button className={`lv-tab ${view === "map" ? "on" : ""}`} onClick={() => setView("map")}>🗺️ Map</button>
          </div>
        </div>

        <AnimatePresence>
          {fresh > 0 && (
            <motion.div className="lv-alert info" style={{ marginBottom: 14 }} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
              ✨ New pickup request nearby
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="lv-alert err" style={{ marginBottom: 16 }}>
            {error}
            <button className="lv-btn lv-btn-glass lv-btn-sm" style={{ marginLeft: "auto" }} onClick={() => load()}>Retry</button>
          </div>
        )}

        {view === "map" && (
          <div style={{ marginBottom: 18 }}>
            <LiveMap markers={markers} fitKey={`${view}:${type}:${markers.length}`} height={420} />
          </div>
        )}

        {loading ? (
          <div className="lv-list">
            {[0, 1, 2].map((n) => <div key={n} className="lv-skel" />)}
          </div>
        ) : list.length === 0 ? (
          <div className="lv-glass lv-card lv-empty">
            <div className="e">🌤️</div>
            <h3>No pickups right now</h3>
            <p className="lv-muted">New requests appear here instantly. Keep this screen open.</p>
          </div>
        ) : (
          <div className="lv-list">
            <AnimatePresence>
              {list.map((p, i) => (
                <motion.article key={p._id} layout className={`lv-glass lv-job ${p.donor_warning ? "warn" : ""}`} {...fade(i)}>
                  <div className="lv-job-head">
                    <div className="lv-job-icon"><CatIcon kind={p.item_type} size={20} /></div>
                    <div style={{ minWidth: 0 }}>
                      <h3>{p.item_name}</h3>
                      <p>{p.quantity} item(s) · {timeAgo(p.createdAt)}</p>
                    </div>
                    <div className="lv-job-dist">
                      {p.distance_km != null ? formatKm(p.distance_km) : "—"}
                      <small>{p.distance_km != null ? "away" : "no GPS pin"}</small>
                    </div>
                  </div>
                  <p className="lv-muted" style={{ margin: 0 }}>📍 {p.pickup_location}</p>
                  {p.preferred_destination?.name && (
                    <p className="lv-donor-choice">💚 Deliver to <b>{p.preferred_destination.name}</b> (donor&apos;s choice)</p>
                  )}
                  <DonorWarning warning={p.donor_warning} />
                  <div className="lv-job-meta">
                    <span className={`lv-pill ${p.price_type === "paid" ? "warn" : "ok"}`}>
                      {p.price_type === "paid" ? `₹${p.price_amount}` : "Free"}
                    </span>
                    {p.donor?.name && <span className="lv-pill">👤 {p.donor.name}</span>}
                    {p.remarks && <span className="lv-pill" title={p.remarks}>📝 Note</span>}
                  </div>
                  <button
                    className="lv-btn lv-btn-primary lv-btn-block"
                    disabled={Boolean(activeRideId) || accepting === p._id}
                    onClick={() => accept(p)}
                  >
                    {accepting === p._id ? "Accepting…" : activeRideId ? "Finish current ride first" : "Accept pickup"}
                  </button>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div className="lv-toast" role="status" initial={{ opacity: 0, y: 20, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, y: 20, x: "-50%" }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
