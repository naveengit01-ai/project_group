import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CONTACT } from "../lib/contact";

/*
 * OfficeMap: a dark Leaflet map with one DWJD pin.
 * Scroll-zoom stays off until the map is clicked (desktop), and one-finger
 * dragging is off on phones, so the page always scrolls past the map.
 */
const pin = L.divIcon({
  className: "",
  iconSize: [40, 52],
  iconAnchor: [20, 50],
  popupAnchor: [0, -46],
  html: `<div class="om-pin"><svg viewBox="0 0 24 32" width="40" height="52" aria-hidden="true">
    <path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 32 12 32s12-11.2 12-20.1C24 5.3 18.6 0 12 0z" fill="#16a34a"/>
    <circle cx="12" cy="12" r="4.6" fill="#fff"/></svg><i class="om-pulse"></i></div>`,
});

export default function OfficeMap({ height = 360, label = "DWJD", className = "" }) {
  const el = useRef(null);

  useEffect(() => {
    if (!el.current) return undefined;
    const map = L.map(el.current, {
      center: [CONTACT.lat, CONTACT.lng],
      zoom: 15,
      scrollWheelZoom: false,
      // On touch screens a one-finger swipe should scroll the page, not pan
      // the map; pinch-zoom and the +/- buttons still work.
      dragging: !L.Browser.mobile,
      attributionControl: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);

    L.marker([CONTACT.lat, CONTACT.lng], { icon: pin, title: label })
      .addTo(map)
      .bindPopup(`<strong>${label}</strong><br/>${CONTACT.city}, ${CONTACT.country}`)
      .openPopup();

    map.on("click", () => map.scrollWheelZoom.enable());
    map.on("mouseout", () => map.scrollWheelZoom.disable());

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      map.remove();
    };
  }, [label]);

  return (
    <div className={`om-wrap ${className}`} style={{ height }}>
      <style>{CSS}</style>
      <div ref={el} className="om-map" role="region" aria-label={`Map showing ${label} in ${CONTACT.city}`} />
      <a className="om-directions" href={CONTACT.directionsHref} target="_blank" rel="noreferrer">
        Get directions ↗
      </a>
    </div>
  );
}

const CSS = `
.om-wrap{position:relative;width:100%;border-radius:20px;overflow:hidden;border:1px solid #262626;background:#111;isolation:isolate}
.om-map{position:absolute;inset:0}
.om-map .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) saturate(.55) brightness(.85) contrast(.9)}
.om-map .leaflet-control-zoom{border:1px solid #262626!important;border-radius:12px!important;overflow:hidden}
.om-map .leaflet-control-zoom a{background:#141414;color:#f5f5f5;border-bottom-color:#262626}
.om-map .leaflet-control-zoom a:hover{background:#1f2a22}
.om-map .leaflet-control-attribution{font-size:9px;background:rgba(10,10,10,.7);color:#a3a3a3}
.om-map .leaflet-control-attribution a{color:#a3a3a3}
.om-map .leaflet-popup-content-wrapper,.om-map .leaflet-popup-tip{background:#141414;color:#f5f5f5;border:1px solid #262626}
.om-map .leaflet-popup-content{margin:10px 14px;font:500 13px/1.45 'DM Sans',system-ui,sans-serif}
.om-map .leaflet-popup-content strong{color:#4ade80}
.om-map .leaflet-container a.leaflet-popup-close-button{color:#a3a3a3}
.om-pin{position:relative;width:40px;height:52px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))}
.om-pin svg{position:relative;z-index:1}
.om-pulse{position:absolute;left:50%;bottom:-2px;width:18px;height:8px;margin-left:-9px;border-radius:50%;background:rgba(34,197,94,.55);animation:omPulse 2s ease-out infinite}
@keyframes omPulse{0%{transform:scale(.6);opacity:1}100%{transform:scale(3);opacity:0}}
.om-directions{position:absolute;z-index:500;right:12px;bottom:22px;padding:9px 14px;border-radius:12px;font:700 13px/1 'DM Sans',system-ui,sans-serif;
  color:#fff;background:#16a34a;text-decoration:none;box-shadow:0 10px 24px -8px rgba(0,0,0,.6)}
.om-directions:hover{background:#15803d}
@media (prefers-reduced-motion:reduce){.om-pulse{animation:none}}
`;
