import { BASE_URL, authHeaders } from "../../../api";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DestinationPicker from "../../../components/DestinationPicker";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";



/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */
const QUICK_FOODS = ["Rice", "Dal", "Biryani", "Roti", "Curry", "Sambar", "Fruits", "Bread"];
const QUANTITY_PRESETS = { solid: [1, 2, 5, 10], liquid: [1, 5, 10, 20] };
const NOTE_CHIPS = ["Freshly cooked", "Packed & sealed", "Vegetarian", "Still hot", "Call on arrival"];

const SAFETY = [
  "Food is fresh and safe to eat",
  "Packed in a clean, covered container",
  "Prepared today / not past its date",
];

const LOADING_LINES = [
  "Creating your pickup code…",
  "Someone will be glad of this meal.",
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
const FoodIcon = () => (<Icon><path d="M4 11h16a8 8 0 0 1-16 0Z" /><path d="M9 7c0-1.5 1-1.5 1-3M14 7c0-1.5 1-1.5 1-3" /></Icon>);
const PinIcon = () => (<Icon><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></Icon>);
const RupeeIcon = () => (<Icon><path d="M7 5h10M7 9h10M7 5c5 0 7 2 7 4s-2 4-7 4l7 6" /></Icon>);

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
export default function Food() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const user = useMemo(getStoredUser, []);

  const [foodType, setFoodType] = useState("solid");
  const [itemName, setItemName] = useState("");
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

  const unit = foodType === "solid" ? "KG" : "Litres";
  const qtyNumber = Number(quantity);
  const maxQty = foodType === "solid" ? 500 : 100;

  /* rotate the overlay messages */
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
    itemName: itemName.trim() ? "" : "Tell us what food you're donating",
    quantity: qtyNumber > 0 ? "" : "Enter a quantity of at least 1",
    pickupLocation: pickupLocation.trim() ? "" : "Add a pickup location",
    priceAmount: priceType === "paid" && !(Number(priceAmount) > 0) ? "Enter a valid amount" : "",
  };
  const hasErrors = Object.values(errors).some(Boolean);

  /* ---------------- progress + motivation ---------------- */
  const steps = [
    { label: "Food", done: Boolean(itemName.trim()) },
    { label: "Quantity", done: qtyNumber > 0 && Boolean(itemName.trim()) },
    { label: "Pickup", done: Boolean(pickupLocation.trim()) },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);
  const safetyDone = checks.filter(Boolean).length;

  const motivation = useMemo(() => {
    if (doneCount === 3) return { icon: "🎉", text: "You're ready! One tap and someone gets a good meal." };
    if (doneCount === 2) return { icon: "🚀", text: "Almost there. Just a pickup location to go." };
    if (doneCount === 1) return { icon: "🌱", text: "Great start. Every meal you share matters." };
    return { icon: "💚", text: "What you can spare could mean everything to someone else." };
  }, [doneCount]);

  /* ---------------- quantity helpers ---------------- */
  const changeQty = (delta) => {
    const next = Math.min(maxQty, Math.max(1, (Number(quantity) || 0) + delta));
    setQuantity(next);
  };

  const switchFoodType = (type) => {
    setFoodType(type);
    // keep the quantity inside the range of the new type
    const max = type === "solid" ? 500 : 100;
    if (Number(quantity) > max) setQuantity(max);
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
          // fallback to coordinates if geocoding fails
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
          item_type: "food",
          item_name: foodType === "solid" ? `Solid Food - ${itemName}` : `Liquid Food - ${itemName}`,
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

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  const showErr = (key) => submitted && errors[key];

  return (
    <>
      <style>{CSS}</style>

      <div className="fd-root">
        <div className="fd-wrap">
          {/* BACK */}
          <motion.button
            type="button"
            className="fd-btn fd-btn-glass fd-btn-sm fd-back"
            onClick={() => navigate("/afterlogin/donate")}
            {...item(0)}
          >
            ← Back to donation types
          </motion.button>

          {/* HEADER */}
          <header className="fd-header">
            <motion.div
              className="fd-badge"
              animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              🍲
            </motion.div>
            <motion.p className="fd-eyebrow" {...item(1)}>Food donation</motion.p>
            <motion.h1 className="fd-title" {...item(2)}>
              Donate <span>food</span>
            </motion.h1>
            <motion.p className="fd-sub" {...item(3)}>Share surplus food and help reduce waste.</motion.p>
          </header>

          <div className="fd-layout">
            {/* ---------------- FORM ---------------- */}
            <motion.section
              className="fd-glass fd-card"
              initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* progress steps */}
              <ol className="fd-steps" aria-label="Progress">
                {steps.map((s, i) => (
                  <li key={s.label} className={`fd-step ${s.done ? "done" : ""}`}>
                    <span className="fd-dot">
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
                {/* FOOD NAME */}
                <label className="fd-label">
                  Food name <span className="fd-req">*</span>
                  <div className="fd-field">
                    <FoodIcon />
                    <input
                      className={`fd-input ${showErr("itemName") ? "bad" : ""}`}
                      placeholder="e.g. Rice, Dal, Biryani…"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      maxLength={80}
                    />
                  </div>
                  {showErr("itemName") && <span className="fd-err">{errors.itemName}</span>}
                </label>

                <div className="fd-chips" aria-label="Quick picks">
                  {QUICK_FOODS.map((food) => (
                    <button
                      key={food}
                      type="button"
                      className={`fd-chip ${itemName.trim().toLowerCase() === food.toLowerCase() ? "active" : ""}`}
                      onClick={() => setItemName(food)}
                    >
                      {food}
                    </button>
                  ))}
                </div>

                {/* FOOD TYPE */}
                <p className="fd-label fd-gap">Food type</p>
                <div className="fd-toggle" role="group" aria-label="Food type">
                  <button type="button" className={`fd-tbtn ${foodType === "solid" ? "active" : ""}`} aria-pressed={foodType === "solid"} onClick={() => switchFoodType("solid")}>
                    🍱 Solid (KG)
                  </button>
                  <button type="button" className={`fd-tbtn ${foodType === "liquid" ? "active" : ""}`} aria-pressed={foodType === "liquid"} onClick={() => switchFoodType("liquid")}>
                    🥛 Liquid (Litres)
                  </button>
                </div>

                {/* QUANTITY */}
                <p className="fd-label fd-gap">
                  Quantity <span className="fd-req">*</span>
                </p>
                <div className="fd-qty">
                  <button type="button" className="fd-step-btn" onClick={() => changeQty(-1)} aria-label="Decrease quantity">−</button>
                  <div className="fd-qty-box">
                    <input
                      className={`fd-qty-input ${showErr("quantity") ? "bad" : ""}`}
                      type="number"
                      min="1"
                      max={maxQty}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      aria-label={`Quantity in ${unit}`}
                    />
                    <span className="fd-unit">{unit}</span>
                  </div>
                  <button type="button" className="fd-step-btn" onClick={() => changeQty(1)} aria-label="Increase quantity">+</button>
                </div>
                {showErr("quantity") && <span className="fd-err">{errors.quantity}</span>}

                <div className="fd-chips">
                  {QUANTITY_PRESETS[foodType].map((n) => (
                    <button key={n} type="button" className={`fd-chip ${qtyNumber === n ? "active" : ""}`} onClick={() => setQuantity(n)}>
                      {n} {foodType === "solid" ? "KG" : "L"}
                    </button>
                  ))}
                </div>

                <AnimatePresence initial={false}>
                  {foodType === "liquid" && (
                    <motion.div
                      key="slider"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      style={{ overflow: "hidden" }}
                    >
                      <input
                        className="fd-range"
                        type="range"
                        min="1"
                        max="100"
                        value={Math.min(100, Math.max(1, qtyNumber || 1))}
                        onChange={(e) => setQuantity(e.target.value)}
                        style={{ "--fill": `${((Math.min(100, Math.max(1, qtyNumber || 1)) - 1) / 99) * 100}%` }}
                        aria-label="Quantity slider"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="fd-divider" />

                {/* PRICING */}
                <p className="fd-label">Pricing</p>
                <div className="fd-toggle" role="group" aria-label="Pricing">
                  <button type="button" className={`fd-tbtn ${priceType === "free" ? "active" : ""}`} aria-pressed={priceType === "free"} onClick={() => setPriceType("free")}>
                    🎁 Free
                  </button>
                  <button type="button" className={`fd-tbtn ${priceType === "paid" ? "active" : ""}`} aria-pressed={priceType === "paid"} onClick={() => setPriceType("paid")}>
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
                      <label className="fd-label fd-gap" style={{ display: "block" }}>
                        Amount (₹)
                        <div className="fd-field">
                          <RupeeIcon />
                          <input
                            className={`fd-input ${showErr("priceAmount") ? "bad" : ""}`}
                            type="number"
                            min="1"
                            placeholder="Amount in ₹"
                            value={priceAmount}
                            onChange={(e) => setPriceAmount(e.target.value)}
                          />
                        </div>
                        {showErr("priceAmount") && <span className="fd-err">{errors.priceAmount}</span>}
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="fd-divider" />

                {/* PICKUP */}
                <label className="fd-label">
                  Pickup location <span className="fd-req">*</span>
                  <div className="fd-loc-row">
                    <div className="fd-field" style={{ flex: 1 }}>
                      <PinIcon />
                      <input
                        className={`fd-input ${showErr("pickupLocation") ? "bad" : ""}`}
                        placeholder="Enter address or use GPS"
                        value={pickupLocation}
                        onChange={(e) => { setPickupLocation(e.target.value); setPickupCoords(null); }}
                      />
                    </div>
                    <button type="button" className="fd-btn fd-btn-glass fd-gps" onClick={getCurrentLocation} disabled={locLoading}>
                      {locLoading ? <Spinner /> : "📍"} {locLoading ? "Locating…" : "Use GPS"}
                    </button>
                  </div>
                  {showErr("pickupLocation") && <span className="fd-err">{errors.pickupLocation}</span>}
                  {locError && <span className="fd-err">{locError}</span>}
                </label>

                {/* DESTINATION */}
                <p className="fd-label fd-gap">Where should it go?</p>
                <DestinationPicker origin={pickupCoords} value={destination} onChange={setDestination} disabled={loading} />

                {/* REMARKS */}
                <label className="fd-label fd-gap" style={{ display: "block" }}>
                  Remarks <span className="fd-opt">(optional)</span>
                  <textarea
                    className="fd-input fd-textarea"
                    placeholder="Any additional notes…"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value.slice(0, 300))}
                    rows={3}
                  />
                  <span className="fd-count">{remarks.length}/300</span>
                </label>
                <div className="fd-chips">
                  {NOTE_CHIPS.map((note) => (
                    <button key={note} type="button" className="fd-chip" onClick={() => addNote(note)}>
                      + {note}
                    </button>
                  ))}
                </div>

                {/* SAFETY CHECKLIST */}
                <fieldset className="fd-safety">
                  <legend>Quick food-safety check</legend>
                  {SAFETY.map((text, i) => (
                    <label key={text} className={`fd-check ${checks[i] ? "on" : ""}`}>
                      <input
                        type="checkbox"
                        checked={checks[i]}
                        onChange={() => setChecks((current) => current.map((v, idx) => (idx === i ? !v : v)))}
                      />
                      <span className="fd-box" aria-hidden>
                        {checks[i] && (
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
                        )}
                      </span>
                      {text}
                    </label>
                  ))}
                  <AnimatePresence>
                    {safetyDone === SAFETY.length && (
                      <motion.p
                        className="fd-safe-ok"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                      >
                        ✓ Thank you for keeping it safe!
                      </motion.p>
                    )}
                  </AnimatePresence>
                </fieldset>

                {/* ERROR */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      key={error}
                      className="fd-msg error"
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
                  className="fd-btn fd-btn-primary fd-submit"
                  disabled={loading}
                  whileHover={!loading && !reduceMotion ? { y: -2 } : undefined}
                  whileTap={!loading && !reduceMotion ? { scale: 0.98 } : undefined}
                >
                  {loading ? (
                    <>
                      <Spinner /> Submitting…
                    </>
                  ) : (
                    "Donate food ❤️"
                  )}
                </motion.button>
              </form>
            </motion.section>

            {/* ---------------- SIDE ---------------- */}
            <aside className="fd-side">
              <motion.div className="fd-glass fd-summary" {...item(4)}>
                <p className="fd-eyebrow">Your donation</p>

                <div className="fd-summary-top">
                  <motion.span
                    key={foodType}
                    className="fd-summary-icon"
                    initial={reduceMotion ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 16 }}
                  >
                    {foodType === "solid" ? "🍱" : "🥛"}
                  </motion.span>
                  <div style={{ minWidth: 0 }}>
                    <p className="fd-summary-name">{itemName.trim() || "Your food"}</p>
                    <p className="fd-summary-qty">
                      {qtyNumber > 0 ? qtyNumber : "—"} {unit} · {foodType === "solid" ? "Solid" : "Liquid"}
                    </p>
                  </div>
                </div>

                <div className="fd-bar" aria-hidden>
                  <motion.div
                    className="fd-bar-fill"
                    animate={{ width: `${percent}%` }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <p className="fd-bar-label">{percent}% ready</p>

                <dl className="fd-rows">
                  <div>
                    <dt>Pricing</dt>
                    <dd>{priceType === "free" ? "Free donation" : priceAmount ? `₹${priceAmount}` : "₹ —"}</dd>
                  </div>
                  <div>
                    <dt>Pickup</dt>
                    <dd>{pickupLocation.trim() || "Not added yet"}</dd>
                  </div>
                  <div>
                    <dt>Safety check</dt>
                    <dd>{safetyDone}/{SAFETY.length} confirmed</dd>
                  </div>
                </dl>
              </motion.div>

              <motion.div className="fd-glass fd-motivate" {...item(5)}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={motivation.text}
                    className="fd-motivate-in"
                    initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                  >
                    <motion.span
                      className="fd-motivate-icon"
                      animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    >
                      {motivation.icon}
                    </motion.span>
                    <p>{motivation.text}</p>
                  </motion.div>
                </AnimatePresence>
              </motion.div>

              <motion.p className="fd-note" {...item(6)}>
                After you submit, your pickup code appears in the app. We'll email you a thank-you with a photo once it's delivered.
              </motion.p>
            </aside>
          </div>
        </div>

        {/* LOADING OVERLAY */}
        <AnimatePresence>
          {loading && (
            <motion.div
              className="fd-overlay"
              role="status"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <div className="fd-glass fd-overlay-card">
                <div className="fd-plate">
                  <motion.span
                    className="fd-plate-ring"
                    animate={reduceMotion ? undefined : { rotate: 360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                  />
                  <motion.span
                    className="fd-plate-icon"
                    animate={reduceMotion ? undefined : { scale: [1, 1.15, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  >
                    🍲
                  </motion.span>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={loadingLine}
                    className="fd-overlay-text"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                  >
                    {LOADING_LINES[loadingLine]}
                  </motion.p>
                </AnimatePresence>

                <div className="fd-dots">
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
              className="fd-toast"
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

.fd-root{position:relative;width:100%;padding:38px 16px 100px;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif}
.fd-root *,.fd-root *::before,.fd-root *::after{box-sizing:border-box}
.fd-root button{font-family:inherit}
.fd-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.fd-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.fd-glass{background:#141414}}

.fd-back{margin-bottom:20px}
.fd-header{text-align:center;margin-bottom:28px}
.fd-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 20px;font-size:27px;
  background:#141414;border:1px solid #262626;
  box-shadow:0 10px 30px -8px rgba(34,197,94,0.20),inset 0 1px 0 rgba(255,255,255,0)}
.fd-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.fd-title{font-size:clamp(32px,5.4vw,52px);line-height:1.1;margin:0 0 10px;font-weight:800;letter-spacing:-.03em}
.fd-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.fd-sub{margin:0;color:#a3a3a3;font-size:15px}

.fd-layout{display:grid;grid-template-columns:1.5fr 1fr;gap:22px;align-items:start}
.fd-card{position:relative;border-radius:28px;padding:clamp(20px,3.6vw,34px)}
.fd-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.fd-card>*{position:relative}

/* Steps */
.fd-steps{display:flex;align-items:flex-start;margin:0 0 26px;padding:0;list-style:none}
.fd-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.fd-step:not(:last-child)::after{content:"";position:absolute;top:14px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;border-radius:2px;background:#1a1a1a;transition:background .4s}
.fd-step.done:not(:last-child)::after{background:#16a34a}
.fd-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.fd-step.done .fd-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.fd-step .l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.fd-step.done .l{color:#f5f5f5}

/* Fields */
.fd-label{display:block;font-size:13px;font-weight:700;color:#d4d4d4;margin:0}
.fd-gap{margin-top:20px}
.fd-req{color:#f87171;margin-left:2px}
.fd-opt{font-weight:400;color:#737373}
.fd-field{position:relative;margin-top:8px}
.fd-field>svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#737373;transition:color .25s;pointer-events:none}
.fd-field:focus-within>svg{color:#4ade80}
.fd-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.fd-input::placeholder{color:#737373}
.fd-input:hover{border-color:#262626}
.fd-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.fd-input.bad{border-color:#dc2626;background:rgba(239,68,68,.12)}
.fd-textarea{padding-left:14px;margin-top:8px;resize:vertical;min-height:84px;line-height:1.6}
.fd-count{display:block;margin-top:6px;text-align:right;font-size:11px;font-weight:400;color:#737373}
.fd-err{display:block;margin-top:7px;font-size:12px;font-weight:600;color:#f87171}
.fd-divider{height:1px;margin:24px 0 20px;background:#141414}

/* Chips + toggles */
.fd-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.fd-chip{border-radius:99px;padding:8px 13px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;background:#141414;border:1px solid #262626;transition:background .25s,color .25s,transform .15s}
.fd-chip:hover{background:#1a1a1a}
.fd-chip:active{transform:scale(.97)}
.fd-chip.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 10px 24px -10px rgba(34,197,94,0.24)}
.fd-toggle{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
.fd-tbtn{display:flex;align-items:center;justify-content:center;gap:8px;padding:13px 14px;border-radius:14px;font-size:14px;font-weight:700;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s,transform .15s}
.fd-tbtn:hover{background:#1a1a1a}
.fd-tbtn:active{transform:scale(.98)}
.fd-tbtn.active{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35);box-shadow:0 0 0 4px rgba(34,197,94,0.04)}

/* Quantity */
.fd-qty{display:flex;align-items:stretch;gap:10px;margin-top:8px}
.fd-step-btn{width:52px;flex-shrink:0;border-radius:14px;font-size:22px;font-weight:700;line-height:1;cursor:pointer;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;transition:background .2s,transform .15s}
.fd-step-btn:hover{background:rgba(34,197,94,.10);color:#4ade80}
.fd-step-btn:active{transform:scale(.94)}
.fd-qty-box{position:relative;flex:1}
.fd-qty-input{width:100%;height:100%;min-height:52px;border-radius:14px;padding:0 70px 0 18px;font-size:20px;font-weight:800;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,box-shadow .25s}
.fd-qty-input:focus{border-color:#16a34a;box-shadow:0 0 0 4px rgba(34,197,94,0.07)}
.fd-qty-input.bad{border-color:#dc2626}
.fd-unit{position:absolute;right:16px;top:50%;transform:translateY(-50%);font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#4ade80;pointer-events:none}
.fd-range{-webkit-appearance:none;appearance:none;width:100%;height:8px;margin:18px 0 4px;border-radius:99px;outline:none;cursor:pointer;
  background:#16a34a 0/var(--fill) 100% no-repeat,#1a1a1a}
.fd-range::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:#141414;border:3px solid #16a34a;box-shadow:0 0 18px rgba(34,197,94,0.24);transition:transform .15s}
.fd-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#141414;border:3px solid #16a34a;box-shadow:0 0 18px rgba(34,197,94,0.24)}
.fd-range:active::-webkit-slider-thumb{transform:scale(1.15)}

/* Location */
.fd-loc-row{display:flex;gap:10px;align-items:stretch}

/* Safety */
.fd-safety{margin:24px 0 0;padding:16px 18px;border-radius:18px;background:#141414;border:1px solid #262626}
.fd-safety legend{padding:0 8px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#d4d4d4}
.fd-check{display:flex;align-items:center;gap:12px;padding:7px 0;font-size:13px;font-weight:600;color:#d4d4d4;cursor:pointer;transition:color .25s}
.fd-check.on{color:#f5f5f5}
.fd-check input{position:absolute;opacity:0;pointer-events:none}
.fd-box{display:grid;place-items:center;width:22px;height:22px;flex-shrink:0;border-radius:7px;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;transition:all .25s}
.fd-check.on .fd-box{background:#16a34a;border-color:transparent;box-shadow:0 0 14px rgba(34,197,94,0.22)}
.fd-check input:focus-visible+.fd-box{box-shadow:0 0 0 4px rgba(22,163,74,0.09)}
.fd-safe-ok{margin:8px 0 0;font-size:12px;font-weight:700;color:#4ade80}

.fd-msg{margin-top:18px;padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.6;border:1px solid}
.fd-msg.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}

/* Buttons */
.fd-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:13px 16px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.fd-btn:active:not(:disabled){transform:scale(.98)}
.fd-btn:disabled{opacity:.55;cursor:not-allowed}
.fd-btn:focus-visible,.fd-chip:focus-visible,.fd-tbtn:focus-visible,.fd-step-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.fd-btn-sm{padding:10px 14px;font-size:13px}
.fd-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.fd-btn-glass:hover:not(:disabled){background:#222222}
.fd-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.fd-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.fd-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.fd-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}
.fd-gps{margin-top:8px;white-space:nowrap}
.fd-submit{width:100%;margin-top:22px;padding:17px;font-size:15px}

/* Side */
.fd-side{display:flex;flex-direction:column;gap:18px;position:sticky;top:118px}
.fd-summary{position:relative;padding:24px;border-radius:28px;overflow:hidden}
.fd-summary::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.fd-summary>*{position:relative}
.fd-summary-top{display:flex;align-items:center;gap:14px;margin-bottom:18px}
.fd-summary-icon{display:grid;place-items:center;width:58px;height:58px;flex-shrink:0;border-radius:18px;font-size:28px;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.fd-summary-name{margin:0;font-size:19px;font-weight:800;letter-spacing:-.01em;overflow-wrap:anywhere}
.fd-summary-qty{margin:4px 0 0;color:#a3a3a3;font-size:13px}
.fd-bar{height:8px;border-radius:99px;background:#1a1a1a;overflow:hidden}
.fd-bar-fill{height:100%;border-radius:99px;background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.fd-bar-label{margin:8px 0 14px;font-size:12px;font-weight:700;color:#4ade80}
.fd-rows{margin:0;display:grid;gap:10px}
.fd-rows>div{padding:11px 13px;border-radius:14px;background:#141414;border:1px solid #222222}
.fd-rows dt{margin:0 0 4px;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#737373}
.fd-rows dd{margin:0;font-size:13px;font-weight:700;overflow-wrap:anywhere}
.fd-motivate{padding:20px 22px;border-radius:24px;min-height:92px;display:flex;align-items:center}
.fd-motivate-in{display:flex;align-items:center;gap:14px}
.fd-motivate-icon{display:grid;place-items:center;width:46px;height:46px;flex-shrink:0;border-radius:15px;font-size:22px;background:#1a1a1a;border:1px solid #262626}
.fd-motivate p{margin:0;font-size:14px;font-weight:700;line-height:1.55;color:#f5f5f5}
.fd-note{margin:0;text-align:center;color:#737373;font-size:12px;line-height:1.6;padding:0 10px}

/* Overlay */
.fd-overlay{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);-webkit-backdrop-filter:none;backdrop-filter:none}
.fd-overlay-card{display:flex;flex-direction:column;align-items:center;gap:6px;padding:36px 44px;border-radius:28px;text-align:center;background:rgba(0,0,0,.65)}
.fd-plate{position:relative;display:grid;place-items:center;width:96px;height:96px;margin-bottom:14px}
.fd-plate-ring{position:absolute;inset:0;border-radius:50%;border:2px dashed rgba(34,197,94,.35)}
.fd-plate-icon{font-size:38px}
.fd-overlay-text{margin:0;min-height:26px;font-size:16px;font-weight:700}
.fd-dots{display:flex;gap:7px;margin-top:12px}
.fd-dots span{width:7px;height:7px;border-radius:50%;background:#16a34a}

/* Toast */
.fd-toast{position:fixed;z-index:1200;left:50%;bottom:28px;transform:translateX(-50%);padding:12px 18px;border-radius:14px;font-size:13px;font-weight:700;color:#4ade80;
  background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 20px 50px -15px rgba(0,0,0,0.40)}

@media (max-width:980px){
  .fd-layout{grid-template-columns:1fr}
  .fd-side{position:static}
}
@media (max-width:560px){
  .fd-root{padding:26px 11px 80px}
  .fd-loc-row{flex-direction:column;gap:0}
  .fd-gps{width:100%}
  .fd-toggle{grid-template-columns:1fr}
  .fd-overlay-card{padding:30px 26px}
}
@media (prefers-reduced-motion:reduce){
  .fd-root *,.fd-root *::before,.fd-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
