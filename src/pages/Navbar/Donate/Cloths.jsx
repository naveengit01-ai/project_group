import { BASE_URL, authHeaders } from "../../../api";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DestinationPicker from "../../../components/DestinationPicker";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";



/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */
const CLOTHES_TYPES = [
  { label: "Shirts / T-Shirts", icon: "👕" },
  { label: "Sarees", icon: "🥻" },
  { label: "Jackets / Coats", icon: "🧥" },
  { label: "Kids Wear", icon: "🧒" },
  { label: "Trousers / Jeans", icon: "👖" },
  { label: "Other", icon: "📦" },
];

const QUANTITY_PRESETS = [1, 2, 5, 10, 20];
const CONDITION_CHIPS = ["Like new", "Gently used", "Washed & ironed", "Folded neatly"];
const SIZE_CHIPS = ["Kids size", "Size S", "Size M", "Size L", "Size XL"];

const CHECKLIST = [
  "Clean and washed",
  "No major tears or stains",
  "Folded or packed in a bag",
];

const LOADING_LINES = [
  "Creating your pickup code…",
  "Someone will be glad of this warmth.",
  "Kindness is on its way 🌱",
  "Almost there…",
];

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const PinIcon = () => (<Icon><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></Icon>);
const RupeeIcon = () => (<Icon><path d="M7 5h10M7 9h10M7 5c5 0 7 2 7 4s-2 4-7 4l7 6" /></Icon>);
const PenIcon = () => (<Icon><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></Icon>);

