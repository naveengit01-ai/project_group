import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BASE_URL, apiFetch } from "../../../api";
import { getSocket, emitWithAck } from "../../../lib/realtime";
import { distanceKm, formatKm, formatMinutes, isCoord, navigationUrl, useGeolocation } from "../../../lib/geo";
import LiveMap from "../../../components/LiveMap";
import DonorWarning from "../../../components/DonorWarning";
import DeliveryProofSheet from "../../../components/DeliveryProofSheet";
import DeliveryProofCard from "../../../components/DeliveryProofCard";
import { fetchRoadRoute, searchCareFacilities } from "../../../lib/osm";
import "../../../styles/live.css";

import { Flag, Navigation, Package } from "lucide-react";
import CatIcon from "../../../components/CatIcon";
/*
 * Rider: the ride in progress.
 *   picked    -> navigate to donor, verify pickup code (or release the ride)
 *   collected -> choose a destination (nearby orphanages / care homes), navigate, mark delivered
 * The rider's GPS is shared live with the donor until delivery.
 */

const PLACE_ICON = { orphanage: "🧒", oldage: "👵", care: "🏥" };
const REPORT_REASONS = [
  { id: "poor_quality", label: "Not in good condition", icon: "👎" },
  { id: "spoiled", label: "Spoiled / unsafe food", icon: "🤢" },
  { id: "wrong_items", label: "Items don't match", icon: "🔀" },
  { id: "not_available", label: "Items not available", icon: "📭" },
  { id: "donor_unreachable", label: "Donor unreachable", icon: "📵" },
  { id: "other", label: "Something else", icon: "✍️" },
];
const SOCKET_SEND_MS = 3000;
const REST_SEND_MS = 10000;

