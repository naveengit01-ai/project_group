import { BASE_URL, authHeaders } from "../../../api";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DestinationPicker from "../../../components/DestinationPicker";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  Heart,
  IndianRupee,
  LoaderCircle,
  MapPin,
  Minus,
  Navigation,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Truck,
  Wallet,
  X,
} from "lucide-react";



const ITEM_TYPES = [
  { label: "Books",       icon: "📚" },
  { label: "Utensils",    icon: "🍳" },
  { label: "Toys",        icon: "🧸" },
  { label: "Furniture",   icon: "🪑" },
  { label: "Electronics", icon: "📱" },
  { label: "Stationery",  icon: "✏️" },
  { label: "Medicines",   icon: "💊" },
  { label: "Blankets",    icon: "🛏️" },
  { label: "Other",       icon: "📦" },
];

const REMARK_IDEAS = [
  "In good condition.",
  "Brand new, never used.",
  "Needs minor repair.",
  "Please call before pickup.",
];

const NEXT_STEPS = [
  "You submit the item details",
  "Your pickup code appears in the app",
  "Your pickup request becomes available",
  "A rider collects it from your location",
];

/* ------------------------------------------------------------------ */
/* Small presentational components                                     */
/* ------------------------------------------------------------------ */

function SectionHeading({ number, title, subtitle, done, optional }) {
  return (
    <div className="od-heading">
      <div className={`od-num ${done ? "done" : ""}`}>
        {done ? <Check size={19} strokeWidth={3} /> : number}
      </div>
      <div className="od-heading-text">
        <div className="od-heading-row">
          <h2 className="od-h2">{title}</h2>
          {optional && <span className="od-tag">Optional</span>}
        </div>
        <p className="od-sub">{subtitle}</p>
      </div>
    </div>
  );
}

