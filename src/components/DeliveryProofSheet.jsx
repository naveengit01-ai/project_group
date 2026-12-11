import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { apiFetch } from "../api";
import { distanceKm, formatKm } from "../lib/geo";

/*
 * Proof of delivery:
 *   1. "Reached the destination?" - live GPS shows how far the rider is.
 *   2. Camera -> photo stamped with time + GPS.
 *   3. Submit -> a fresh GPS fix of the rider is sent with the photo.
 * The server checks both locations against the destination, and Groq AI checks
 * the photo and reads the GPS printed on it.
 */

const MAX_SIDE = 1600;
const ALLOWED_M = 500; // matches the server's base radius (plus GPS accuracy)

function getFix() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Location is not available on this device."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(new Error(e.code === 1 ? "Allow location access to confirm the delivery." : "Couldn't get your GPS position. Move to an open area and retry.")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
    );
  });
}

/** Draws the source onto a canvas (max 1600px) with a time + GPS stamp, returns a JPEG blob. */
function renderPhoto(source, width, height, fix, destinationName) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, w, h);

  const bar = Math.max(48, Math.round(h * 0.085));
  ctx.fillStyle = "rgba(5,46,43,.78)";
  ctx.fillRect(0, h - bar, w, bar);
  ctx.fillStyle = "#ecfccb";
  ctx.font = `700 ${Math.round(bar * 0.3)}px system-ui, sans-serif`;
  ctx.fillText(`DWJD delivery · ${destinationName || ""}`.slice(0, 60), Math.round(bar * 0.3), h - bar * 0.56);
  ctx.font = `500 ${Math.round(bar * 0.24)}px system-ui, sans-serif`;
  ctx.fillText(
    `${new Date().toLocaleString()} · ${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)} (±${Math.round(fix.accuracy)} m)`,
    Math.round(bar * 0.3),
    h - bar * 0.2
  );

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82));
}

const STEPS = [
  "Uploading photo",
  "Checking photo location",
  "Checking your live location",
  "AI reading the photo & its location",
  "Completing delivery",
];
const REJECTIONS = ["photo_rejected", "too_far", "photo_stale", "rider_too_far"];
const REJECTION_TITLE = {
  too_far: "Photo not taken at the destination",
  rider_too_far: "You're not at the destination",
  photo_stale: "Photo too old",
  photo_rejected: "Photo not accepted",
};

