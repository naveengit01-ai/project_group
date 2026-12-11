import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BASE_URL, apiFetch } from "../../../api";
import { getSocket, emitWithAck } from "../../../lib/realtime";
import { distanceKm, formatKm, formatMinutes, isCoord, timeAgo } from "../../../lib/geo";
import LiveMap from "../../../components/LiveMap";
import { fetchRoadRoute } from "../../../lib/osm";
import DeliveryProofCard from "../../../components/DeliveryProofCard";
import "../../../styles/live.css";

import { Bike, CircleCheck, CircleX, Package, Search, TriangleAlert } from "lucide-react";
import CatIcon from "../../../components/CatIcon";
/*
 * Donor live tracking: status stepper, live rider position (Socket.IO with a
 * polling fallback), road ETA, rider contact, pickup code and cancel.
 */

const STEPS = [
  { key: "not_picked", label: "Requested" },
  { key: "picked", label: "Rider on the way" },
  { key: "collected", label: "Picked up" },
  { key: "delivered", label: "Delivered" },
];

const HERO = {
  not_picked: { icon: <Search size={24} />, title: "Finding a rider near you", text: "Riders nearby can see your request. Hang tight." },
  picked: { icon: <Bike size={24} />, title: "Rider is on the way", text: "Share the pickup code only when the rider arrives." },
  collected: { icon: <Package size={24} />, title: "Picked up, heading to the destination", text: "Your donation is on its way to people who need it." },
  delivered: { icon: <CircleCheck size={24} />, title: "Delivered. Thank you!", text: "Your kindness reached its destination." },
  cancelled: { icon: <CircleX size={24} />, title: "Donation cancelled", text: "This request is closed." },
};

const ACTIVE = ["not_picked", "picked", "collected"];
const AVG_CITY_KMH = 22;

