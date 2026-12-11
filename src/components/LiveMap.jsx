import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/*
 * LiveMap: a small Leaflet wrapper for live tracking.
 *
 * markers: [{ id, lat, lng, kind: "rider" | "pickup" | "destination" | "me" | "place", label, heading, onClick }]
 * route:   [[lat, lng], ...] polyline (optional)
 * fitKey:  change this value to re-fit the view to all markers
 *
 * Rider markers glide between GPS updates instead of jumping.
 */

const EMOJI = { rider: "🛵", nearby: "🛵", pickup: "📦", destination: "🏠", me: "📍", place: "🏡" };

// Stable per-marker delay so several bikes don't bob in sync.
function delayFor(id = "") {
  let h = 0;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return ((h % 10) / 10).toFixed(1);
}

function makeIcon(kind, heading, id) {
  const rotate = kind === "rider" && Number.isFinite(heading) ? `transform:rotate(${heading}deg)` : "";
  const extras =
    kind === "rider"
      ? '<i class="lm-pulse"></i>'
      : kind === "me"
        ? '<i class="lm-ripple"></i><i class="lm-ripple lm-ripple-2"></i>'
        : "";
  return L.divIcon({
    className: "",
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -20],
    html: `<div class="lm-anim lm-a-${kind}" style="--lm-d:-${delayFor(id)}s"><i class="lm-shadow"></i>${extras}<div class="lm-pin lm-${kind}"><span class="lm-dir" style="${rotate}"><b class="lm-ico">${
      EMOJI[kind] || "📍"
    }</b></span></div></div>`,
  });
}

// Turn the rider's arrow without rebuilding the icon (which would restart the animation).
function setHeading(layer, heading) {
  const dir = layer.getElement()?.querySelector(".lm-dir");
  if (dir && Number.isFinite(heading)) dir.style.transform = `rotate(${heading}deg)`;
}

function glide(marker, to, durationMs = 900) {
  const from = marker.getLatLng();
  if (from.distanceTo(to) < 0.5) return;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / durationMs);
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    marker.setLatLng([from.lat + (to.lat - from.lat) * e, from.lng + (to.lng - from.lng) * e]);
    if (t < 1) marker._lmFrame = requestAnimationFrame(step);
  };
  cancelAnimationFrame(marker._lmFrame);
  marker._lmFrame = requestAnimationFrame(step);
}