function Spinner() {
  return (
    <motion.span
      aria-hidden
      animate={{ rotate: 360 }}
      transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
      style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid currentColor", borderTopColor: "transparent", display: "inline-block" }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Cloths() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const user = useMemo(getStoredUser, []);

  const [itemName, setItemName] = useState("");
  const [customItem, setCustomItem] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [priceType, setPriceType] = useState("free");
  const [priceAmount, setPriceAmount] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [pickupCoords, setPickupCoords] = useState(null);
  const [destination, setDestination] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [locLoading, setLocLoading] = useState(false);

  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [locError, setLocError] = useState("");
  const [checks, setChecks] = useState([false, false, false]);
  const [loadingLine, setLoadingLine] = useState(0);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);

  const finalItemName = itemName === "Other" ? customItem.trim() : itemName;
  const selectedType = CLOTHES_TYPES.find((t) => t.label === itemName);
  const qtyNumber = Number(quantity);

  useEffect(() => {
    if (!loading) return;
    setLoadingLine(0);
    const id = setInterval(() => setLoadingLine((n) => (n + 1) % LOADING_LINES.length), 2200);
    return () => clearInterval(id);
  }, [loading]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const showToast = (text) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  };

  /* ---------------- validation (same rules as before) ---------------- */
  const errors = {
    itemName: finalItemName ? "" : itemName === "Other" ? "Describe the clothing item" : "Choose a clothes type",
    quantity: qtyNumber > 0 ? "" : "Enter a quantity of at least 1",
    pickupLocation: pickupLocation.trim() ? "" : "Add a pickup location",
    priceAmount: priceType === "paid" && !(Number(priceAmount) > 0) ? "Enter a valid amount" : "",
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const showErr = (key) => submitted && errors[key];

  /* ---------------- progress + motivation ---------------- */
  const steps = [
    { label: "Type", done: Boolean(finalItemName) },
    { label: "Quantity", done: qtyNumber > 0 && Boolean(finalItemName) },
    { label: "Pickup", done: Boolean(pickupLocation.trim()) },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);
  const checkedCount = checks.filter(Boolean).length;

  const motivation = useMemo(() => {
    if (doneCount === 3) return { icon: "🎉", text: "You're ready! One tap to share some warmth." };
    if (doneCount === 2) return { icon: "🚀", text: "Almost there. Just a pickup location to go." };
    if (doneCount === 1) return { icon: "🌱", text: "Great start. Someone will be grateful for this." };
    return { icon: "💙", text: "A little warmth from you can mean a lot to someone else." };
  }, [doneCount]);

  /* ---------------- helpers ---------------- */
  const changeQty = (delta) => {
    setQuantity(Math.min(999, Math.max(1, (Number(quantity) || 0) + delta)));
  };

  const addNote = (note) => {
    setRemarks((current) => {
      if (current.toLowerCase().includes(note.toLowerCase())) return current;
      const next = current.trim() ? `${current.trim()}, ${note}` : note;
      return next.slice(0, 300);
    });
  };

  /* ---------------- GPS (Nominatim reverse geocode, as before) ---------------- */
  const getCurrentLocation = () => {
    setLocError("");

    if (!navigator.geolocation) {
      setLocError("Location is not available in this browser. Please type the address.");
      return;
    }

    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setPickupCoords({ lat: latitude, lng: longitude });
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&accept-language=en`
          );
          const data = await res.json();
          const addr = data.address || {};
          const parts = [
            addr.road || addr.pedestrian || addr.footway,
            addr.neighbourhood || addr.suburb,
            addr.city || addr.town || addr.village,
            addr.state,
            addr.country,
          ].filter(Boolean);
          setPickupLocation(parts.length ? parts.join(", ") : `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
          showToast("Location added 📍");
        } catch {
          setPickupLocation(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
        } finally {
          setLocLoading(false);
        }
      },
      () => {
        setLocError("Could not get your location. Please allow location access or type the address.");
        setLocLoading(false);
      },
      { timeout: 12000 }
    );
  };

  /* ---------------- submit (same API payload as before) ---------------- */
  const handleDonate = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setError("");

    if (hasErrors) {
      setError(
        errors.priceAmount && !errors.itemName && !errors.quantity && !errors.pickupLocation
          ? errors.priceAmount
          : "Please fill all required fields"
      );
      return;
    }

    if (!user?.email) {
      setError("Your session has expired. Please sign in again.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/donate`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          donor_email: user.email,
          donor_name: user.first_name,
          item_type: "clothes",
          item_name: finalItemName,
          quantity: Number(quantity),
          price_type: priceType,
          price_amount: priceType === "paid" ? Number(priceAmount) : 0,
          pickup_location: pickupLocation,
          ...(pickupCoords ? { pickup_coords: pickupCoords } : {}),
          ...(destination ? { preferred_destination: destination } : {}),
          remarks,
        }),
      });
      const data = await res.json();
      if (data.status === "otp_sent") {
        navigate(`/afterlogin/donate/track/${data.donation_id}`, { replace: true, state: { justCreated: true } });
      } else if (data.status === "active_donation_exists" && data.donation_id) {
        navigate(`/afterlogin/donate/track/${data.donation_id}`, { replace: true, state: { blocked: true } });
      } else if (res.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login?expired=1", { replace: true });
      } else {
        setError(data.message || data.status || "Something went wrong");
      }
    } catch {
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  return (
    <>
      <style>{CSS}</style>

      <div className="cl-root">
        <div className="cl-wrap">
          {/* BACK */}
          <motion.button
            type="button"
            className="cl-btn cl-btn-glass cl-btn-sm cl-back"
            onClick={() => navigate("/afterlogin/donate")}
            {...item(0)}
          >
            ← Back to donation types
          </motion.button>

          {/* HEADER */}
          <header className="cl-header">
            <motion.div
              className="cl-badge"
              animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              👕
            </motion.div>
            <motion.p className="cl-eyebrow" {...item(1)}>Clothes donation</motion.p>
            <motion.h1 className="cl-title" {...item(2)}>
              Donate <span>clothes</span>
            </motion.h1>
            <motion.p className="cl-sub" {...item(3)}>Donate usable clothes and help someone in need.</motion.p>
          </header>

          <div className="cl-layout">
            {/* ---------------- FORM ---------------- */}
            <motion.section
              className="cl-glass cl-card"
              initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <ol className="cl-steps" aria-label="Progress">
                {steps.map((s, i) => (
                  <li key={s.label} className={`cl-step ${s.done ? "done" : ""}`}>
                    <span className="cl-dot">
                      {s.done ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="l">{s.label}</span>
                  </li>
                ))}
              </ol>

              <form onSubmit={handleDonate} noValidate>
                {/* CLOTHES TYPE */}
                <p className="cl-label" style={{ marginBottom: 10 }}>
                  Clothes type <span className="cl-req">*</span>
                </p>
                <div className="cl-types" role="group" aria-label="Clothes type">
                  {CLOTHES_TYPES.map((t, i) => (
                    <motion.button
                      key={t.label}
                      type="button"
                      className={`cl-type ${itemName === t.label ? "active" : ""} ${showErr("itemName") && !itemName ? "bad" : ""}`}
                      aria-pressed={itemName === t.label}
                      onClick={() => setItemName(t.label)}
                      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.25 + i * 0.05 }}
                      whileHover={reduceMotion ? undefined : { y: -4 }}
                      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                    >
                      <span className="cl-type-icon">{t.icon}</span>
                      <span className="cl-type-label">{t.label}</span>
                      {itemName === t.label && (
                        <motion.span
                          className="cl-type-tick"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 18 }}
                        >
                          ✓
                        </motion.span>
                      )}
                    </motion.button>
                  ))}
                </div>
                {showErr("itemName") && itemName !== "Other" && <span className="cl-err">{errors.itemName}</span>}

                <AnimatePresence initial={false}>
                  {itemName === "Other" && (
                    <motion.div
                      key="custom"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      style={{ overflow: "hidden" }}
                    >
                      <label className="cl-label cl-gap" style={{ display: "block" }}>
                        Specify item <span className="cl-req">*</span>
                        <div className="cl-field">
                          <PenIcon />
                          <input
                            className={`cl-input ${showErr("itemName") ? "bad" : ""}`}
                            placeholder="Describe the clothing item…"
                            value={customItem}
                            onChange={(e) => setCustomItem(e.target.value)}
                            maxLength={80}
                          />
                        </div>
                        {showErr("itemName") && <span className="cl-err">{errors.itemName}</span>}
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* QUANTITY */}
                <p className="cl-label cl-gap">
                  Quantity <span className="cl-req">*</span>
                </p>
                <div className="cl-qty">
                  <button type="button" className="cl-step-btn" onClick={() => changeQty(-1)} aria-label="Decrease quantity">−</button>
                  <div className="cl-qty-box">
                    <input
                      className={`cl-qty-input ${showErr("quantity") ? "bad" : ""}`}
                      type="number"
                      min="1"
                      max="999"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      aria-label="Quantity in pieces"
                    />
                    <span className="cl-unit">pcs</span>
                  </div>
                  <button type="button" className="cl-step-btn" onClick={() => changeQty(1)} aria-label="Increase quantity">+</button>
                </div>
                {showErr("quantity") && <span className="cl-err">{errors.quantity}</span>}

                <div className="cl-chips">
                  {QUANTITY_PRESETS.map((n) => (
                    <button key={n} type="button" className={`cl-chip ${qtyNumber === n ? "active" : ""}`} onClick={() => setQuantity(n)}>
                      {n} pcs
                    </button>
                  ))}
                </div>

                <div className="cl-divider" />

                {/* PRICING */}
                <p className="cl-label">Pricing</p>
                <div className="cl-toggle" role="group" aria-label="Pricing">
                  <button type="button" className={`cl-tbtn ${priceType === "free" ? "active" : ""}`} aria-pressed={priceType === "free"} onClick={() => setPriceType("free")}>
                    🎁 Free
                  </button>
                  <button type="button" className={`cl-tbtn ${priceType === "paid" ? "active" : ""}`} aria-pressed={priceType === "paid"} onClick={() => setPriceType("paid")}>
                    💰 Paid
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {priceType === "paid" && (
                    <motion.div
                      key="amount"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      style={{ overflow: "hidden" }}
                    >
                      <label className="cl-label cl-gap" style={{ display: "block" }}>
                        Amount (₹)
                        <div className="cl-field">
                          <RupeeIcon />
                          <input
                            className={`cl-input ${showErr("priceAmount") ? "bad" : ""}`}
                            type="number"
                            min="1"
                            placeholder="Amount in ₹"
                            value={priceAmount}
                            onChange={(e) => setPriceAmount(e.target.value)}
                          />
                        </div>
                        {showErr("priceAmount") && <span className="cl-err">{errors.priceAmount}</span>}
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="cl-divider" />

                {/* PICKUP */}
                <label className="cl-label">
                  Pickup location <span className="cl-req">*</span>
                  <div className="cl-loc-row">
                    <div className="cl-field" style={{ flex: 1 }}>
                      <PinIcon />
                      <input
                        className={`cl-input ${showErr("pickupLocation") ? "bad" : ""}`}
                        placeholder="Enter address or use GPS"
                        value={pickupLocation}
                        onChange={(e) => { setPickupLocation(e.target.value); setPickupCoords(null); }}
                      />
                    </div>
                    <button type="button" className="cl-btn cl-btn-glass cl-gps" onClick={getCurrentLocation} disabled={locLoading}>
                      {locLoading ? <Spinner /> : "📍"} {locLoading ? "Locating…" : "Use GPS"}
                    </button>
                  </div>
                  {showErr("pickupLocation") && <span className="cl-err">{errors.pickupLocation}</span>}
                  {locError && <span className="cl-err">{locError}</span>}
                </label>

                {/* DESTINATION */}
                <p className="cl-label cl-gap">Where should it go?</p>
                <DestinationPicker origin={pickupCoords} value={destination} onChange={setDestination} disabled={loading} />

                {/* REMARKS */}
                <label className="cl-label cl-gap" style={{ display: "block" }}>
                  Remarks <span className="cl-opt">(optional)</span>
                  <textarea
                    className="cl-input cl-textarea"
                    placeholder="Condition, size range, or any notes…"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value.slice(0, 300))}
                    rows={3}
                  />
                  <span className="cl-count">{remarks.length}/300</span>
                </label>
                <div className="cl-chips">
                  {CONDITION_CHIPS.map((note) => (
                    <button key={note} type="button" className="cl-chip" onClick={() => addNote(note)}>
                      + {note}
                    </button>
                  ))}
                </div>
                <div className="cl-chips">
                  {SIZE_CHIPS.map((note) => (
                    <button key={note} type="button" className="cl-chip" onClick={() => addNote(note)}>
                      + {note}
                    </button>
                  ))}
                </div>

                {/* CONDITION CHECKLIST */}
                <fieldset className="cl-safety">
                  <legend>Quick condition check</legend>
                  {CHECKLIST.map((text, i) => (
                    <label key={text} className={`cl-check ${checks[i] ? "on" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checks[i]}
                        onChange={() => setChecks((current) => current.map((v, idx) => (idx === i ? !v : v)))}
                      />
                      <span className="cl-box" aria-hidden>
                        {checks[i] && (
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
                        )}
                      </span>
                      {text}
                    </label>
                  ))}
                  <AnimatePresence>
                    {checkedCount === CHECKLIST.length && (
                      <motion.p className="cl-safe-ok" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                        ✓ Thank you for giving with care!
                      </motion.p>
                    )}
                  </AnimatePresence>
                </fieldset>

                {/* ERROR */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      key={error}
                      className="cl-msg error"
                      role="alert"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={reduceMotion ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35 }}
                    >
                      ⚠️ {error}
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  type="submit"
                  className="cl-btn cl-btn-primary cl-submit"
                  disabled={loading}
                  whileHover={!loading && !reduceMotion ? { y: -2 } : undefined}
                  whileTap={!loading && !reduceMotion ? { scale: 0.98 } : undefined}
                >
                  {loading ? (
                    <>
                      <Spinner /> Submitting…
                    </>
                  ) : (
                    "Donate clothes ❤️"
                  )}
                </motion.button>
              </form>
            </motion.section>

            {/* ---------------- SIDE ---------------- */}
            <aside className="cl-side">
              <motion.div className="cl-glass cl-summary" {...item(4)}>
                <p className="cl-eyebrow">Your donation</p>

                <div className="cl-summary-top">
                  <motion.span
                    key={selectedType?.icon || "none"}
                    className="cl-summary-icon"
                    initial={reduceMotion ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 16 }}
                  >
                    {selectedType?.icon || "👕"}
                  </motion.span>
                  <div style={{ minWidth: 0 }}>
                    <p className="cl-summary-name">{finalItemName || "Your clothes"}</p>
                    <p className="cl-summary-qty">{qtyNumber > 0 ? qtyNumber : "—"} pcs</p>
                  </div>
                </div>

                <div className="cl-bar" aria-hidden>
                  <motion.div
                    className="cl-bar-fill"
                    animate={{ width: `${percent}%` }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <p className="cl-bar-label">{percent}% ready</p>

                <dl className="cl-rows">
                  <div>
                    <dt>Pricing</dt>
                    <dd>{priceType === "free" ? "Free donation" : priceAmount ? `₹${priceAmount}` : "₹ —"}</dd>
                  </div>
                  <div>
                    <dt>Pickup</dt>
                    <dd>{pickupLocation.trim() || "Not added yet"}</dd>
                  </div>
                  <div>
                    <dt>Condition check</dt>
                    <dd>{checkedCount}/{CHECKLIST.length} confirmed</dd>
                  </div>
                </dl>
              </motion.div>

              <motion.div className="cl-glass cl-motivate" {...item(5)}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={motivation.text}
                    className="cl-motivate-in"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                  >
                    <motion.span
                      className="cl-motivate-icon"
                      animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      {motivation.icon}
                    </motion.span>
                    <p>{motivation.text}</p>
                  </motion.div>
                </AnimatePresence>
              </motion.div>

              <motion.p className="cl-note" {...item(6)}>
                After you submit, your pickup code appears in the app. We'll email you a thank-you with a photo once it's delivered.
              </motion.p>
            </aside>
          </div>
        </div>

        {/* LOADING OVERLAY */}
        <AnimatePresence>
          {loading && (
            <motion.div
              className="cl-overlay"
              role="status"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <div className="cl-glass cl-overlay-card">
                <div className="cl-plate">
                  <motion.span
                    className="cl-plate-ring"
                    animate={reduceMotion ? undefined : { rotate: 360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                  />
                  <motion.span
                    className="cl-plate-icon"
                    animate={reduceMotion ? undefined : { scale: [1, 1.15, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  >
                    {selectedType?.icon || "👕"}
                  </motion.span>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={loadingLine}
                    className="cl-overlay-text"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                  >
                    {LOADING_LINES[loadingLine]}
                  </motion.p>
                </AnimatePresence>

                <div className="cl-dots">
                  {[0, 1, 2].map((n) => (
                    <motion.span
                      key={n}
                      animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25], scale: [0.8, 1.2, 0.8] }}
                      transition={{ duration: 1.3, repeat: Infinity, delay: n * 0.2 }}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TOAST */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast}
              className="cl-toast"
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25 }}
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Styles: transparent root so the Afterlogin gradient, orbs and grain */
/* show through the whole page. Content is as wide as the navbar.      */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.cl-root{position:relative;width:100%;padding:38px 16px 100px;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif}
.cl-root *,.cl-root *::before,.cl-root *::after{box-sizing:border-box}
.cl-root button{font-family:inherit}
.cl-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.cl-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.cl-glass{background:#141414}}

.cl-back{margin-bottom:20px}
.cl-header{text-align:center;margin-bottom:28px}
.cl-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 20px;font-size:27px;
  background:#141414;border:1px solid #262626;
  box-shadow:0 10px 30px -8px rgba(34,197,94,0.20),inset 0 1px 0 rgba(255,255,255,0)}
.cl-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.cl-title{font-size:clamp(32px,5.4vw,52px);line-height:1.1;margin:0 0 10px;font-weight:800;letter-spacing:-.03em}
.cl-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.cl-sub{margin:0;color:#a3a3a3;font-size:15px}

.cl-layout{display:grid;grid-template-columns:1.5fr 1fr;gap:22px;align-items:start}
.cl-card{position:relative;border-radius:28px;padding:clamp(20px,3.6vw,34px)}
.cl-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.cl-card>*{position:relative}

/* Steps */
.cl-steps{display:flex;align-items:flex-start;margin:0 0 26px;padding:0;list-style:none}
.cl-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.cl-step:not(:last-child)::after{content:"";position:absolute;top:14px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;border-radius:2px;background:#1a1a1a;transition:background .4s}
.cl-step.done:not(:last-child)::after{background:#16a34a}
.cl-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.cl-step.done .cl-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.cl-step .l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.cl-step.done .l{color:#f5f5f5}

/* Fields */
.cl-label{display:block;font-size:13px;font-weight:700;color:#d4d4d4;margin:0}
.cl-gap{margin-top:20px}
.cl-req{color:#f87171;margin-left:2px}
.cl-opt{font-weight:400;color:#737373}
.cl-field{position:relative;margin-top:8px}
.cl-field>svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#737373;transition:color .25s;pointer-events:none}
.cl-field:focus-within>svg{color:#4ade80}
.cl-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.cl-input::placeholder{color:#737373}
.cl-input:hover{border-color:#262626}
.cl-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.cl-input.bad{border-color:#dc2626;background:rgba(239,68,68,.12)}
.cl-textarea{padding-left:14px;margin-top:8px;resize:vertical;min-height:84px;line-height:1.6}
.cl-count{display:block;margin-top:6px;text-align:right;font-size:11px;font-weight:400;color:#737373}
.cl-err{display:block;margin-top:7px;font-size:12px;font-weight:600;color:#f87171}
.cl-divider{height:1px;margin:24px 0 20px;background:#141414}

/* Chips + toggles */
.cl-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.cl-chip{border-radius:99px;padding:8px 13px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;background:#141414;border:1px solid #262626;transition:background .25s,color .25s,transform .15s}
.cl-chip:hover{background:#1a1a1a}
.cl-chip:active{transform:scale(.97)}
.cl-chip.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 10px 24px -10px rgba(34,197,94,0.24)}
.cl-toggle{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
.cl-tbtn{display:flex;align-items:center;justify-content:center;gap:8px;padding:13px 14px;border-radius:14px;font-size:14px;font-weight:700;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s,transform .15s}
.cl-tbtn:hover{background:#1a1a1a}
.cl-tbtn:active{transform:scale(.98)}
.cl-tbtn.active{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35);box-shadow:0 0 0 4px rgba(34,197,94,0.04)}

/* Quantity */
.cl-qty{display:flex;align-items:stretch;gap:10px;margin-top:8px}
.cl-step-btn{width:52px;flex-shrink:0;border-radius:14px;font-size:22px;font-weight:700;line-height:1;cursor:pointer;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;transition:background .2s,transform .15s}
.cl-step-btn:hover{background:rgba(34,197,94,.10);color:#4ade80}
.cl-step-btn:active{transform:scale(.94)}
.cl-qty-box{position:relative;flex:1}
.cl-qty-input{width:100%;height:100%;min-height:52px;border-radius:14px;padding:0 70px 0 18px;font-size:20px;font-weight:800;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,box-shadow .25s}
.cl-qty-input:focus{border-color:#16a34a;box-shadow:0 0 0 4px rgba(34,197,94,0.07)}
.cl-qty-input.bad{border-color:#dc2626}
.cl-unit{position:absolute;right:16px;top:50%;transform:translateY(-50%);font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#4ade80;pointer-events:none}
.cl-range{-webkit-appearance:none;appearance:none;width:100%;height:8px;margin:18px 0 4px;border-radius:99px;outline:none;cursor:pointer;
  background:#16a34a 0/var(--fill) 100% no-repeat,#1a1a1a}
.cl-range::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:#141414;border:3px solid #16a34a;box-shadow:0 0 18px rgba(34,197,94,0.24);transition:transform .15s}
.cl-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#141414;border:3px solid #16a34a;box-shadow:0 0 18px rgba(34,197,94,0.24)}
.cl-range:active::-webkit-slider-thumb{transform:scale(1.15)}

/* Location */
.cl-loc-row{display:flex;gap:10px;align-items:stretch}

/* Safety */
.cl-safety{margin:24px 0 0;padding:16px 18px;border-radius:18px;background:#141414;border:1px solid #262626}
.cl-safety legend{padding:0 8px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#d4d4d4}
.cl-check{display:flex;align-items:center;gap:12px;padding:7px 0;font-size:13px;font-weight:600;color:#d4d4d4;cursor:pointer;transition:color .25s}
.cl-check.on{color:#f5f5f5}
.cl-check input{position:absolute;opacity:0;pointer-events:none}
.cl-box{display:grid;place-items:center;width:22px;height:22px;flex-shrink:0;border-radius:7px;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;transition:all .25s}
.cl-check.on .cl-box{background:#16a34a;border-color:transparent;box-shadow:0 0 14px rgba(34,197,94,0.22)}
.cl-check input:focus-visible+.cl-box{box-shadow:0 0 0 4px rgba(22,163,74,0.09)}
.cl-safe-ok{margin:8px 0 0;font-size:12px;font-weight:700;color:#4ade80}

.cl-msg{margin-top:18px;padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.6;border:1px solid}
.cl-msg.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}

/* Buttons */
.cl-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:13px 16px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.cl-btn:active:not(:disabled){transform:scale(.98)}
.cl-btn:disabled{opacity:.55;cursor:not-allowed}
.cl-btn:focus-visible,.cl-chip:focus-visible,.cl-tbtn:focus-visible,.cl-step-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.cl-btn-sm{padding:10px 14px;font-size:13px}
.cl-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.cl-btn-glass:hover:not(:disabled){background:#222222}
.cl-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.cl-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.cl-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.cl-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}
.cl-gps{margin-top:8px;white-space:nowrap}
.cl-submit{width:100%;margin-top:22px;padding:17px;font-size:15px}

/* Side */
.cl-side{display:flex;flex-direction:column;gap:18px;position:sticky;top:118px}
.cl-summary{position:relative;padding:24px;border-radius:28px;overflow:hidden}
.cl-summary::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.cl-summary>*{position:relative}
.cl-summary-top{display:flex;align-items:center;gap:14px;margin-bottom:18px}
.cl-summary-icon{display:grid;place-items:center;width:58px;height:58px;flex-shrink:0;border-radius:18px;font-size:28px;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.cl-summary-name{margin:0;font-size:19px;font-weight:800;letter-spacing:-.01em;overflow-wrap:anywhere}
.cl-summary-qty{margin:4px 0 0;color:#a3a3a3;font-size:13px}
.cl-bar{height:8px;border-radius:99px;background:#1a1a1a;overflow:hidden}
.cl-bar-fill{height:100%;border-radius:99px;background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.cl-bar-label{margin:8px 0 14px;font-size:12px;font-weight:700;color:#4ade80}
.cl-rows{margin:0;display:grid;gap:10px}
.cl-rows>div{padding:11px 13px;border-radius:14px;background:#141414;border:1px solid #222222}
.cl-rows dt{margin:0 0 4px;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#737373}
.cl-rows dd{margin:0;font-size:13px;font-weight:700;overflow-wrap:anywhere}
.cl-motivate{padding:20px 22px;border-radius:24px;min-height:92px;display:flex;align-items:center}
.cl-motivate-in{display:flex;align-items:center;gap:14px}
.cl-motivate-icon{display:grid;place-items:center;width:46px;height:46px;flex-shrink:0;border-radius:15px;font-size:22px;background:#1a1a1a;border:1px solid #262626}
.cl-motivate p{margin:0;font-size:14px;font-weight:700;line-height:1.55;color:#f5f5f5}
.cl-note{margin:0;text-align:center;color:#737373;font-size:12px;line-height:1.6;padding:0 10px}

/* Overlay */
.cl-overlay{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);-webkit-backdrop-filter:none;backdrop-filter:none}
.cl-overlay-card{display:flex;flex-direction:column;align-items:center;gap:6px;padding:36px 44px;border-radius:28px;text-align:center;background:rgba(0,0,0,.65)}
.cl-plate{position:relative;display:grid;place-items:center;width:96px;height:96px;margin-bottom:14px}
.cl-plate-ring{position:absolute;inset:0;border-radius:50%;border:2px dashed rgba(34,197,94,.35)}
.cl-plate-icon{font-size:38px}
.cl-overlay-text{margin:0;min-height:26px;font-size:16px;font-weight:700}
.cl-dots{display:flex;gap:7px;margin-top:12px}
.cl-dots span{width:7px;height:7px;border-radius:50%;background:#16a34a}

/* Toast */
.cl-toast{position:fixed;z-index:1200;left:50%;bottom:28px;transform:translateX(-50%);padding:12px 18px;border-radius:14px;font-size:13px;font-weight:700;color:#4ade80;
  background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 20px 50px -15px rgba(0,0,0,0.40)}


/* Clothes type grid */
.cl-types{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cl-type{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:104px;padding:14px 8px;border-radius:18px;cursor:pointer;color:#d4d4d4;text-align:center;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s}
.cl-type:hover{background:#1a1a1a;border-color:#262626}
.cl-type.active{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35);box-shadow:0 0 0 4px rgba(34,197,94,0.04),0 16px 36px -16px rgba(34,197,94,0.24)}
.cl-type.bad{border-color:#dc2626}
.cl-type:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.cl-type-icon{font-size:28px;line-height:1}
.cl-type-label{font-size:12px;font-weight:700;line-height:1.3}
.cl-type-tick{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;font-size:11px;font-weight:800;color:#ffffff;background:#16a34a;box-shadow:0 0 12px rgba(34,197,94,0.24)}
@media (max-width:560px){.cl-types{grid-template-columns:repeat(2,minmax(0,1fr))}}

@media (max-width:980px){
  .cl-layout{grid-template-columns:1fr}
  .cl-side{position:static}
}
@media (max-width:560px){
  .cl-root{padding:26px 11px 80px}
  .cl-loc-row{flex-direction:column;gap:0}
  .cl-gps{width:100%}
  .cl-toggle{grid-template-columns:1fr}
  .cl-overlay-card{padding:30px 26px}
}
@media (prefers-reduced-motion:reduce){
  .cl-root *,.cl-root *::before,.cl-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