export default function TrackDonation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  const [donation, setDonation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [route, setRoute] = useState(null);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [, setTick] = useState(0);
  const [nearby, setNearby] = useState(null);
  const routeKey = useRef("");
  const lastStatus = useRef(null);
  const toastTimer = useRef(null);

  const flash = useCallback((msg) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch(`/donations/${id}`);
      setDonation(data.donation);
      setError("");
    } catch (err) {
      setError(err.httpStatus === 404 ? "We couldn't find this donation." : err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (location.state?.blocked) flash("You already have a donation in progress. Track it here.");
    else if (location.state?.justCreated) flash("Request created! Riders nearby can see it now 🌱");
  }, [location.state, flash]);

  // Status change notifications
  useEffect(() => {
    const s = donation?.donation_status;
    if (!s) return;
    if (lastStatus.current && lastStatus.current !== s) {
      const msg = {
        picked: "A rider accepted your donation 🛵",
        collected: "Your donation was picked up 📦",
        delivered: "Delivered! Thank you 🎉",
        cancelled: "This donation was cancelled.",
        not_picked: "The rider released this pickup. Finding another rider…",
      }[s];
      if (msg) flash(msg);
      if (navigator.vibrate) navigator.vibrate(120);
    }
    lastStatus.current = s;
  }, [donation?.donation_status, flash]);

  const isActive = donation && ACTIVE.includes(donation.donation_status);

  // Realtime
  useEffect(() => {
    if (!isActive) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;

    const watch = async () => {
      const reply = await emitWithAck("donation:watch", id);
      setLive(Boolean(reply?.ok));
    };
    const onUpdate = ({ donation: next }) => {
      if (String(next?._id) !== String(id)) return;
      // The shared view has no pickup code; refetch our own copy.
      setDonation((cur) => ({ ...cur, ...next, pickup_otp: cur?.pickup_otp }));
      load();
    };
    const onLocation = (msg) => {
      if (String(msg?.donationId) !== String(id)) return;
      setDonation((cur) => (cur ? { ...cur, rider_location: msg.location } : cur));
    };
    const onDisconnect = () => setLive(false);

    if (socket.connected) watch();
    socket.on("connect", watch);
    socket.on("disconnect", onDisconnect);
    socket.on("donation:update", onUpdate);
    socket.on("rider:location", onLocation);

    return () => {
      socket.emit("donation:unwatch", id);
      socket.off("connect", watch);
      socket.off("disconnect", onDisconnect);
      socket.off("donation:update", onUpdate);
      socket.off("rider:location", onLocation);
    };
  }, [id, isActive, load]);

  // Polling fallback (fast when realtime is down, slow safety net otherwise)
  useEffect(() => {
    if (!isActive) return undefined;
    const t = window.setInterval(load, live ? 30000 : 8000);
    return () => window.clearInterval(t);
  }, [isActive, live, load]);

  // Re-render "updated Xs ago"
  useEffect(() => {
    const t = window.setInterval(() => setTick((n) => n + 1), 5000);
    return () => window.clearInterval(t);
  }, []);

  const status = donation?.donation_status;
  const rider = isCoord(donation?.rider_location) ? donation.rider_location : null;
  const pickup = isCoord(donation?.pickup_coords) ? donation.pickup_coords : null;
  const dest = isCoord(donation?.delivery_destination) ? donation.delivery_destination : null;
  const target = status === "picked" ? pickup : status === "collected" ? dest : null;

  // Road route + ETA, refreshed when the rider moves ~150 m
  useEffect(() => {
    if (!rider || !target) {
      setRoute(null);
      return;
    }
    const key = `${status}:${rider.lat.toFixed(3)},${rider.lng.toFixed(3)}:${target.lat},${target.lng}`;
    if (key === routeKey.current) return;
    routeKey.current = key;
    fetchRoadRoute(BASE_URL, rider, target).then((r) => r && setRoute(r));
  }, [rider, target, status]);

  // While waiting for a rider: anonymous positions of online riders nearby
  const waiting = status === "not_picked";
  useEffect(() => {
    if (!waiting) {
      setNearby(null);
      return undefined;
    }
    let alive = true;
    const poll = () =>
      apiFetch(`/donations/${id}/nearby-riders`)
        .then((data) => alive && setNearby(data))
        .catch(() => {});
    poll();
    const t = window.setInterval(poll, 20000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [waiting, id]);

  const straightKm = rider && target ? distanceKm(rider, target) : null;
  const etaMin = route?.min ?? (straightKm != null ? (straightKm * 1.3 * 60) / AVG_CITY_KMH : null);
  const remainingKm = route?.km ?? (straightKm != null ? straightKm * 1.3 : null);

  const markers = useMemo(() => {
    const list = [];
    if (pickup && status !== "collected" && status !== "delivered")
      list.push({ id: "pickup", kind: "pickup", ...pickup, label: "Your pickup point" });
    if (dest) list.push({ id: "dest", kind: "destination", lat: dest.lat, lng: dest.lng, label: dest.name });
    if (rider && ["picked", "collected"].includes(status))
      list.push({ id: "rider", kind: "rider", lat: rider.lat, lng: rider.lng, heading: rider.heading, label: donation?.rider?.name || "Rider" });
    if (status === "not_picked")
      (nearby?.riders || []).forEach((r, i) =>
        list.push({ id: `nearby-${i}`, kind: "nearby", lat: r.lat, lng: r.lng, label: `Rider about ${formatKm(r.distance_km)} away` })
      );
    return list;
  }, [pickup, dest, rider, status, donation?.rider?.name, nearby]);

  const fitKey = `${status}:${markers.filter((m) => m.kind !== "nearby").map((m) => m.id).join(",")}:${nearby?.count ?? 0}:${route ? 1 : 0}`;

  // One-line live summary shown on top of the map
  const mapStrip = (() => {
    if (status === "picked" || status === "collected") {
      if (!rider) return { live: false, text: `${donation?.rider?.name || "Your rider"} accepted. Waiting for their GPS…` };
      const where = status === "picked" ? "from you" : "from the destination";
      return {
        live: true,
        text: `🛵 ${donation?.rider?.name || "Rider"} is ${formatKm(remainingKm)} ${where}${etaMin != null ? ` · arriving in ${formatMinutes(etaMin)}` : ""}`,
        sub: `Updated ${timeAgo(rider.updated_at)}${route ? " · following the road route" : ""}`,
      };
    }
    if (status === "not_picked") {
      if (!nearby) return { live: false, text: "Looking for riders near you…" };
      if (!nearby.count) return { live: false, text: "No riders online nearby right now. We'll alert riders as they come online." };
      return {
        live: true,
        text: `🛵 ${nearby.count} rider${nearby.count > 1 ? "s" : ""} nearby · nearest ${formatKm(nearby.nearest_km)} away`,
        sub: "A rider will appear here live as soon as one accepts.",
      };
    }
    return null;
  })();

  const resendCode = async () => {
    setBusy("otp");
    try {
      const data = await apiFetch("/resend-donation-otp", { method: "POST", body: { donation_id: id } });
      setDonation((cur) => ({ ...cur, pickup_otp: data.pickup_otp || cur.pickup_otp }));
      flash("New pickup code generated ✉️");
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy("");
    }
  };

  const cancel = async () => {
    setBusy("cancel");
    try {
      const data = await apiFetch(`/donations/${id}/cancel`, { method: "POST", body: { reason: cancelReason } });
      setDonation((cur) => ({ ...cur, ...data.donation }));
      setConfirmCancel(false);
    } catch (err) {
      flash(err.message);
    } finally {
      setBusy("");
    }
  };

  const fade = (i = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: i * 0.06 },
  });

  if (loading) {
    return (
      <div className="lv-root">
        <div className="lv-wrap lv-stack">
          <div className="lv-skel" style={{ height: 90 }} />
          <div className="lv-grid">
            <div className="lv-skel" style={{ height: 380 }} />
            <div className="lv-skel" style={{ height: 380 }} />
          </div>
        </div>
      </div>
    );
  }

  if (error || !donation) {
    return (
      <div className="lv-root">
        <div className="lv-wrap">
          <div className="lv-glass lv-card lv-empty">
            <div className="e">🧭</div>
            <h3>{error || "Donation not found"}</h3>
            <p className="lv-muted">It may have been removed, or it belongs to another account.</p>
            <div className="lv-row" style={{ maxWidth: 420, margin: "18px auto 0" }}>
              <button className="lv-btn lv-btn-glass" onClick={() => navigate("/afterlogin/donate/request")}>My donations</button>
              <button className="lv-btn lv-btn-primary" onClick={() => navigate("/afterlogin/donate")}>Donate</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const hero =
    status === "cancelled" && donation.cancelled_by === "rider"
      ? { icon: <TriangleAlert size={24} />, title: "The rider couldn't accept these items", text: donation.cancel_reason }
      : HERO[status] || HERO.not_picked;
  const stepIndex = STEPS.findIndex((s) => s.key === status);
  const done = status === "delivered" || status === "cancelled";
  const otpDigits = String(donation.pickup_otp || "").split("");

  return (
    <div className="lv-root">
      <div className="lv-wrap">
        <motion.div className="lv-top" {...fade(0)}>
          <div>
            <p className="lv-eyebrow">Live tracking</p>
            <h1 className="lv-title">
              <span className="lv-title-icon"><CatIcon kind={donation.item_type} size={20} /></span> <span>{donation.item_name}</span>
            </h1>
            <p className="lv-sub">
              {donation.quantity} item(s) · requested {timeAgo(donation.createdAt)}
            </p>
          </div>
          <div className="lv-row" style={{ alignItems: "center" }}>
            {isActive && <span className={`lv-pill ${live ? "live" : "warn"}`}>{live ? "LIVE" : "Reconnecting…"}</span>}
            <button className="lv-btn lv-btn-glass lv-btn-sm" onClick={() => navigate("/afterlogin/donate/request")}>
              ← My donations
            </button>
          </div>
        </motion.div>

        <motion.section className="lv-glass lv-card" style={{ marginBottom: 18 }} {...fade(1)}>
          <div className="lv-hero">
            <motion.div
              className="lv-hero-icon"
              key={status}
              initial={reduceMotion ? false : { scale: 0.6, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 16 }}
            >
              {hero.icon}
            </motion.div>
            <div>
              <h2>{hero.title}</h2>
              <p>{status === "cancelled" && donation.cancel_reason ? donation.cancel_reason : hero.text}</p>
            </div>
            {target && etaMin != null && (
              <div className="lv-eta">
                <b>{formatMinutes(etaMin)}</b>
                <small>{status === "picked" ? "to pickup" : "to destination"} · {formatKm(remainingKm)}</small>
              </div>
            )}
          </div>

          {status !== "cancelled" && (
            <ol className="lv-steps">
              {STEPS.map((s, i) => (
                <li key={s.key} className={`lv-step ${i <= stepIndex ? "done" : ""} ${i === stepIndex && !done ? "now" : ""}`}>
                  <div className="lv-dot">{i < stepIndex || status === "delivered" ? "✓" : i + 1}</div>
                  <span>{s.label}</span>
                </li>
              ))}
            </ol>
          )}
        </motion.section>

        <div className="lv-grid">
          <motion.div {...fade(2)}>
            {markers.length ? (
              <div style={{ position: "relative" }}>
                <LiveMap markers={markers} route={route?.latlngs} fitKey={fitKey} height={440} />
                {mapStrip && (
                  <motion.div
                    key={mapStrip.text}
                    className="lv-map-strip"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <span className={`lv-pill ${mapStrip.live ? "live" : "warn"}`}>{mapStrip.live ? "LIVE" : "WAITING"}</span>
                    <span style={{ minWidth: 0 }}>
                      <b>{mapStrip.text}</b>
                      {mapStrip.sub && <small>{mapStrip.sub}</small>}
                    </span>
                  </motion.div>
                )}
              </div>
            ) : (
              <div className="lv-glass lv-card lv-empty" style={{ minHeight: 300 }}>
                <div className="e">🗺️</div>
                <h3>Map appears once the rider starts moving</h3>
                <p className="lv-muted">
                  Tip: use "Use my location" when you donate so riders can navigate straight to you.
                </p>
              </div>
            )}
            {!pickup && isActive && (
              <p className="lv-muted" style={{ marginTop: 8 }}>
                Your donation has no GPS pin, so distances to you can't be shown. Use "Use my location" next time you donate.
              </p>
            )}
          </motion.div>

          <div className="lv-stack">
            {otpDigits.length === 6 && ["not_picked", "picked"].includes(status) && (
              <motion.section className="lv-glass lv-card" {...fade(3)}>
                <p className="lv-section-title">Pickup code</p>
                <div className="lv-otp" aria-label={`Pickup code ${donation.pickup_otp}`}>
                  {otpDigits.map((d, i) => (
                    <motion.b
                      key={`${d}-${i}`}
                      initial={reduceMotion ? false : { y: -10, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: i * 0.05 }}
                    >
                      {d}
                    </motion.b>
                  ))}
                </div>
                <p className="lv-muted" style={{ textAlign: "center" }}>
                  Give this code to the rider only when they collect your items.
                </p>
                <button className="lv-btn lv-btn-glass lv-btn-sm lv-btn-block" style={{ marginTop: 10 }} disabled={busy === "otp"} onClick={resendCode}>
                  {busy === "otp" ? "Generating…" : "Get a new code"}
                </button>
              </motion.section>
            )}

            {donation.delivery_proof && (
              <motion.section className="lv-glass lv-card" {...fade(3)}>
                <DeliveryProofCard proof={donation.delivery_proof} />
              </motion.section>
            )}

            {donation.rider && (
              <motion.section className="lv-glass lv-card" {...fade(4)}>
                <p className="lv-section-title">Your rider</p>
                <div className="lv-person">
                  <div className="lv-avatar">{(donation.rider.name || "R").charAt(0).toUpperCase()}</div>
                  <div>
                    <h3>{donation.rider.name}</h3>
                    <p>DWJD verified rider</p>
                  </div>
                  {donation.rider.phone && isActive && (
                    <a className="lv-btn lv-btn-primary lv-btn-sm" href={`tel:${donation.rider.phone}`}>📞 Call</a>
                  )}
                </div>
              </motion.section>
            )}

            <motion.section className="lv-glass lv-card" {...fade(5)}>
              <p className="lv-section-title">Details</p>
              <dl className="lv-kv">
                <dt>Pickup</dt>
                <dd>{donation.pickup_location}</dd>
                {(dest || donation.preferred_destination?.name) && (
                  <>
                    <dt>Going to</dt>
                    <dd>
                      {(dest || donation.preferred_destination).name}
                      {(dest || donation.preferred_destination).address ? `, ${(dest || donation.preferred_destination).address}` : ""}
                      {donation.preferred_destination?.name && <span className="lv-muted"> · your choice</span>}
                    </dd>
                  </>
                )}
                <dt>Type</dt>
                <dd style={{ textTransform: "capitalize" }}>{donation.item_type}</dd>
                {donation.price_type === "paid" && (
                  <>
                    <dt>Price</dt>
                    <dd>₹{donation.price_amount}</dd>
                  </>
                )}
                {donation.remarks && (
                  <>
                    <dt>Notes</dt>
                    <dd>{donation.remarks}</dd>
                  </>
                )}
                {donation.delivered_at && (
                  <>
                    <dt>Delivered</dt>
                    <dd>{new Date(donation.delivered_at).toLocaleString()}</dd>
                  </>
                )}
              </dl>

              {["not_picked", "picked"].includes(status) && (
                <>
                  <div className="lv-divider" />
                  <AnimatePresence mode="wait">
                    {!confirmCancel ? (
                      <motion.button
                        key="ask"
                        className="lv-btn lv-btn-danger lv-btn-block"
                        onClick={() => setConfirmCancel(true)}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        Cancel donation
                      </motion.button>
                    ) : (
                      <motion.div key="confirm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                        <textarea
                          className="lv-textarea"
                          placeholder="Reason (optional)"
                          maxLength={300}
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                        />
                        <div className="lv-row" style={{ marginTop: 10 }}>
                          <button className="lv-btn lv-btn-glass" onClick={() => setConfirmCancel(false)}>Keep it</button>
                          <button className="lv-btn lv-btn-danger" disabled={busy === "cancel"} onClick={cancel}>
                            {busy === "cancel" ? "Cancelling…" : "Yes, cancel"}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {done && (
                <>
                  <div className="lv-divider" />
                  <button className="lv-btn lv-btn-primary lv-btn-block" onClick={() => navigate("/afterlogin/donate")}>
                    {status === "delivered" ? "Donate again 💚" : "Start a new donation"}
                  </button>
                </>
              )}
            </motion.section>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="lv-toast"
            role="status"
            initial={{ opacity: 0, y: 20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 20, x: "-50%" }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