export default function ActiveRide() {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  const [ride, setRide] = useState(undefined); // undefined = loading, null = none
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [route, setRoute] = useState(null);
  const [places, setPlaces] = useState(null);
  const [placesError, setPlacesError] = useState("");
  const [panel, setPanel] = useState(null); // null | "report" | "release"
  const [reportReason, setReportReason] = useState("");
  const [reportMessage, setReportMessage] = useState("");
  const [releaseReason, setReleaseReason] = useState("");
  const [proofOpen, setProofOpen] = useState(false);
  const [sharing, setSharing] = useState("idle"); // idle | live | rest
  const [done, setDone] = useState(null);

  const toastTimer = useRef(null);
  const lastSent = useRef(0);
  const routeKey = useRef("");

  const status = ride?.donation_status;
  const rideActive = status === "picked" || status === "collected";
  const { position, error: gpsError } = useGeolocation(rideActive || ride === undefined);

  const flash = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch("/rider/active-ride");
      setRide(data.ride || null);
      setError("");
    } catch (err) {
      setError(err.message);
      setRide((cur) => (cur === undefined ? null : cur));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (location.state?.justAccepted) flash("Pickup accepted! Head to the donor 🛵");
  }, [location.state, flash]);

  // Keep the screen awake while riding (supported browsers only)
  useEffect(() => {
    if (!rideActive || !("wakeLock" in navigator)) return undefined;
    let lock = null;
    const acquire = () => navigator.wakeLock.request("screen").then((l) => (lock = l)).catch(() => {});
    acquire();
    const onVisible = () => document.visibilityState === "visible" && acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release?.().catch(() => {});
    };
  }, [rideActive]);

  // Watch our own donation for donor-side changes (e.g. cancellation)
  useEffect(() => {
    if (!rideActive || !ride?._id) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;
    const id = String(ride._id);
    const watch = () => emitWithAck("donation:watch", id);
    const onUpdate = ({ donation }) => {
      if (String(donation?._id) !== id) return;
      if (donation.donation_status === "cancelled") {
        flash("The donor cancelled this donation.");
        setRide(null);
      } else {
        load();
      }
    };
    if (socket.connected) watch();
    socket.on("connect", watch);
    socket.on("donation:update", onUpdate);
    return () => {
      socket.emit("donation:unwatch", id);
      socket.off("connect", watch);
      socket.off("donation:update", onUpdate);
    };
  }, [rideActive, ride?._id, load, flash]);

  // Share live location
  useEffect(() => {
    if (!rideActive || !position) return;
    const socket = getSocket();
    const now = Date.now();
    const payload = {
      lat: position.lat,
      lng: position.lng,
      heading: position.heading,
      speed: position.speed,
      accuracy: position.accuracy,
    };

    if (socket?.connected) {
      if (now - lastSent.current < SOCKET_SEND_MS) return;
      lastSent.current = now;
      socket.emit("rider:location", payload, (reply) => setSharing(reply?.ok ? "live" : "rest"));
    } else {
      if (now - lastSent.current < REST_SEND_MS) return;
      lastSent.current = now;
      apiFetch("/rider/location", { method: "POST", body: payload })
        .then(() => setSharing("rest"))
        .catch(() => setSharing("idle"));
    }
  }, [position, rideActive]);

  const pickup = isCoord(ride?.pickup_coords) ? ride.pickup_coords : null;
  const dest = isCoord(ride?.delivery_destination) ? ride.delivery_destination : null;
  // The donor picked the place: the rider delivers there and can't change it.
  const donorChoice = ride?.preferred_destination?.name ? ride.preferred_destination : null;
  const target = status === "picked" ? pickup : status === "collected" ? dest : null;

  // Road route to the current target
  useEffect(() => {
    if (!position || !target) {
      setRoute(null);
      routeKey.current = "";
      return;
    }
    const key = `${status}:${position.lat.toFixed(3)},${position.lng.toFixed(3)}:${target.lat},${target.lng}`;
    if (key === routeKey.current) return;
    routeKey.current = key;
    fetchRoadRoute(BASE_URL, position, target).then((r) => r && setRoute(r));
  }, [position, target, status]);

  // Nearby destinations once items are collected
  const placesOrigin = position || pickup;
  const loadPlaces = useCallback(async () => {
    if (!placesOrigin) {
      setPlacesError("Waiting for your location to find nearby destinations…");
      return;
    }
    setPlacesError("");
    setPlaces(null);
    try {
      let list;
      try {
        // Search from the browser first: the free map services block cloud servers.
        list = (await searchCareFacilities(placesOrigin.lat, placesOrigin.lng, 20)).places;
      } catch {
        const qs = new URLSearchParams({ lat: placesOrigin.lat, lng: placesOrigin.lng, radiusKm: 20 });
        const res = await fetch(`${BASE_URL}/nearby/facilities?${qs}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not load nearby places.");
        list = data.places || [];
      }
      setPlaces(list.slice(0, 25));
    } catch (err) {
      setPlacesError(err.message);
      setPlaces([]);
    }
  }, [placesOrigin]);

  const needsPlaces = status === "collected" && !donorChoice && places === null && Boolean(placesOrigin);
  useEffect(() => {
    if (needsPlaces) loadPlaces();
  }, [needsPlaces, loadPlaces]);

  // ---------------- actions ----------------
  const verifyOtp = async (e) => {
    e?.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setOtpError("Enter the 6-digit code from the donor.");
      return;
    }
    setBusy("otp");
    setOtpError("");
    try {
      const data = await apiFetch("/verify-donate-otp", { method: "POST", body: { donation_id: ride._id, otp } });
      setRide(data.donation);
      setOtp("");
      if (navigator.vibrate) navigator.vibrate(120);
      flash("Items collected ✅ Now choose where to deliver.");
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setBusy("");
    }
  };

  const chooseDestination = async (place) => {
    setBusy(`dest:${place.id}`);
    try {
      const data = await apiFetch("/rider/destination", {
        method: "POST",
        body: { donation_id: ride._id, name: place.name, address: place.address, type: place.type, lat: place.lat, lng: place.lon ?? place.lng },
      });
      setRide(data.donation);
      flash(`Destination set: ${place.name}`);
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy("");
    }
  };

  const onDelivered = (donation) => {
    setProofOpen(false);
    setDone(donation);
    setRide(null);
    if (navigator.vibrate) navigator.vibrate([80, 60, 160]);
  };

  const reportProblem = async () => {
    if (!reportReason) return;
    setBusy("report");
    try {
      await apiFetch("/rider/report-pickup", {
        method: "POST",
        body: { donation_id: ride._id, reason: reportReason, message: reportMessage },
      });
      flash("Reported. The donation was cancelled and the donor was told why.");
      navigate("/afterlogin/pickup/requests", { replace: true });
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy("");
    }
  };

  const release = async () => {
    setBusy("release");
    try {
      await apiFetch("/rider/reject-pickup", { method: "POST", body: { donation_id: ride._id, reason: releaseReason } });
      flash("Ride released. It's back in the pickup list.");
      navigate("/afterlogin/pickup/requests", { replace: true });
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy("");
    }
  };

  // ---------------- map ----------------
  const markers = useMemo(() => {
    const out = [];
    if (position) out.push({ id: "me", kind: "rider", lat: position.lat, lng: position.lng, heading: position.heading, label: "You" });
    if (pickup && status === "picked") out.push({ id: "pickup", kind: "pickup", ...pickup, label: ride?.pickup_location });
    if (dest) out.push({ id: "dest", kind: "destination", lat: dest.lat, lng: dest.lng, label: dest.name });
    if (status === "collected" && !dest && !donorChoice && Array.isArray(places)) {
      places.slice(0, 15).forEach((p) =>
        out.push({ id: `p-${p.id}`, kind: "place", lat: p.lat, lng: p.lon, label: `${p.name} · ${formatKm(p.distance)}`, onClick: () => chooseDestination(p) })
      );
    }
    return out;
    // chooseDestination is stable enough for marker clicks; avoid re-creating markers on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position, pickup, dest, donorChoice, status, places, ride?.pickup_location]);

  const fitKey = `${status}:${dest ? "d" : ""}:${places ? places.length : "-"}:${Boolean(position)}:${route ? 1 : 0}`;
  const straight = position && target ? distanceKm(position, target) : null;
  const etaMin = route?.min ?? (straight != null ? (straight * 1.3 * 60) / 22 : null);
  const kmLeft = route?.km ?? (straight != null ? straight * 1.3 : null);
  const navTarget = target;

  const fade = (i = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: i * 0.06 },
  });

  // ---------------- states ----------------
  if (done) {
    return (
      <div className="lv-root">
        <div className="lv-wrap" style={{ maxWidth: 560 }}>
          <motion.div className="lv-glass lv-card lv-empty" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 16 }}>
            <motion.div className="e" animate={reduceMotion ? undefined : { rotate: [0, -10, 10, 0], scale: [1, 1.2, 1] }} transition={{ duration: 0.9 }}>
              🎉
            </motion.div>
            <h3>{done.delivery_proof?.needs_review ? "Delivered · sent for admin review" : "Delivered successfully · Verified ✅"}</h3>
            <p className="lv-muted">
              {done.item_name} reached {done.delivery_destination?.name || "its destination"}. The donor has been notified
              and can see your photo.
            </p>
            {done.delivery_proof && (
              <div style={{ marginTop: 16, textAlign: "left" }}>
                <DeliveryProofCard proof={done.delivery_proof} title="Your delivery proof" />
              </div>
            )}
            <div className="lv-row" style={{ marginTop: 18 }}>
              <button className="lv-btn lv-btn-glass" onClick={() => navigate("/afterlogin/pickup/my-rides")}>My rides</button>
              <button className="lv-btn lv-btn-primary" onClick={() => navigate("/afterlogin/pickup/requests")}>Next pickup →</button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  if (ride === undefined) {
    return (
      <div className="lv-root">
        <div className="lv-wrap lv-grid">
          <div className="lv-skel" style={{ height: 420 }} />
          <div className="lv-skel" style={{ height: 420 }} />
        </div>
      </div>
    );
  }

  if (!ride) {
    return (
      <div className="lv-root">
        <div className="lv-wrap" style={{ maxWidth: 560 }}>
          <div className="lv-glass lv-card lv-empty">
            <div className="e">🛵</div>
            <h3>No active ride</h3>
            <p className="lv-muted">{error || "Accept a pickup to start navigating."}</p>
            <button className="lv-btn lv-btn-primary" style={{ marginTop: 16 }} onClick={() => navigate("/afterlogin/pickup/requests")}>
              Find pickups
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Reach donor (0) -> Collect (1) -> Choose place (2) -> Deliver (3)
  const currentStep = status === "picked" ? 0 : dest ? 3 : 2;

  return (
    <div className="lv-root">
      <div className="lv-wrap">
        <motion.div className="lv-top" {...fade(0)}>
          <div>
            <p className="lv-eyebrow">Active ride</p>
            <h1 className="lv-title">
              <span className="lv-title-icon"><CatIcon kind={ride.item_type} size={20} /></span> <span>{ride.item_name}</span>
            </h1>
            <p className="lv-sub">{ride.quantity} item(s){ride.price_type === "paid" ? ` · ₹${ride.price_amount}` : " · Free"}</p>
          </div>
          <span className={`lv-pill ${sharing === "live" ? "live" : sharing === "rest" ? "ok" : "warn"}`}>
            {sharing === "live" ? "Sharing live location" : sharing === "rest" ? "Sharing location" : "Location not shared yet"}
          </span>
        </motion.div>

        {gpsError && <div className="lv-alert warn" style={{ marginBottom: 14 }}>📍 {gpsError}</div>}

        <motion.section className="lv-glass lv-card" style={{ marginBottom: 18 }} {...fade(1)}>
          <div className="lv-hero">
            <div className="lv-hero-icon">{status === "picked" ? <Package size={24} /> : dest ? <Flag size={24} /> : <Navigation size={24} />}</div>
            <div>
              <h2>{status === "picked" ? "Go to the pickup point" : dest ? `Deliver to ${dest.name}` : "Choose a destination"}</h2>
              <p>{status === "picked" ? ride.pickup_location : dest ? dest.address || "Follow the route on the map" : "Pick a nearby orphanage or care home below."}</p>
              {donorChoice && (
                <p className="lv-donor-choice">
                  💚 {status === "picked" ? "After pickup, deliver to " : "Donor's choice: "}
                  <b>{donorChoice.name}</b>
                </p>
              )}
            </div>
            {target && etaMin != null && (
              <div className="lv-eta">
                <b>{formatMinutes(etaMin)}</b>
                <small>{formatKm(kmLeft)}</small>
              </div>
            )}
          </div>
          <ol className="lv-steps">
            {["Reach donor", "Collect (OTP)", "Choose place", "Deliver"].map((label, i) => (
              <li key={label} className={`lv-step ${i < currentStep ? "done" : ""} ${i === currentStep ? "now" : ""}`}>
                <div className="lv-dot">{i < currentStep ? "✓" : i + 1}</div>
                <span>{label}</span>
              </li>
            ))}
          </ol>
          {navTarget && (
            <a className="lv-btn lv-btn-primary lv-btn-block" style={{ marginTop: 16 }} href={navigationUrl(navTarget, position)} target="_blank" rel="noreferrer">
              🧭 Start navigation
            </a>
          )}
          {status === "picked" && !pickup && (
            <div className="lv-alert info" style={{ marginTop: 14 }}>
              The donor did not share a GPS pin. Use the address above or call them.
            </div>
          )}
        </motion.section>

        <div className="lv-grid">
          <motion.div {...fade(2)}>
            <LiveMap markers={markers} route={route?.latlngs} fitKey={fitKey} height={460} />
          </motion.div>

          <div className="lv-stack">
            {ride.donor && (
              <motion.section className="lv-glass lv-card" {...fade(3)}>
                <p className="lv-section-title">Donor</p>
                <div className="lv-person">
                  <div className="lv-avatar">{(ride.donor.name || "D").charAt(0).toUpperCase()}</div>
                  <div>
                    <h3>{ride.donor.name || "Donor"}</h3>
                    <p>{ride.pickup_location}</p>
                  </div>
                  {ride.donor.phone && <a className="lv-btn lv-btn-primary lv-btn-sm" href={`tel:${ride.donor.phone}`}>📞 Call</a>}
                </div>
                {ride.remarks && <p className="lv-muted" style={{ marginTop: 12 }}>📝 {ride.remarks}</p>}
                {status === "picked" && ride.donor_warning && (
                  <div style={{ marginTop: 12 }}>
                    <DonorWarning warning={ride.donor_warning} />
                  </div>
                )}
              </motion.section>
            )}

            {status === "picked" && (
              <motion.section className="lv-glass lv-card" {...fade(4)}>
                <p className="lv-section-title">Pickup code</p>
                <form onSubmit={verifyOtp}>
                  <input
                    className="lv-otp-input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="••••••"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    aria-label="6-digit pickup code"
                  />
                  {otpError && <div className="lv-alert err" style={{ marginTop: 10 }}>{otpError}</div>}
                  <button className="lv-btn lv-btn-primary lv-btn-block" style={{ marginTop: 12 }} disabled={busy === "otp" || otp.length !== 6}>
                    {busy === "otp" ? "Verifying…" : "Verify & collect"}
                  </button>
                </form>
                <p className="lv-muted" style={{ marginTop: 10 }}>Ask the donor for the code shown in their app.</p>

                <div className="lv-divider" />
                <AnimatePresence mode="wait" initial={false}>
                  {panel === null && (
                    <motion.div key="choose" className="lv-row" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <button className="lv-btn lv-btn-warn lv-btn-sm" onClick={() => setPanel("report")}>⚠️ Problem with items</button>
                      <button className="lv-btn lv-btn-glass lv-btn-sm" onClick={() => setPanel("release")}>Release ride</button>
                    </motion.div>
                  )}

                  {panel === "report" && (
                    <motion.div key="report" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                      <p className="lv-section-title" style={{ color: "#fb923c" }}>What's wrong?</p>
                      <div className="lv-chips">
                        {REPORT_REASONS.map((r) => (
                          <button key={r.id} type="button" className={`lv-chip ${reportReason === r.id ? "on" : ""}`} onClick={() => setReportReason(r.id)}>
                            {r.icon} {r.label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        className="lv-textarea"
                        style={{ marginTop: 10 }}
                        maxLength={300}
                        placeholder={reportReason === "other" ? "Describe the problem (required)" : "Add a note for the donor and other riders (optional)"}
                        value={reportMessage}
                        onChange={(e) => setReportMessage(e.target.value)}
                      />
                      <p className="lv-muted" style={{ margin: "8px 0 0", fontSize: 12 }}>
                        The donation will be cancelled. If this donor donates again, other riders will see your note.
                      </p>
                      <div className="lv-row" style={{ marginTop: 10 }}>
                        <button className="lv-btn lv-btn-glass" onClick={() => setPanel(null)}>Back</button>
                        <button
                          className="lv-btn lv-btn-warn"
                          disabled={!reportReason || (reportReason === "other" && !reportMessage.trim()) || busy === "report"}
                          onClick={reportProblem}
                        >
                          {busy === "report" ? "Reporting…" : "Report & cancel"}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {panel === "release" && (
                    <motion.div key="release" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                      <p className="lv-muted" style={{ marginTop: 0, fontSize: 12 }}>Can't make it? The pickup goes back to other riders.</p>
                      <textarea className="lv-textarea" maxLength={300} placeholder="Reason (optional)" value={releaseReason} onChange={(e) => setReleaseReason(e.target.value)} />
                      <div className="lv-row" style={{ marginTop: 10 }}>
                        <button className="lv-btn lv-btn-glass" onClick={() => setPanel(null)}>Keep ride</button>
                        <button className="lv-btn lv-btn-danger" disabled={busy === "release"} onClick={release}>
                          {busy === "release" ? "Releasing…" : "Release"}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            )}

            {status === "collected" && (
              <motion.section className="lv-glass lv-card" {...fade(4)}>
                {donorChoice ? (
                  <div className="lv-alert ok" style={{ marginBottom: 4 }}>
                    <span>💚</span>
                    <span>
                      The donor chose <b>{donorChoice.name}</b>
                      {donorChoice.address ? `, ${donorChoice.address}` : ""}. Please deliver it there.
                    </span>
                  </div>
                ) : (
                <>
                <div className="lv-row" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <p className="lv-section-title" style={{ margin: 0 }}>{dest ? "Change destination" : "Nearby destinations"}</p>
                  <button className="lv-btn lv-btn-glass lv-btn-sm" style={{ flex: "0 0 auto" }} onClick={loadPlaces}>↻</button>
                </div>
                {placesError && <div className="lv-alert warn" style={{ marginBottom: 10 }}>{placesError}</div>}
                {places === null && !placesError ? (
                  <div className="lv-skel" style={{ height: 160 }} />
                ) : places?.length === 0 ? (
                  <p className="lv-muted">No places found within 20 km. You can still mark the delivery once done.</p>
                ) : (
                  <div className="lv-places">
                    {places?.map((p) => {
                      const on = dest && Math.abs(dest.lat - p.lat) < 1e-6 && Math.abs(dest.lng - p.lon) < 1e-6;
                      return (
                        <button key={p.id} className={`lv-place ${on ? "on" : ""}`} disabled={busy.startsWith("dest")} onClick={() => chooseDestination(p)}>
                          <span style={{ fontSize: 20 }}>{PLACE_ICON[p.type] || "🏡"}</span>
                          <span style={{ minWidth: 0 }}>
                            <b>{p.name}</b>
                            <small>{p.address || p.type}</small>
                          </span>
                          <em>{busy === `dest:${p.id}` ? "…" : formatKm(p.distance)}</em>
                        </button>
                      );
                    })}
                  </div>
                )}
                </>
                )}

                <div className="lv-divider" />
                <button className="lv-btn lv-btn-primary lv-btn-block" disabled={!dest} onClick={() => setProofOpen(true)}>
                  📸 Mark as delivered
                </button>
                <p className="lv-muted" style={{ margin: "8px 0 0", fontSize: 12, textAlign: "center" }}>
                  {dest ? "Take a photo of the hand-over at the destination. GPS is checked automatically." : "Choose a destination above first."}
                </p>
              </motion.section>
            )}
          </div>
        </div>
      </div>

      <DeliveryProofSheet open={proofOpen} ride={ride} onClose={() => setProofOpen(false)} onDelivered={onDelivered} />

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
