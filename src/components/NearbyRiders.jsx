import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { MapPin, RefreshCw, ShieldCheck, Bike, HeartHandshake } from "lucide-react";
import { apiFetch } from "../api";

const LiveMap = lazy(() => import("./LiveMap"));

/*
 * Home page: "Riders active near you".
 * Shows donors that someone nearby is online to collect their donation, so
 * they don't worry it will sit uncollected. Riders are anonymous: only rounded
 * positions and distances come from the server.
 */

const REFRESH_MS = 60 * 1000;

function locate() {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 15000 }
    );
  });
}

export default function NearbyRiders() {
  const [state, setState] = useState("idle"); // idle | locating | ready | denied | error
  const [me, setMe] = useState(null);
  const [data, setData] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const timer = useRef(null);

  const fetchRiders = useCallback(async (point) => {
    try {
      const reply = await apiFetch(`/riders/nearby?lat=${point.lat}&lng=${point.lng}`);
      setData(reply);
      setUpdatedAt(new Date());
      setState("ready");
    } catch {
      setState((s) => (s === "ready" ? s : "error"));
    }
  }, []);

  const start = useCallback(async () => {
    setState("locating");
    try {
      const point = await locate();
      setMe(point);
      await fetchRiders(point);
    } catch (err) {
      setState(err?.code === 1 ? "denied" : "error");
    }
  }, [fetchRiders]);

  // Load straight away when location is already allowed; otherwise wait for a tap.
  useEffect(() => {
    let cancelled = false;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => !cancelled && p.state === "granted" && start())
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [start]);

  // Keep the count fresh while the page is open.
  useEffect(() => {
    if (!me) return undefined;
    timer.current = window.setInterval(() => {
      if (document.visibilityState === "visible") fetchRiders(me);
    }, REFRESH_MS);
    return () => window.clearInterval(timer.current);
  }, [me, fetchRiders]);

  const count = data?.count ?? 0;
  const radius = data?.radius_km ?? 10;
  const markers =
    me && data
      ? [
          { id: "me", kind: "me", lat: me.lat, lng: me.lng, label: "You" },
          ...data.riders.map((r, i) => ({
            id: `r${i}`,
            kind: "nearby",
            lat: r.lat,
            lng: r.lng,
            label: `Rider · ${r.distance_km} km away`,
          })),
        ]
      : [];

  return (
    <section className="nr-card" aria-label="Riders active near you">
      <style>{CSS}</style>

      <div className="nr-main">
        <div className="nr-head">
          <span className={`nr-live ${state === "ready" && count > 0 ? "on" : ""}`} aria-hidden />
          <span className="nr-eyebrow">Riders near you</span>
          {state === "ready" && (
            <button type="button" className="nr-refresh" onClick={() => me && fetchRiders(me)} aria-label="Refresh">
              <RefreshCw size={14} />
            </button>
          )}
        </div>

        {state === "ready" ? (
          count > 0 ? (
            <>
              <h3 className="nr-title">
                <span className="nr-count">{count}</span> {count === 1 ? "rider is" : "riders are"} active within {radius} km
              </h3>
              <p className="nr-text">
                The nearest rider is <b>{data.nearest_km} km</b> away. Riders see your donation the moment you post it, so it
                won&apos;t go to waste.
              </p>
            </>
          ) : (
            <>
              <h3 className="nr-title">No riders online within {radius} km right now</h3>
              <p className="nr-text">
                You can still donate. Your request stays open, and riders nearby see it as soon as they come online.
              </p>
            </>
          )
        ) : (
          <>
            <h3 className="nr-title">See who can pick up your donation</h3>
            <p className="nr-text">
              {state === "denied"
                ? "Location is blocked. Allow location access in your browser or app settings to see riders near you."
                : state === "error"
                  ? "Couldn't load riders right now. Please try again."
                  : `We'll show how many riders are online within ${radius} km of you, so you know someone will collect it.`}
            </p>
            <button type="button" className="nr-btn" onClick={start} disabled={state === "locating"}>
              {state === "locating" ? <span className="nr-spin" aria-hidden /> : <MapPin size={15} />}
              {state === "locating" ? "Finding riders…" : state === "error" ? "Try again" : "Show riders near me"}
            </button>
          </>
        )}

        <ol className="nr-steps">
          <li>
            <Bike size={15} /> A nearby rider accepts your donation
          </li>
          <li>
            <ShieldCheck size={15} /> Pickup is confirmed with your OTP
          </li>
          <li>
            <HeartHandshake size={15} /> Delivered to the orphanage or home you choose
          </li>
        </ol>

        {updatedAt && (
          <p className="nr-updated">
            Updated {updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · riders are shown anonymously
          </p>
        )}
      </div>

      {state === "ready" && me && (
        <div className="nr-map">
          <Suspense fallback={<div className="nr-map-ph" />}>
            <LiveMap markers={markers} fitKey={`${count}:${me.lat.toFixed(3)}`} height={260} />
          </Suspense>
        </div>
      )}
    </section>
  );
}

const CSS = `
.nr-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:22px;align-items:stretch;margin-top:34px;padding:24px;border-radius:26px;
  background:#141414;border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,.4);color:#f5f5f5}
.nr-card:not(:has(.nr-map)){grid-template-columns:1fr}
.nr-main{display:flex;flex-direction:column;min-width:0}
.nr-head{display:flex;align-items:center;gap:9px;margin-bottom:12px}
.nr-live{position:relative;width:9px;height:9px;border-radius:50%;background:#525252}
.nr-live.on{background:#22c55e}
.nr-live.on::after{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px solid #22c55e;animation:nrPulse 1.8s ease-out infinite}
.nr-eyebrow{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80}
.nr-refresh{margin-left:auto;display:grid;place-items:center;width:30px;height:30px;border-radius:10px;cursor:pointer;color:#a3a3a3;background:#1a1a1a;border:1px solid #262626}
.nr-refresh:hover{color:#4ade80}
.nr-title{margin:0 0 8px;font-size:clamp(19px,2.4vw,24px);font-weight:800;letter-spacing:-.02em;line-height:1.25}
.nr-count{color:#4ade80}
.nr-text{margin:0 0 16px;font-size:13.5px;line-height:1.65;color:#a3a3a3}
.nr-text b{color:#f5f5f5}
.nr-btn{align-self:flex-start;display:inline-flex;align-items:center;gap:8px;padding:11px 16px;border:0;border-radius:12px;cursor:pointer;
  font-family:inherit;font-size:13px;font-weight:800;color:#fff;background:#16a34a;box-shadow:0 12px 28px -10px rgba(34,197,94,.3);margin-bottom:16px}
.nr-btn:disabled{opacity:.7;cursor:wait}
.nr-spin{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:nrSpin .7s linear infinite}
.nr-steps{list-style:none;margin:auto 0 0;padding:14px 0 0;border-top:1px solid #1f1f1f;display:grid;gap:9px}
.nr-steps li{display:flex;align-items:center;gap:9px;font-size:12.5px;color:#d4d4d4}
.nr-steps svg{flex:0 0 auto;color:#4ade80}
.nr-updated{margin:12px 0 0;font-size:11px;color:#737373}
.nr-map{min-width:0;border-radius:18px;overflow:hidden;border:1px solid #262626}
.nr-map-ph{height:260px;background:#1a1a1a}
@keyframes nrPulse{from{transform:scale(.6);opacity:1}to{transform:scale(1.8);opacity:0}}
@keyframes nrSpin{to{transform:rotate(360deg)}}
@media (max-width:820px){.nr-card{grid-template-columns:1fr;padding:18px;gap:16px}}
`;