function FormField({ label, required, hint, children }) {
  return (
    <label className="od-label">
      <span className="od-label-row">
        <span>
          {label}
          {required && <span className="od-req">*</span>}
        </span>
        {hint && <span className="od-hint-inline">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function IconInput({ icon: Icon, children }) {
  return (
    <div className="od-field">
      <Icon size={17} />
      {children}
    </div>
  );
}

function Panel({ children, reduceMotion }) {
  return (
    <motion.section
      className="od-glass od-panel"
      initial={reduceMotion ? false : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.section>
  );
}

function Banner({ icon: Icon, children, onClose, reduceMotion }) {
  return (
    <motion.div
      role="alert"
      className="od-banner error"
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={
        reduceMotion
          ? { opacity: 1, y: 0, scale: 1 }
          : { opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] }
      }
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.35 }}
    >
      <Icon size={20} className="od-banner-icon" />
      <div className="od-banner-body">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="od-banner-x">
          <X size={16} />
        </button>
      )}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Other() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user"));
    } catch {
      return null;
    }
  })();

  const [itemName, setItemName]       = useState("");
  const [customItem, setCustomItem]   = useState("");
  const [quantity, setQuantity]       = useState(1);
  const [priceType, setPriceType]     = useState("free");
  const [priceAmount, setPriceAmount] = useState("");
  const [pickupLocation, setPickupLocation] = useState("");
  const [pickupCoords, setPickupCoords] = useState(null);
  const [destination, setDestination] = useState(null);
  const [remarks, setRemarks]         = useState("");
  const [loading, setLoading]         = useState(false);
  const [locLoading, setLocLoading]   = useState(false);
  const [error, setError]             = useState("");

  const showError = (message) => {
    setError(message);
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  const getCurrentLocation = () => {
    setError("");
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
          const addr = data.address;
          const parts = [
            addr.road || addr.pedestrian || addr.footway,
            addr.neighbourhood || addr.suburb,
            addr.city || addr.town || addr.village,
            addr.state,
            addr.country,
          ].filter(Boolean);
          setPickupLocation(parts.join(", "));
        } catch {
          setPickupLocation(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
        } finally {
          setLocLoading(false);
        }
      },
      () => {
        showError("Could not get location. Please allow location access.");
        setLocLoading(false);
      }
    );
  };

  const finalItemName = itemName === "Other" ? customItem : itemName;

  const handleDonate = async (e) => {
    e.preventDefault();
    setError("");

    if (!finalItemName || !quantity || !pickupLocation) {
      showError("Please fill all required fields");
      return;
    }
    if (priceType === "paid" && (!priceAmount || priceAmount <= 0)) {
      showError("Enter valid amount");
      return;
    }
    if (!user) {
      showError("Your login session has expired. Please log in again.");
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
          item_type: "other",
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
        showError(String(data.status || "Something went wrong. Please try again."));
      }
    } catch {
      showError("Server error");
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // DERIVED UI STATE
  // --------------------------------------------------
  const selected = ITEM_TYPES.find((t) => t.label === itemName);
  const qty = Number(quantity) || 1;

  const stepsDone = useMemo(() => {
    const item = Boolean(finalItemName && finalItemName.trim());
    const details =
      Number(quantity) >= 1 &&
      (priceType === "free" || Number(priceAmount) > 0);
    const pickup = Boolean(pickupLocation.trim());
    return { item, details, pickup };
  }, [finalItemName, quantity, priceType, priceAmount, pickupLocation]);

  const completed = Object.values(stepsDone).filter(Boolean).length;
  const progress = (completed / 3) * 100;
  const readyToSubmit = completed === 3;

  const stepLabels = [
    ["Item", stepsDone.item],
    ["Details", stepsDone.details],
    ["Pickup", stepsDone.pickup],
  ];

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  const ctaContent = loading ? (
    <>
      <LoaderCircle size={19} className="od-spin" />
      Submitting...
    </>
  ) : (
    <>
      <Heart size={19} />
      Donate item
      <ArrowRight size={18} />
    </>
  );

  return (
    <div className="od-root">
      <style>{CSS}</style>

      <div className="od-wrap">
        {/* BACK */}
        <motion.button
          type="button"
          onClick={() => navigate("/afterlogin/donate")}
          className="od-btn od-btn-glass od-btn-sm od-back"
          {...item(0)}
        >
          <ArrowLeft size={16} />
          Back to donation types
        </motion.button>

        {/* HERO */}
        <header className="od-hero">
          <motion.div
            className="od-badge"
            animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <Package size={26} />
          </motion.div>
          <motion.p className="od-eyebrow" {...item(1)}>Other donations</motion.p>
          <motion.h1 className="od-title" {...item(2)}>
            Give your things <span>a second life.</span>
          </motion.h1>
          <motion.p className="od-lead" {...item(3)}>
            Books, utensils, essentials and more. Tell us what you'd like to donate and where to
            collect it from.
          </motion.p>

          <motion.ol className="od-steps" aria-label="Progress" {...item(4)}>
            {stepLabels.map(([label, done], i) => (
              <li key={label} className={`od-step ${done ? "done" : ""}`}>
                <span className="od-dot">
                  {done ? <Check size={14} strokeWidth={3.5} /> : i + 1}
                </span>
                <span className="l">{label}</span>
              </li>
            ))}
          </motion.ol>
        </header>

        {/* BANNER */}
        <AnimatePresence initial={false}>
          {error && (
            <Banner key={`err-${error}`} icon={AlertCircle} onClose={() => setError("")} reduceMotion={reduceMotion}>
              {error}
            </Banner>
          )}
        </AnimatePresence>

        <form onSubmit={handleDonate}>
          <div className="od-layout">
            {/* ============ MAIN COLUMN ============ */}
            <div className="od-main">
              {/* 1 Category */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="1"
                  title="What are you donating?"
                  subtitle="Pick the category that fits your item best."
                  done={stepsDone.item}
                />

                <div role="radiogroup" aria-label="Item category" className="od-cats">
                  {ITEM_TYPES.map((t) => {
                    const active = itemName === t.label;

                    return (
                      <motion.button
                        key={t.label}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={loading}
                        onClick={() => setItemName(t.label)}
                        whileHover={reduceMotion || loading ? undefined : { y: -3 }}
                        whileTap={reduceMotion || loading ? undefined : { scale: 0.96 }}
                        className={`od-cat ${active ? "active" : ""}`}
                      >
                        {active && (
                          <motion.span
                            className="od-cat-tick"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: "spring", stiffness: 400, damping: 18 }}
                          >
                            <Check size={12} strokeWidth={3.5} />
                          </motion.span>
                        )}
                        <span className="od-cat-emoji">{t.icon}</span>
                        <span className="od-cat-name">{t.label}</span>
                      </motion.button>
                    );
                  })}
                </div>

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
                      <div style={{ marginTop: 22 }}>
                        <FormField label="Describe the item" required>
                          <IconInput icon={Package}>
                            <input
                              className="od-input"
                              placeholder="What are you donating?"
                              value={customItem}
                              onChange={(e) => setCustomItem(e.target.value)}
                              disabled={loading}
                              autoFocus
                            />
                          </IconInput>
                        </FormField>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Panel>

              {/* 2 Quantity and pricing */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="2"
                  title="Quantity and pricing"
                  subtitle="How many items, and is it free or paid?"
                  done={stepsDone.details}
                />

                <FormField label="Quantity" required>
                  <div className="od-stepper" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="od-step-btn"
                      aria-label="Decrease quantity"
                      disabled={loading}
                      onClick={() => setQuantity((q) => Math.max(1, Number(q) - 1))}
                    >
                      <Minus size={18} />
                    </button>

                    <div className="od-step-val" aria-live="polite">
                      <motion.span
                        key={qty}
                        initial={reduceMotion ? false : { y: -8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.2 }}
                      >
                        {qty} {qty === 1 ? "item" : "items"}
                      </motion.span>
                    </div>

                    <button
                      type="button"
                      className="od-step-btn"
                      aria-label="Increase quantity"
                      disabled={loading}
                      onClick={() => setQuantity((q) => Number(q) + 1)}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </FormField>

                <div style={{ marginTop: 22 }}>
                  <span className="od-label">Pricing</span>
                  <div className="od-toggle" role="radiogroup" aria-label="Pricing" style={{ marginTop: 8 }}>
                    <motion.button
                      type="button"
                      role="radio"
                      aria-checked={priceType === "free"}
                      disabled={loading}
                      onClick={() => setPriceType("free")}
                      whileTap={reduceMotion || loading ? undefined : { scale: 0.97 }}
                      className={`od-opt ${priceType === "free" ? "free" : ""}`}
                    >
                      <Gift size={18} /> Free
                    </motion.button>

                    <motion.button
                      type="button"
                      role="radio"
                      aria-checked={priceType === "paid"}
                      disabled={loading}
                      onClick={() => setPriceType("paid")}
                      whileTap={reduceMotion || loading ? undefined : { scale: 0.97 }}
                      className={`od-opt ${priceType === "paid" ? "paid" : ""}`}
                    >
                      <Wallet size={18} /> Paid
                    </motion.button>
                  </div>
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
                      <div style={{ marginTop: 20 }}>
                        <FormField label="Amount (INR)" required>
                          <IconInput icon={IndianRupee}>
                            <input
                              className="od-input od-input-big"
                              type="number"
                              min="1"
                              placeholder="Amount ₹"
                              value={priceAmount}
                              onChange={(e) => setPriceAmount(e.target.value)}
                              disabled={loading}
                            />
                          </IconInput>
                        </FormField>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Panel>

              {/* 3 Pickup */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="3"
                  title="Pickup location"
                  subtitle="Enter the address, or use your current location."
                  done={stepsDone.pickup}
                />

                <FormField label="Pickup address" required>
                  <div className="od-loc-row">
                    <div className="od-field" style={{ flex: 1, minWidth: 0 }}>
                      <MapPin size={17} />
                      <input
                        className="od-input"
                        placeholder="Enter address or use GPS"
                        value={pickupLocation}
                        onChange={(e) => { setPickupLocation(e.target.value); setPickupCoords(null); }}
                        disabled={loading}
                      />
                    </div>

                    <button
                      type="button"
                      className="od-btn od-btn-lime"
                      onClick={getCurrentLocation}
                      disabled={locLoading || loading}
                    >
                      {locLoading ? <LoaderCircle size={17} className="od-spin" /> : <Navigation size={17} />}
                      {locLoading ? "Locating..." : "Use GPS"}
                    </button>
                  </div>
                </FormField>

                <p className="od-secure-note">
                  <ShieldCheck size={15} />
                  Your address is only used so a rider can find and collect your donation.
                </p>
              </Panel>

              {/* 4 Destination */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="4"
                  title="Where should it go?"
                  subtitle="Let the rider choose, or pick an orphanage or home yourself."
                  optional
                />
                <DestinationPicker origin={pickupCoords} value={destination} onChange={setDestination} disabled={loading} />
              </Panel>

              {/* 5 Remarks */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="5"
                  title="Remarks"
                  subtitle="Share the condition, extra details or any notes for the rider."
                  optional
                />

                <FormField label="Notes">
                  <textarea
                    className="od-input od-input-plain od-textarea"
                    style={{ marginTop: 8 }}
                    rows={4}
                    placeholder="Condition, quantity details, or any notes..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    disabled={loading}
                  />
                </FormField>

                <div className="od-ideas">
                  <span className="od-ideas-label">
                    <Sparkles size={14} /> Quick add
                  </span>
                  {REMARK_IDEAS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      disabled={loading}
                      className="od-chip"
                      onClick={() => setRemarks((r) => (r.trim() ? `${r.trim()} ${idea}` : idea))}
                    >
                      {idea.replace(/\.$/, "")}
                    </button>
                  ))}
                </div>
              </Panel>
            </div>

            {/* ============ SUMMARY COLUMN ============ */}
            <aside className="od-side">
              <motion.div className="od-glass od-summary" {...item(5)}>
                <div className="od-preview">
                  <div className="od-preview-top">
                    <span className="od-preview-gift">
                      <Package size={22} />
                    </span>
                    <span className="od-chip-static">Donation preview</span>
                  </div>

                  <motion.div
                    key={itemName || "none"}
                    className="od-preview-emoji"
                    aria-hidden="true"
                    initial={reduceMotion ? false : { scale: 0.5, rotate: -14, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 280, damping: 16 }}
                  >
                    {selected?.icon || "🎁"}
                  </motion.div>

                  <h3 className="od-preview-title">{finalItemName || "Choose a category"}</h3>
                  <p className="od-preview-text">
                    {remarks.trim()
                      ? remarks.trim().slice(0, 120) + (remarks.trim().length > 120 ? "…" : "")
                      : "Something you no longer need can mean the world to someone else."}
                  </p>
                </div>

                <div className="od-summary-body">
                  <div className="od-progress">
                    <div className="od-progress-row">
                      <span>{readyToSubmit ? "Ready to donate" : `${completed} of 3 steps complete`}</span>
                      <span>{Math.round(progress)}%</span>
                    </div>
                    <div className="od-bar" aria-hidden="true">
                      <motion.div
                        className="od-bar-fill"
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>

                  <dl className="od-rows">
                    {[
                      ["Item", finalItemName || "Not selected"],
                      ["Quantity", `${qty} ${qty === 1 ? "item" : "items"}`],
                      ["Pricing", priceType === "paid" ? `₹${Number(priceAmount || 0).toLocaleString("en-IN")}` : "Free"],
                      ["Pickup", pickupLocation || "Not added"],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd title={String(value)}>{value}</dd>
                      </div>
                    ))}
                  </dl>

                  <button
                    type="submit"
                    disabled={loading}
                    className={`od-btn od-btn-primary od-cta ${readyToSubmit && !loading ? "ready" : ""}`}
                  >
                    {ctaContent}
                  </button>

                  <div className="od-secure">
                    <ShieldCheck size={15} />
                    Your pickup code appears in the app
                  </div>
                </div>
              </motion.div>

              <motion.div className="od-glass od-next" {...item(6)}>
                <div className="od-next-head">
                  <span className="od-next-icon">
                    <Truck size={20} />
                  </span>
                  <h3 className="od-h3">What happens next</h3>
                </div>

                <ol className="od-timeline">
                  {NEXT_STEPS.map((text, index) => (
                    <motion.li
                      key={text}
                      initial={reduceMotion ? false : { opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.08 }}
                    >
                      <span className="od-timeline-dot">{index + 1}</span>
                      <span>{text}</span>
                    </motion.li>
                  ))}
                </ol>
              </motion.div>
            </aside>
          </div>

          {/* Bottom action bar */}
          <motion.div
            className="od-glass od-bottom"
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="od-fine">
              <StickyNote size={14} />
              After you submit, your pickup code appears in the app. We'll email you a thank-you with a photo once it's delivered.
            </p>

            <button type="submit" disabled={loading} className="od-btn od-btn-primary od-cta-wide">
              {ctaContent}
            </button>
          </motion.div>
        </form>

        <footer className="od-footer">© {new Date().getFullYear()} DWJD. Made with care.</footer>
      </div>

      {/* LOADING OVERLAY */}
      <AnimatePresence>
        {loading && (
          <motion.div
            className="od-overlay"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className="od-glass od-overlay-card"
              initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", damping: 24, stiffness: 280 }}
            >
              <div className="od-plate">
                <span className="od-plate-ring" />
                <span className="od-plate-icon" aria-hidden="true">{selected?.icon || "📦"}</span>
              </div>
              <div className="od-overlay-text">Creating your request</div>
              <div className="od-overlay-sub">Almost there 🌱</div>
              <div className="od-dots" aria-hidden="true">
                <span /><span /><span />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Styles: transparent root so the Afterlogin gradient, orbs and grain */
/* show through. Same width, padding and spacing as the money page.    */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.od-root{position:relative;width:100%;padding:38px 16px 100px;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif;overflow-x:clip}
.od-root *,.od-root *::before,.od-root *::after{box-sizing:border-box}
.od-root button{font-family:inherit}
.od-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.od-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.od-glass{background:#141414}}

.od-spin{animation:odSpin .8s linear infinite}
@keyframes odSpin{to{transform:rotate(360deg)}}

/* Hero */
.od-back{margin-bottom:22px}
.od-hero{text-align:center;max-width:780px;margin:0 auto 34px}
.od-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 20px;color:#ffffff;
  background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.od-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.od-title{font-size:clamp(32px,5.6vw,58px);line-height:1.08;margin:0 0 14px;font-weight:800;letter-spacing:-.03em}
.od-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.od-lead{margin:0 auto 26px;max-width:560px;color:#a3a3a3;font-size:15px;line-height:1.75}

/* Steps */
.od-steps{display:flex;align-items:flex-start;margin:0 auto;padding:0;list-style:none;max-width:460px}
.od-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.od-step:not(:last-child)::after{content:"";position:absolute;top:14px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;border-radius:2px;background:#1a1a1a;transition:background .4s}
.od-step.done:not(:last-child)::after{background:#16a34a}
.od-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.od-step.done .od-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.od-step .l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.od-step.done .l{color:#f5f5f5}

/* Banner */
.od-banner{display:flex;align-items:flex-start;gap:12px;margin-bottom:18px;padding:14px 16px;border-radius:18px;border:1px solid;font-size:14px;line-height:1.65;
  -webkit-backdrop-filter:none;backdrop-filter:none;overflow:hidden}
.od-banner.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}
.od-banner-icon{margin-top:2px;flex-shrink:0}
.od-banner-body{flex:1;min-width:0}
.od-banner-x{border:0;background:none;color:inherit;opacity:.6;padding:4px;border-radius:8px;cursor:pointer;transition:opacity .2s,background .2s}
.od-banner-x:hover{opacity:1;background:#1a1a1a}

/* Layout */
.od-layout{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:26px;align-items:start}
.od-main{display:flex;flex-direction:column;gap:22px;min-width:0}
.od-panel{position:relative;border-radius:28px;padding:clamp(20px,3.6vw,34px)}
.od-panel::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.od-panel>*{position:relative}

.od-heading{display:flex;align-items:flex-start;gap:16px;margin-bottom:24px}
.od-num{display:grid;place-items:center;width:44px;height:44px;flex-shrink:0;border-radius:15px;font-size:15px;font-weight:800;color:#d4d4d4;
  background:#1a1a1a;border:1px solid #262626;transition:all .35s}
.od-num.done{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 0 22px rgba(34,197,94,0.22)}
.od-heading-text{flex:1;min-width:0}
.od-heading-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.od-h2{margin:0;font-size:clamp(20px,2.6vw,26px);font-weight:800;letter-spacing:-.02em}
.od-h3{margin:0;font-size:18px;font-weight:800}
.od-tag{padding:3px 10px;border-radius:99px;font-size:11px;font-weight:700;color:#a3a3a3;border:1px solid #262626}
.od-sub{margin:6px 0 0;color:#a3a3a3;font-size:14px;line-height:1.6}

/* Fields */
.od-label{display:block;min-width:0;font-size:13px;font-weight:700;color:#d4d4d4}
.od-label-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.od-req{margin-left:3px;color:#4ade80}
.od-hint-inline{font-size:12px;font-weight:400;color:#737373}
.od-field{position:relative}
.od-field>svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#737373;transition:color .25s;pointer-events:none}
.od-field:focus-within>svg{color:#4ade80}
.od-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;color-scheme:dark;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.od-input::placeholder{color:#737373}
.od-input:hover:not(:disabled){border-color:#262626}
.od-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.od-input:disabled{opacity:.55;cursor:not-allowed}
.od-input-plain{padding-left:14px}
.od-input-big{font-size:18px;font-weight:800}
.od-textarea{resize:none;line-height:1.6}

/* Categories */
.od-cats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.od-cat{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:96px;padding:12px 8px;border-radius:18px;text-align:center;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s}
.od-cat:hover:not(:disabled){background:#1a1a1a;border-color:#262626}
.od-cat:disabled{opacity:.6;cursor:not-allowed}
.od-cat.active{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35);box-shadow:0 0 0 4px rgba(34,197,94,0.04),0 16px 36px -16px rgba(34,197,94,0.24)}
.od-cat-emoji{font-size:28px;line-height:1}
.od-cat-name{font-size:12px;font-weight:700;line-height:1.3}
.od-cat-tick{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;color:#ffffff;background:#16a34a;box-shadow:0 0 12px rgba(34,197,94,0.24)}

/* Stepper */
.od-stepper{display:flex;align-items:center;overflow:hidden;border-radius:16px;background:#141414;border:1px solid #262626}
.od-step-btn{display:grid;place-items:center;width:56px;height:56px;flex-shrink:0;border:0;background:transparent;color:#d4d4d4;cursor:pointer;transition:background .2s,color .2s}
.od-step-btn:hover:not(:disabled){background:rgba(34,197,94,.10);color:#4ade80}
.od-step-btn:active:not(:disabled){background:rgba(34,197,94,.16)}
.od-step-btn:disabled{opacity:.5;cursor:not-allowed}
.od-step-btn:focus-visible{outline:none;box-shadow:inset 0 0 0 3px rgba(34,197,94,0.16)}
.od-step-val{flex:1;display:grid;place-items:center;height:56px;font-size:17px;font-weight:800;border-left:1px solid #222222;border-right:1px solid #222222}

/* Pricing toggle */
.od-toggle{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.od-opt{display:flex;align-items:center;justify-content:center;gap:9px;padding:16px;border-radius:16px;font-size:14px;font-weight:800;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s}
.od-opt:hover:not(:disabled){background:#1a1a1a;border-color:#262626}
.od-opt:disabled{opacity:.6;cursor:not-allowed}
.od-opt.free{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 14px 30px -12px rgba(34,197,94,0.24)}
.od-opt.paid{color:#fbbf24;background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.35);box-shadow:0 0 0 4px rgba(217,119,6,0.03)}
.od-opt:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}

/* Location */
.od-loc-row{display:flex;gap:10px;align-items:stretch}
.od-secure-note{display:flex;align-items:flex-start;gap:8px;margin:18px 0 0;font-size:12px;line-height:1.7;color:#4ade80}
.od-secure-note svg{flex-shrink:0;margin-top:3px}

/* Chips */
.od-ideas{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px}
.od-ideas-label{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#4ade80}
.od-chip{border-radius:99px;padding:8px 13px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;background:#141414;border:1px solid #262626;transition:background .25s,transform .15s}
.od-chip:hover:not(:disabled){background:#1a1a1a}
.od-chip:active:not(:disabled){transform:scale(.97)}
.od-chip:disabled{opacity:.5;cursor:not-allowed}
.od-chip:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.od-chip-static{padding:5px 11px;border-radius:99px;font-size:11px;font-weight:700;color:#d4d4d4;background:#1a1a1a;border:1px solid #262626}

/* Summary */
.od-side{display:flex;flex-direction:column;gap:18px;position:sticky;top:118px;min-width:0}
.od-summary{overflow:hidden;border-radius:28px;border-color:rgba(34,197,94,.35)}
.od-preview{position:relative;padding:24px 24px 26px;overflow:hidden;background:#141414}
.od-preview-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
.od-preview-gift{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:#4ade80;background:#1a1a1a;border:1px solid #262626}
.od-preview-emoji{margin-bottom:10px;font-size:52px;line-height:1}
.od-preview-title{margin:0;font-size:24px;font-weight:800;letter-spacing:-.02em;line-height:1.2;overflow-wrap:anywhere}
.od-preview-text{margin:8px 0 0;color:#d4d4d4;font-size:14px;line-height:1.65;overflow-wrap:anywhere}
.od-summary-body{padding:22px 24px;border-top:1px solid #222222;background:rgba(0,0,0,.65)}
.od-progress{margin-bottom:20px}
.od-progress-row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:12px;font-weight:600;color:#d4d4d4}
.od-bar{height:7px;border-radius:99px;background:#1a1a1a;overflow:hidden}
.od-bar-fill{height:100%;border-radius:99px;background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.od-rows{margin:0;display:grid;gap:12px;font-size:14px}
.od-rows>div{display:flex;align-items:center;justify-content:space-between;gap:14px}
.od-rows dt{margin:0;color:#a3a3a3}
.od-rows dd{margin:0;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
.od-cta{width:100%;margin-top:22px;padding:17px;font-size:15px}
.od-cta.ready{animation:odReady 1.8s ease-out infinite}
@keyframes odReady{0%{box-shadow:0 14px 34px -10px rgba(22,163,74,0.16),0 0 0 0 rgba(22,163,74,0.15)}100%{box-shadow:0 14px 34px -10px rgba(22,163,74,0.16),0 0 0 14px rgba(22,163,74,0)}}
.od-secure{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;font-size:12px;color:#a3a3a3}
.od-secure svg{color:#4ade80}

/* Next steps */
.od-next{padding:24px;border-radius:26px}
.od-next-head{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.od-next-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.od-timeline{position:relative;margin:0;padding:0;list-style:none;display:grid;gap:16px}
.od-timeline::before{content:"";position:absolute;left:13px;top:12px;bottom:12px;width:2px;border-radius:2px;background:#262626}
.od-timeline li{position:relative;display:flex;align-items:center;gap:14px;font-size:14px;color:#d4d4d4}
.od-timeline-dot{position:relative;z-index:1;display:grid;place-items:center;width:28px;height:28px;flex-shrink:0;border-radius:50%;font-size:12px;font-weight:800;color:#4ade80;background:#141414;border:1px solid rgba(34,197,94,.35)}

/* Bottom bar */
.od-bottom{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:26px;padding:22px 26px;border-radius:26px}
.od-fine{display:flex;align-items:flex-start;gap:8px;margin:0;font-size:12px;line-height:1.7;color:#a3a3a3}
.od-fine svg{flex-shrink:0;margin-top:3px;color:#4ade80}
.od-cta-wide{flex-shrink:0;padding:16px 30px;font-size:15px}
.od-footer{margin-top:40px;text-align:center;font-size:12px;color:#737373}

/* Buttons */
.od-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:9px;border:0;border-radius:14px;
  padding:13px 18px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;white-space:nowrap;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.od-btn:active:not(:disabled){transform:scale(.98)}
.od-btn:disabled{opacity:.55;cursor:not-allowed}
.od-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.od-btn-sm{padding:10px 14px;font-size:13px}
.od-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.od-btn-glass:hover:not(:disabled){background:#222222}
.od-btn-lime{color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.od-btn-lime:hover:not(:disabled){background:rgba(34,197,94,.10)}
.od-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.od-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.od-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.od-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}

/* Loading overlay */
.od-overlay{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.65);
  -webkit-backdrop-filter:none;backdrop-filter:none}
.od-overlay-card{display:flex;flex-direction:column;align-items:center;width:100%;max-width:340px;padding:34px 28px;border-radius:28px;text-align:center}
.od-plate{position:relative;display:grid;place-items:center;width:96px;height:96px;margin-bottom:22px}
.od-plate-ring{position:absolute;inset:0;border-radius:50%;background:#16a34a;
  -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));
  animation:odSpin 1s linear infinite}
.od-plate-icon{font-size:38px;animation:odPop 1.6s ease-in-out infinite}
@keyframes odPop{0%,100%{transform:scale(1);opacity:.85}50%{transform:scale(1.15);opacity:1}}
.od-overlay-text{font-size:18px;font-weight:800;margin-bottom:6px}
.od-overlay-sub{font-size:13px;color:#a3a3a3}
.od-dots{display:flex;gap:6px;margin-top:18px}
.od-dots span{width:7px;height:7px;border-radius:50%;background:#16a34a;animation:odDot 1.4s ease-in-out infinite}
.od-dots span:nth-child(2){animation-delay:.2s}
.od-dots span:nth-child(3){animation-delay:.4s}
@keyframes odDot{0%,100%{opacity:.25;transform:scale(.8)}50%{opacity:1;transform:scale(1.25)}}

@media (max-width:1020px){
  .od-layout{grid-template-columns:1fr}
  .od-side{position:static}
}
@media (max-width:760px){
  .od-cats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .od-bottom{flex-direction:column-reverse;align-items:stretch}
  .od-cta-wide{width:100%}
}
@media (max-width:560px){
  .od-root{padding:26px 11px 80px}
  .od-heading{gap:12px}
  .od-loc-row{flex-direction:column}
  .od-summary-body,.od-preview{padding-left:18px;padding-right:18px}
}
@media (prefers-reduced-motion:reduce){
  .od-root *,.od-root *::before,.od-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;