export default function DeliveryProofSheet({ open, ride, onClose, onDelivered }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);

  const [stage, setStage] = useState("arrive"); // arrive | camera | preview | sending | rejected
  const [arrival, setArrival] = useState({ loading: false, fix: null, error: "" });
  const [cameraError, setCameraError] = useState("");
  const [photo, setPhoto] = useState(null); // { blob, url, fix, capturedAt }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rejection, setRejection] = useState(null);
  const [step, setStep] = useState(0);

  const dest = ride?.delivery_destination;

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera isn't available here. Use the button below to take a photo.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError("Camera permission was blocked. Allow camera access, or use the button below.");
    }
  }, []);

  useEffect(() => {
    if (open && stage === "camera") startCamera();
    return stopCamera;
  }, [open, stage, startCamera, stopCamera]);

  const checkArrival = useCallback(async () => {
    setArrival((a) => ({ ...a, loading: true, error: "" }));
    try {
      const fix = await getFix();
      setArrival({ loading: false, fix, error: "" });
    } catch (err) {
      setArrival({ loading: false, fix: null, error: err.message });
    }
  }, []);

  useEffect(() => {
    if (open && stage === "arrive") checkArrival();
  }, [open, stage, checkArrival]);

  useEffect(() => {
    if (!open) {
      setStage("arrive");
      setArrival({ loading: false, fix: null, error: "" });
      setPhoto((p) => {
        if (p?.url) URL.revokeObjectURL(p.url);
        return null;
      });
      setError("");
      setRejection(null);
    }
  }, [open]);

  const finishCapture = async (drawSource, width, height) => {
    setBusy(true);
    setError("");
    try {
      const fix = await getFix();
      const blob = await renderPhoto(drawSource, width, height, fix, dest?.name);
      if (!blob) throw new Error("Couldn't process the photo. Try again.");
      stopCamera();
      setPhoto({ blob, url: URL.createObjectURL(blob), fix, capturedAt: new Date().toISOString() });
      setStage("preview");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const captureFromVideo = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return setError("Camera is still starting. Try again in a second.");
    finishCapture(v, v.videoWidth, v.videoHeight);
  };

  const captureFromFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      finishCapture(img, img.naturalWidth, img.naturalHeight);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setError("That file isn't a readable photo.");
    img.src = URL.createObjectURL(file);
  };

  const retake = () => {
    if (photo?.url) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setRejection(null);
    setError("");
    setStage("camera");
  };

  const submit = async ({ requestReview = false } = {}) => {
    if (!photo) return;
    setStage("sending");
    setStep(0);
    setError("");

    // The rider's position right now (separate from where the photo was taken).
    let riderFix = null;
    try {
      riderFix = await getFix();
    } catch {
      // The server still checks the photo's GPS; it only skips the live-location check.
    }

    const timers = [600, 1300, 2100, 3000].map((ms, i) => setTimeout(() => setStep(i + 1), ms));

    const form = new FormData();
    form.append("donation_id", ride._id);
    form.append("lat", String(photo.fix.lat));
    form.append("lng", String(photo.fix.lng));
    form.append("accuracy", String(photo.fix.accuracy));
    form.append("captured_at", photo.capturedAt);
    if (riderFix) {
      form.append("rider_lat", String(riderFix.lat));
      form.append("rider_lng", String(riderFix.lng));
      form.append("rider_accuracy", String(riderFix.accuracy));
    }
    if (requestReview) form.append("request_review", "true");
    form.append("photo", photo.blob, "delivery.jpg");

    try {
      const data = await apiFetch("/rider/mark-delivered", { method: "POST", body: form });
      timers.forEach(clearTimeout);
      setStep(STEPS.length);
      setTimeout(() => onDelivered(data.donation, data.verification), 450);
    } catch (err) {
      timers.forEach(clearTimeout);
      if (REJECTIONS.includes(err.status)) {
        setRejection({ status: err.status, message: err.message, summary: err.data?.ai_summary });
        setStage("rejected");
      } else {
        setError(err.message);
        setStage("preview");
      }
    }
  };

  const away = photo && dest ? distanceKm(photo.fix, dest) * 1000 : null;
  const tooFar = away != null && away > ALLOWED_M + Math.min(photo.fix.accuracy || 0, 300);
  const arriveAway = arrival.fix && dest ? distanceKm(arrival.fix, dest) * 1000 : null;
  const arrived = arriveAway != null && arriveAway <= ALLOWED_M + Math.min(arrival.fix.accuracy || 0, 300);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="dp-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="dp-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Proof of delivery"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <header className="dp-head">
              <div>
                <b>Proof of delivery</b>
                <small>{dest ? `at ${dest.name}` : "Choose a destination first"}</small>
              </div>
              <button className="dp-x" onClick={onClose} disabled={stage === "sending"} aria-label="Close">✕</button>
            </header>

            {stage === "arrive" && (
              <div className="dp-body">
                <div className="dp-arrive">
                  <span className="dp-arrive-icon">{arrived ? "🏁" : "📍"}</span>
                  <b>Have you reached {dest?.name || "the destination"}?</b>
                  {dest?.address && <small>{dest.address}</small>}
                  <div className={`lv-alert ${arrival.error ? "err" : arrived ? "ok" : arriveAway != null ? "warn" : "info"}`}>
                    {arrival.loading
                      ? "Getting your live location…"
                      : arrival.error
                        ? arrival.error
                        : arriveAway == null
                          ? "📍 Checking your location…"
                          : arrived
                            ? `✅ You're at the destination · ${formatKm(arriveAway / 1000)} away (±${Math.round(arrival.fix.accuracy)} m)`
                            : `⚠️ You're ${formatKm(arriveAway / 1000)} away. Go to ${dest.name} to complete the delivery.`}
                  </div>
                </div>
                <div className="lv-row">
                  <button className="lv-btn lv-btn-glass" onClick={checkArrival} disabled={arrival.loading}>
                    ↻ Refresh location
                  </button>
                  <button className="lv-btn lv-btn-primary" onClick={() => setStage("camera")} disabled={arrival.loading || !arrived}>
                    Yes, I've reached · Take photo
                  </button>
                </div>
                <button className="lv-btn lv-btn-ghost" onClick={onClose}>Not yet</button>
              </div>
            )}

            {stage === "camera" && (
              <div className="dp-body">
                <div className="dp-frame">
                  {!cameraError ? (
                    <video ref={videoRef} playsInline muted autoPlay className="dp-video" />
                  ) : (
                    <div className="dp-noncam">📷<span>{cameraError}</span></div>
                  )}
                  <span className="dp-hint">Show the items being handed over at the entrance</span>
                </div>
                {error && <div className="lv-alert err">{error}</div>}
                <div className="dp-actions">
                  <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={captureFromFile} />
                  <button className="lv-btn lv-btn-glass" onClick={() => fileRef.current?.click()} disabled={busy}>
                    Use phone camera app
                  </button>
                  {!cameraError && (
                    <button className="dp-shutter" onClick={captureFromVideo} disabled={busy} aria-label="Take photo">
                      {busy ? "…" : ""}
                    </button>
                  )}
                </div>
                <p className="dp-note">📍 Your GPS position is attached when you take the photo.</p>
              </div>
            )}

            {stage === "preview" && photo && (
              <div className="dp-body">
                <img src={photo.url} alt="Delivery photo preview" className="dp-preview" />
                <div className={`lv-alert ${tooFar ? "warn" : "info"}`}>
                  {away == null
                    ? "📍 GPS attached."
                    : tooFar
                      ? `⚠️ You're ${formatKm(away / 1000)} from ${dest.name}. Move closer, or the delivery will be refused.`
                      : `✅ ${formatKm(away / 1000)} from ${dest.name} · GPS ±${Math.round(photo.fix.accuracy)} m`}
                </div>
                {error && <div className="lv-alert err">{error}</div>}
                <div className="lv-row">
                  <button className="lv-btn lv-btn-glass" onClick={retake}>Retake</button>
                  <button className="lv-btn lv-btn-primary" onClick={() => submit()}>Confirm delivery</button>
                </div>
              </div>
            )}

            {stage === "sending" && (
              <div className="dp-body">
                {photo && <img src={photo.url} alt="" className="dp-preview dim" />}
                <ol className="dp-steps">
                  {STEPS.map((label, i) => (
                    <li key={label} className={i < step ? "done" : i === step ? "now" : ""}>
                      <span>{i < step ? "✓" : i === step ? <i className="dp-spin" /> : i + 1}</span>
                      {label}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {stage === "rejected" && rejection && (
              <div className="dp-body">
                {photo && <img src={photo.url} alt="" className="dp-preview dim" />}
                <div className="lv-alert warn">
                  <span>
                    <b style={{ display: "block", marginBottom: 4 }}>
                      {REJECTION_TITLE[rejection.status] || "Photo not accepted"}
                    </b>
                    {rejection.message}
                    {rejection.summary && <em style={{ display: "block", marginTop: 6, opacity: 0.8 }}>AI saw: {rejection.summary}</em>}
                  </span>
                </div>
                <div className="lv-row">
                  <button className="lv-btn lv-btn-primary" onClick={retake}>Retake photo</button>
                  {rejection.status === "photo_rejected" && (
                    <button className="lv-btn lv-btn-warn" onClick={() => submit({ requestReview: true })}>
                      Submit for admin review
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
