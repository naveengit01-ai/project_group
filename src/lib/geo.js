import { useEffect, useRef, useState } from "react";

export function distanceKm(a, b) {
  if (!a || !b) return null;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatKm(km) {
  if (km == null || !Number.isFinite(km)) return "—";
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

export function formatMinutes(min) {
  if (min == null || !Number.isFinite(min)) return "—";
  if (min < 1) return "< 1 min";
  if (min < 60) return `${Math.round(min)} min`;
  return `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`;
}

export function timeAgo(date) {
  if (!date) return "";
  const s = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(date).toLocaleDateString();
}

export const isCoord = (c) =>
  c && Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng));

/** Google Maps turn-by-turn link (opens the native app on phones). */
export function navigationUrl(to, from) {
  const params = new URLSearchParams({ api: "1", destination: `${to.lat},${to.lng}`, travelmode: "driving" });
  if (from) params.set("origin", `${from.lat},${from.lng}`);
  return `https://www.google.com/maps/dir/?${params}`;
}

/**
 * Watches the device position while `enabled` is true.
 * Returns { position, error, supported }.
 */
export function useGeolocation(enabled = true) {
  const [position, setPosition] = useState(null);
  const [error, setError] = useState("");
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;
  const watchId = useRef(null);

  useEffect(() => {
    if (!enabled || !supported) return undefined;

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        setError("");
        setPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
          speed: Number.isFinite(pos.coords.speed) ? pos.coords.speed : null,
          at: pos.timestamp,
        });
      },
      (err) => {
        setError(
          err.code === 1
            ? "Location permission is blocked. Allow location access to share your live position."
            : "Waiting for a GPS signal…"
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );

    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, [enabled, supported]);

  return { position, error, supported };
}