export default function LiveMap({ markers = [], route = null, fitKey, height = 360, className = "" }) {
  const el = useRef(null);
  const map = useRef(null);
  const layers = useRef(new Map());
  const routeLayer = useRef(null);

  useEffect(() => {
    if (!el.current || map.current) return undefined;
    map.current = L.map(el.current, { zoomControl: true, attributionControl: true }).setView([20.59, 78.96], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map.current);

    // Leaflet measures the container once; re-measure when it resizes (e.g. card animations).
    const ro = new ResizeObserver(() => map.current?.invalidateSize());
    ro.observe(el.current);

    const store = layers.current;
    return () => {
      ro.disconnect();
      store.forEach((m) => cancelAnimationFrame(m._lmFrame));
      store.clear();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Sync markers
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const seen = new Set();

    markers.forEach((mk) => {
      if (!Number.isFinite(Number(mk.lat)) || !Number.isFinite(Number(mk.lng))) return;
      const pos = L.latLng(Number(mk.lat), Number(mk.lng));
      seen.add(mk.id);
      let layer = layers.current.get(mk.id);
      if (!layer) {
        layer = L.marker(pos, { icon: makeIcon(mk.kind, mk.heading, mk.id), zIndexOffset: mk.kind === "rider" ? 1000 : 0 }).addTo(m);
        layers.current.set(mk.id, layer);
      } else {
        if (mk.kind === "rider") glide(layer, pos);
        else layer.setLatLng(pos);
        if (mk.kind === "rider") setHeading(layer, mk.heading);
      }
      if (mk.label) {
        // textContent, not HTML: labels include donor-written addresses and map data.
        const text = document.createElement("span");
        text.textContent = mk.label;
        layer.bindPopup(text);
      }
      layer.off("click");
      if (mk.onClick) layer.on("click", mk.onClick);
    });

    layers.current.forEach((layer, id) => {
      if (!seen.has(id)) {
        cancelAnimationFrame(layer._lmFrame);
        layer.remove();
        layers.current.delete(id);
      }
    });
  }, [markers]);

  // Sync route
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    routeLayer.current?.remove();
    routeLayer.current = null;
    if (Array.isArray(route) && route.length > 1) {
      routeLayer.current = L.layerGroup([
        L.polyline(route, { color: "#f5f5f5", weight: 9, opacity: 0.35 }),
        L.polyline(route, { color: "#4ade80", weight: 5, opacity: 0.95, dashArray: "1 10", lineCap: "round" }),
      ]).addTo(m);
    }
  }, [route]);

  // Fit to everything when asked
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const pts = markers
      .filter((mk) => Number.isFinite(Number(mk.lat)) && Number.isFinite(Number(mk.lng)))
      .map((mk) => [Number(mk.lat), Number(mk.lng)]);
    if (Array.isArray(route)) pts.push(...route);
    if (pts.length === 1) m.setView(pts[0], 15, { animate: true });
    else if (pts.length > 1) m.fitBounds(pts, { padding: [48, 48], maxZoom: 16, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  return (
    <div className={`lm-wrap ${className}`} style={{ height }}>
      <style>{CSS}</style>
      <div ref={el} className="lm-map" />
    </div>
  );
}

const CSS = `
.lm-wrap{position:relative;border-radius:22px;overflow:hidden;border:1px solid #262626;box-shadow:0 24px 60px -24px rgba(0,0,0,0.40);isolation:isolate}
.lm-map{position:absolute;inset:0;background:#141414}
.lm-anim{position:relative;width:44px;height:44px}
.lm-shadow{position:absolute;left:50%;bottom:-7px;width:26px;height:7px;margin-left:-13px;border-radius:50%;background:rgba(0,0,0,.28);filter:blur(1.5px);pointer-events:none}
.lm-a-nearby .lm-shadow{width:20px;margin-left:-10px;bottom:-4px}
.lm-a-place .lm-shadow{display:none}
.lm-ico{display:inline-block;font-weight:400}

/* Bikes: bob up and down over the road with a little tilt; the shadow shrinks as they lift */
.lm-a-rider .lm-pin,.lm-a-nearby .lm-pin{animation:lmBob .9s ease-in-out infinite;animation-delay:var(--lm-d,0s)}
.lm-a-rider .lm-ico,.lm-a-nearby .lm-ico{animation:lmTilt 1.8s ease-in-out infinite;animation-delay:var(--lm-d,0s)}
.lm-a-rider .lm-shadow,.lm-a-nearby .lm-shadow{animation:lmShadow .9s ease-in-out infinite;animation-delay:var(--lm-d,0s)}

/* You: a gentle hop with "searching" ripples */
.lm-a-me .lm-pin{animation:lmHop 2.4s cubic-bezier(.3,0,.3,1) infinite}
.lm-a-me .lm-shadow{animation:lmHopShadow 2.4s cubic-bezier(.3,0,.3,1) infinite}
.lm-ripple{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(236,72,153,.75);animation:lmRipple 2.4s ease-out infinite;pointer-events:none}
.lm-ripple-2{animation-delay:1.2s}

/* Pickup / destination: slow float */
.lm-a-pickup .lm-pin,.lm-a-destination .lm-pin{animation:lmFloat 2.6s ease-in-out infinite}
.lm-a-pickup .lm-shadow,.lm-a-destination .lm-shadow{animation:lmShadow 2.6s ease-in-out infinite}
.lm-a-place .lm-pin{transition:transform .2s}
.lm-a-place:hover .lm-pin{transform:scale(1.15)}

@keyframes lmBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes lmTilt{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes lmShadow{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.7);opacity:.55}}
@keyframes lmHop{0%,60%,100%{transform:translateY(0)}20%{transform:translateY(-10px)}35%{transform:translateY(0)}45%{transform:translateY(-3px)}}
@keyframes lmHopShadow{0%,60%,100%{transform:scale(1);opacity:1}20%{transform:scale(.6);opacity:.45}35%{transform:scale(1)}45%{transform:scale(.9)}}
@keyframes lmRipple{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.6);opacity:0}}
@keyframes lmFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}

.lm-pin{position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-size:22px;
  background:#141414;border:3px solid #3a3a3a;box-shadow:0 8px 22px -6px rgba(0,0,0,0.40)}
.lm-pin span{display:inline-block;transition:transform .6s ease;line-height:1}
.lm-rider{background:#16a34a;border-color:#262626}
.lm-pickup{background:rgba(245,158,11,.12)}
.lm-destination{background:rgba(14,165,233,.12)}
.lm-me{background:rgba(236,72,153,.12)}
.lm-nearby{width:34px;height:34px;font-size:16px;background:#141414;opacity:.85;border-width:2px}
.lm-place{background:rgba(34,197,94,.10);width:36px;height:36px;font-size:17px}
.lm-pulse{position:absolute;inset:-3px;border-radius:50%;border:3px solid #16a34a;animation:lmPulse 1.8s ease-out infinite;pointer-events:none}
@keyframes lmPulse{0%{transform:scale(1);opacity:.9}100%{transform:scale(2.1);opacity:0}}
@media (prefers-reduced-motion:reduce){.lm-pulse,.lm-ripple{animation:none;opacity:0}.lm-anim *{animation:none!important}}
.lm-wrap .leaflet-control-attribution{font-size:9px}
`;
