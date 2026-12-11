import { BASE_URL, authHeaders } from "../../../api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import Home from "./../Home"; // promotions / partner campaigns (adjust the path if yours differs)



/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */
const ROLE_STYLE = {
  admin: { color: "#fbbf24", rgb: "180,83,9", label: "Admin" },
  rider: { color: "#38bdf8", rgb: "3,105,161", label: "Rider" },
  user: { color: "#4ade80", rgb: "21,128,61", label: "Member" },
};

const QUICK_ACTIONS = {
  user: [
    { icon: "▤", label: "My Requests", desc: "Track your donations", path: "/afterlogin/donate/request", color: "#4ade80", rgb: "21,128,61" },
    { icon: "♧", label: "Donate Food", desc: "Share a meal today", path: "/afterlogin/donate", color: "#4ade80", rgb: "21,128,61" },
    { icon: "✎", label: "Edit Profile", desc: "Update your details", path: "/afterlogin/profile/edit", color: "#2dd4bf", rgb: "15,118,110" },
  ],
  rider: [
    { icon: "▣", label: "Available Pickups", desc: "Find pickup requests", path: "/afterlogin/pickup/requests", color: "#4ade80", rgb: "21,128,61" },
    { icon: "↗", label: "My Deliveries", desc: "Manage deliveries", path: "/afterlogin/pickup/my-rides", color: "#4ade80", rgb: "21,128,61" },
    { icon: "✎", label: "Edit Profile", desc: "Update your details", path: "/afterlogin/profile/edit", color: "#2dd4bf", rgb: "15,118,110" },
  ],
  admin: [
    { icon: "◫", label: "Overall Statistics", desc: "Platform metrics", path: "/afterlogin/overall", color: "#4ade80", rgb: "21,128,61" },
    { icon: "✦", label: "Promotions", desc: "Manage campaigns", path: "/afterlogin/promotions", color: "#4ade80", rgb: "21,128,61" },
    { icon: "✎", label: "Edit Profile", desc: "Update your details", path: "/afterlogin/profile/edit", color: "#2dd4bf", rgb: "15,118,110" },
  ],
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function getInitials(first, last) {
  return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase() || "U";
}

function getStoredUser() {
  try {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  } catch (error) {
    console.error("Unable to read stored user:", error);
    return null;
  }
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(date);
}

/* ------------------------------------------------------------------ */
/* Completeness ring                                                   */
/* ------------------------------------------------------------------ */
function Ring({ percent, reduceMotion }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="mp-ring">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <defs>
          <linearGradient id="mpRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#15803d" />
            <stop offset="100%" stopColor="#15803d" />
          </linearGradient>
        </defs>
        <circle cx="55" cy="55" r={r} fill="none" stroke="#94a3b8" strokeWidth="8" />
        <motion.circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke="url(#mpRingGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduceMotion ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - percent / 100) }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="mp-ring-num">{percent}%</span>
    </div>
  );
}

/* Quick action tile with tilt + spotlight */
function ActionTile({ action, index, onOpen, reduceMotion }) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const sx = useSpring(rx, { stiffness: 220, damping: 20 });
  const sy = useSpring(ry, { stiffness: 220, damping: 20 });
  const rotateX = useTransform(sx, (n) => `${n}deg`);
  const rotateY = useTransform(sy, (n) => `${n}deg`);

  const onMove = (event) => {
    if (reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    event.currentTarget.style.setProperty("--mx", `${px * 100}%`);
    event.currentTarget.style.setProperty("--my", `${py * 100}%`);
    ry.set((px - 0.5) * 10);
    rx.set((0.5 - py) * 10);
  };
  const onLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <motion.button
      type="button"
      className="mp-glass mp-tile"
      style={{ "--accent": action.color, "--accent-rgb": action.rgb, rotateX, rotateY, transformPerspective: 900 }}
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.4 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={onOpen}
    >
      <span className="mp-spot" />
      <span className="mp-tile-icon">{action.icon}</span>
      <span className="mp-tile-label">{action.label}</span>
      <span className="mp-tile-desc">{action.desc}</span>
      <span className="mp-tile-arrow">→</span>
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function MyProfile() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [phoneHidden, setPhoneHidden] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const hasUser = useRef(false);

  const storedUser = getStoredUser();
  const email = storedUser?.email;

  const showToast = useCallback((text) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  /* silent = refresh in the background without replacing the page with a loader */
  const fetchUser = useCallback(
    async (silent = false) => {
      if (!email) {
        setPageError("User session not found. Please log in again.");
        setLoading(false);
        return;
      }

      try {
        if (!silent || !hasUser.current) setLoading(true);
        setPageError("");

        const response = await fetch(`${BASE_URL}/get-user-by-email`, {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ email }),
        });

        const data = await response.json();

        if (!response.ok || data.status !== "success" || !data.user) {
          throw new Error(data.message || "Unable to retrieve your profile.");
        }

        setUser(data.user);
        hasUser.current = true;
        setImageFailed(false);

        // Keep local user details synchronized without removing other fields.
        try {
          const currentStoredUser = getStoredUser() || {};
          localStorage.setItem("user", JSON.stringify({ ...currentStoredUser, ...data.user }));
        } catch (storageError) {
          console.warn("Unable to synchronize local profile:", storageError);
        }
      } catch (error) {
        console.error("Fetch profile error:", error);
        if (!hasUser.current) {
          setPageError(error.message || "Unable to load your profile. Please try again.");
        }
      } finally {
        setLoading(false);
      }
    },
    [email]
  );

  useEffect(() => {
    fetchUser(false);
  }, [fetchUser]);

  // Close the full-size photo viewer with Escape, like a lightbox.
  useEffect(() => {
    if (!imageViewerOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setImageViewerOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [imageViewerOpen]);

  // Refresh profile quietly when the user returns to this browser tab.
  useEffect(() => {
    const refresh = () => fetchUser(true);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchUser]);

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`);
    } catch {
      showToast("Couldn't copy on this browser");
    }
  };

  const role = user?.user_type || "user";
  const roleStyle = ROLE_STYLE[role] || ROLE_STYLE.user;

  const hasProfileImage = typeof user?.profile_image === "string" && user.profile_image.trim().length > 0;
  const showProfileImage = hasProfileImage && !imageFailed;
  const initials = getInitials(user?.first_name, user?.last_name);
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || "DWJD Member";
  const memberSince = formatDate(user?.createdAt || user?.created_at);

  const checklist = useMemo(
    () => [
      { label: "First name", done: Boolean(user?.first_name) },
      { label: "Last name", done: Boolean(user?.last_name) },
      { label: "Email address", done: Boolean(user?.email) },
      { label: "Phone number", done: Boolean(user?.phone) },
      { label: "Profile photo", done: hasProfileImage },
    ],
    [user, hasProfileImage]
  );
  const percent = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  const maskedPhone = user?.phone ? `•••• ••• ${String(user.phone).slice(-4)}` : "";

  const fields = [
    { icon: "👤", label: "First name", value: user?.first_name },
    { icon: "👤", label: "Last name", value: user?.last_name },
    { icon: "✉️", label: "Email", value: user?.email, copy: true },
    { icon: "📱", label: "Phone", value: user?.phone, copy: true, mask: true },
  ];

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  /* ---------------- Loading ---------------- */
  if (loading) {
    return (
      <>
        <style>{CSS}</style>
        <div className="mp-center">
          <div className="mp-glass mp-loadcard" role="status">
            <div className="mp-load-ring">
              <motion.span
                className="mp-load-orbit"
                animate={reduceMotion ? undefined : { rotate: 360 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
              />
              <span className="mp-load-emoji">🌱</span>
            </div>
            <motion.p
              className="mp-eyebrow"
              style={{ margin: 0 }}
              animate={reduceMotion ? undefined : { opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.8, repeat: Infinity }}
            >
              Loading your impact…
            </motion.p>
          </div>
        </div>
      </>
    );
  }

  /* ---------------- Error ---------------- */
  if (!user) {
    return (
      <>
        <style>{CSS}</style>
        <div className="mp-center">
          <div className="mp-glass mp-errorcard" role="alert">
            <span className="mp-error-icon">⚠️</span>
            <h2>Unable to load profile</h2>
            <p>{pageError || "Something went wrong while loading your profile."}</p>
            <div className="mp-actions" style={{ justifyContent: "center" }}>
              <button type="button" className="mp-btn mp-btn-primary" onClick={() => fetchUser(false)}>
                Try again
              </button>
              <button type="button" className="mp-btn mp-btn-glass" onClick={() => navigate("/login")}>
                Back to login
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  const actions = QUICK_ACTIONS[role] || QUICK_ACTIONS.user;

  return (
    <>
      <style>{CSS}</style>

      <div className="mp-root">
        <div className="mp-wrap">
          {/* HERO CARD */}
          <motion.section
            className="mp-glass mp-hero"
            style={{ "--accent": roleStyle.color, "--accent-rgb": roleStyle.rgb }}
            initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mp-hero-glow" aria-hidden="true" />

            <div className="mp-avatar-wrap">
              <button
                type="button"
                className={`mp-avatar ${showProfileImage ? "has" : ""}`}
                onClick={() => showProfileImage && setImageViewerOpen(true)}
                disabled={!showProfileImage}
                aria-label={showProfileImage ? "View profile photo full size" : "No profile photo available"}
                title={showProfileImage ? "Tap to view photo" : undefined}
              >
                <span className="mp-avatar-in">
                  {showProfileImage ? (
                    <img
                      key={user.profile_image}
                      src={user.profile_image}
                      alt={`${user.first_name || "User"} profile`}
                      referrerPolicy="no-referrer"
                      onError={(event) => {
                        console.error("Profile photo failed to load:", event.currentTarget.src);
                        setImageFailed(true);
                      }}
                    />
                  ) : (
                    <span className="mp-initials">{initials}</span>
                  )}
                </span>
              </button>
              <span className="mp-online" aria-hidden="true" />
            </div>

            <div className="mp-identity">
              <motion.p className="mp-eyebrow" {...item(0)}>
                {greeting()}
                {user.first_name ? `, ${user.first_name}` : ""}
              </motion.p>
              <motion.h1 className="mp-name" {...item(1)}>
                {fullName}
              </motion.h1>
              <motion.div className="mp-badges" {...item(2)}>
                <span className="mp-role">
                  <i /> {roleStyle.label}
                </span>
                {memberSince && <span className="mp-chip">Member since {memberSince}</span>}
              </motion.div>
              <motion.p className="mp-tagline" {...item(3)}>
                Don't Waste. Just Donate. 💚
              </motion.p>
            </div>

            <motion.div className="mp-hero-actions" {...item(4)}>
              <motion.button
                type="button"
                className="mp-btn mp-btn-primary"
                whileHover={reduceMotion ? undefined : { y: -3 }}
                whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                onClick={() => navigate("/afterlogin/profile/edit")}
              >
                Edit profile ✏️
              </motion.button>
              {showProfileImage && (
                <button type="button" className="mp-btn mp-btn-glass" onClick={() => setImageViewerOpen(true)}>
                  View photo
                </button>
              )}
            </motion.div>
          </motion.section>

          {/* DETAILS + COMPLETENESS */}
          <div className="mp-two">
            <motion.section className="mp-glass mp-card" {...item(5)}>
              <p className="mp-eyebrow">Account</p>
              <h2 className="mp-h2">Your details</h2>

              <div className="mp-fields">
                {fields.map((field, index) => {
                  const empty = !field.value;
                  const display = field.mask && phoneHidden && !empty ? maskedPhone : field.value;
                  return (
                    <motion.div
                      key={field.label}
                      className="mp-field"
                      initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + index * 0.07 }}
                    >
                      <span className="mp-field-icon" aria-hidden>{field.icon}</span>
                      <div className="mp-field-content">
                        <span className="mp-label">{field.label}</span>
                        <span className={`mp-field-value ${empty ? "empty" : ""}`}>{display || "Not added yet"}</span>
                      </div>

                      <div className="mp-field-actions">
                        {field.mask && !empty && (
                          <button
                            type="button"
                            className="mp-mini"
                            onClick={() => setPhoneHidden((v) => !v)}
                            aria-pressed={phoneHidden}
                            aria-label={phoneHidden ? "Show phone number" : "Hide phone number"}
                          >
                            {phoneHidden ? "Show" : "Hide"}
                          </button>
                        )}
                        {field.copy && !empty && (
                          <button type="button" className="mp-mini" onClick={() => copy(field.value, field.label)}>
                            Copy
                          </button>
                        )}
                        {empty && (
                          <button type="button" className="mp-mini" onClick={() => navigate("/afterlogin/profile/edit")}>
                            Add
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>

            <motion.section className="mp-glass mp-card" {...item(6)}>
              <p className="mp-eyebrow">Profile strength</p>
              <h2 className="mp-h2">{percent === 100 ? "All set!" : "Complete your profile"}</h2>

              <div className="mp-strength">
                <Ring percent={percent} reduceMotion={reduceMotion} />
                <ul className="mp-checklist">
                  {checklist.map((c) => (
                    <li key={c.label} className={c.done ? "done" : ""}>
                      <span className="mp-tick" aria-hidden>
                        {c.done ? (
                          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="m5 12 5 5 9-10" />
                          </svg>
                        ) : (
                          ""
                        )}
                      </span>
                      {c.label}
                    </li>
                  ))}
                </ul>
              </div>

              <AnimatePresence>
                {percent < 100 && (
                  <motion.div
                    className="mp-msg info"
                    role="status"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    A complete profile helps riders and partners reach you.{" "}
                    <button type="button" className="mp-inline" onClick={() => navigate("/afterlogin/profile/edit")}>
                      Finish it now →
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          </div>

          {/* QUICK ACTIONS */}
          <section aria-label="Quick actions">
            <motion.div style={{ marginBottom: 14 }} {...item(7)}>
              <p className="mp-eyebrow">Shortcuts</p>
              <h2 className="mp-h2" style={{ margin: 0 }}>Jump back in</h2>
            </motion.div>
            <div className="mp-tiles">
              {actions.map((action, i) => (
                <ActionTile
                  key={action.path}
                  action={action}
                  index={i}
                  reduceMotion={reduceMotion}
                  onOpen={() => navigate(action.path)}
                />
              ))}
            </div>
          </section>

          <p className="mp-footer">Every profile here represents a real-world impact 🌍</p>

          {/* PROMOTIONS */}
          <div className="mp-divider">
            <div className="mp-divider-line" />
            <span className="mp-divider-label">Sponsorships &amp; Partners</span>
            <div className="mp-divider-line" />
          </div>

          <Home />
        </div>

        {/* PHOTO VIEWER */}
        <AnimatePresence>
          {imageViewerOpen && showProfileImage && (
            <motion.div
              className="mp-viewer"
              role="dialog"
              aria-modal="true"
              aria-label="Full-size profile photo"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setImageViewerOpen(false)}
            >
              <motion.div
                className="mp-glass mp-viewer-content"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.9, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                onClick={(event) => event.stopPropagation()}
              >
                <button type="button" className="mp-x" onClick={() => setImageViewerOpen(false)} aria-label="Close photo viewer">
                  ×
                </button>
                <img
                  className="mp-viewer-image"
                  src={user.profile_image}
                  alt={`${fullName} profile photo`}
                  referrerPolicy="no-referrer"
                  onError={() => setImageViewerOpen(false)}
                />
                <p className="mp-viewer-caption">{fullName}</p>
                <span className="mp-viewer-hint">Click outside or press Esc to close</span>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TOAST */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast}
              role="status"
              className="mp-toast"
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

.mp-root,.mp-center{position:relative;width:100%;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif}
.mp-root{padding:38px 16px 100px}
.mp-center{display:grid;place-items:center;min-height:calc(100vh - 112px);padding:24px 16px}
.mp-root *,.mp-root *::before,.mp-root *::after,.mp-center *,.mp-center *::before,.mp-center *::after{box-sizing:border-box}
.mp-root button,.mp-center button{font-family:inherit}
.mp-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto;display:flex;flex-direction:column;gap:22px}

.mp-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.mp-glass{background:#141414}}

.mp-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 8px}
.mp-h2{font-size:clamp(22px,3.2vw,30px);line-height:1.15;margin:0 0 16px;font-weight:800;letter-spacing:-.02em}
.mp-label{color:#a3a3a3;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}

/* Buttons */
.mp-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:13px 18px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s}
.mp-btn:active{transform:scale(.98)}
.mp-btn:focus-visible,.mp-avatar:focus-visible,.mp-mini:focus-visible,.mp-tile:focus-visible,.mp-x:focus-visible,.mp-inline:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.mp-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.mp-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.mp-btn-primary:hover::after{transform:translateX(120%)}
.mp-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.mp-btn-glass:hover{background:#222222}
.mp-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}

/* Hero */
.mp-hero{position:relative;display:flex;align-items:center;gap:28px;flex-wrap:wrap;padding:clamp(22px,4vw,38px);border-radius:30px;overflow:hidden}
.mp-hero::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.mp-hero-glow{display:none;position:absolute;width:320px;height:320px;right:-90px;top:-130px;border-radius:50%;background:rgba(var(--accent-rgb),.22);filter:blur(60px);pointer-events:none}
.mp-avatar-wrap{position:relative;flex-shrink:0}
.mp-avatar{position:relative;display:grid;place-items:center;width:132px;height:132px;padding:4px;border:0;border-radius:50%;cursor:default;color:inherit;
  background:#222222}
.mp-avatar.has{cursor:zoom-in;background:conic-gradient(from 0deg,#16a34a,#16a34a,#0d9488,#16a34a);box-shadow:0 0 36px -6px rgba(34,197,94,0.22);transition:transform .25s,box-shadow .25s}
.mp-avatar.has:hover{transform:scale(1.05);box-shadow:0 0 46px -4px rgba(34,197,94,0.24)}
.mp-avatar-in{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;overflow:hidden;background:#141414}
.mp-avatar-in img{display:block;width:100%;height:100%;object-fit:cover}
.mp-initials{font-size:38px;font-weight:800;letter-spacing:-.02em;color:#4ade80}
.mp-online{position:absolute;right:10px;bottom:10px;width:18px;height:18px;border-radius:50%;background:#16a34a;border:3px solid #262626;box-shadow:0 0 14px rgba(34,197,94,0.24);animation:mpPulse 2s infinite}
.mp-identity{position:relative;flex:1;min-width:240px}
.mp-name{margin:0 0 12px;font-size:clamp(30px,5vw,50px);font-weight:800;letter-spacing:-.03em;line-height:1.1;overflow-wrap:anywhere}
.mp-badges{display:flex;flex-wrap:wrap;gap:8px}
.mp-role{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;
  color:var(--accent);background:rgba(var(--accent-rgb),.14);border:1px solid rgba(var(--accent-rgb),.45)}
.mp-role i{width:6px;height:6px;border-radius:50%;background:var(--accent);box-shadow:0 0 10px var(--accent)}
.mp-chip{padding:7px 13px;border-radius:99px;font-size:11px;font-weight:700;color:#d4d4d4;background:#141414;border:1px solid #262626}
.mp-tagline{margin:14px 0 0;color:#a3a3a3;font-size:14px}
.mp-hero-actions{position:relative;display:flex;flex-wrap:wrap;gap:10px;margin-left:auto}

/* Two-column area */
.mp-two{display:grid;grid-template-columns:1.2fr 1fr;gap:22px}
.mp-card{position:relative;border-radius:28px;padding:clamp(20px,3.4vw,32px)}
.mp-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.mp-fields{position:relative;display:flex;flex-direction:column;gap:8px}
.mp-field{display:flex;align-items:center;gap:14px;padding:13px 14px;border-radius:16px;background:#141414;border:1px solid #222222;transition:background .25s,border-color .25s}
.mp-field:hover{background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.mp-field-icon{font-size:16px;flex-shrink:0}
.mp-field-content{display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}
.mp-field-value{font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mp-field-value.empty{color:#737373;font-weight:500;font-style:italic}
.mp-field-actions{display:flex;gap:6px;flex-shrink:0}
.mp-mini{padding:7px 11px;border-radius:10px;font-size:11px;font-weight:800;cursor:pointer;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;transition:background .2s,color .2s}
.mp-mini:hover{background:rgba(34,197,94,.10);color:#4ade80;border-color:rgba(34,197,94,.35)}

/* Strength */
.mp-strength{position:relative;display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.mp-ring{position:relative;width:118px;height:118px;flex-shrink:0}
.mp-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.mp-ring-num{position:absolute;inset:0;display:grid;place-items:center;font-size:24px;font-weight:800;letter-spacing:-.02em;color:#4ade80}
.mp-checklist{flex:1;min-width:150px;margin:0;padding:0;list-style:none;display:grid;gap:9px}
.mp-checklist li{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;color:#a3a3a3;transition:color .3s}
.mp-checklist li.done{color:#f5f5f5}
.mp-tick{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#1a1a1a;border:1px solid #262626;color:transparent;transition:all .3s}
.mp-checklist li.done .mp-tick{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 14px rgba(34,197,94,0.22)}
.mp-msg{position:relative;margin-top:18px;padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.6;border:1px solid}
.mp-msg.info{color:#2dd4bf;background:rgba(20,184,166,.12);border-color:rgba(20,184,166,.35)}
.mp-inline{border:0;background:none;padding:0;color:#4ade80;font-size:13px;font-weight:800;cursor:pointer;border-radius:6px}
.mp-inline:hover{text-decoration:underline}

/* Quick tiles */
.mp-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;perspective:1200px}
.mp-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;text-align:left;min-width:0;padding:24px;border-radius:24px;overflow:hidden;color:#f5f5f5;cursor:pointer;will-change:transform;transition:border-color .3s,box-shadow .3s}
.mp-tile::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.mp-tile:hover{border-color:rgba(var(--accent-rgb),.6);box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),0 0 40px -10px rgba(var(--accent-rgb),.5),inset 0 1px 0 rgba(255,255,255,0)}
.mp-spot{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;
  background:radial-gradient(240px circle at var(--mx,50%) var(--my,50%),rgba(var(--accent-rgb),.24),transparent 65%)}
.mp-tile:hover .mp-spot{opacity:1}
.mp-tile-icon{position:relative;display:grid;place-items:center;width:46px;height:46px;margin-bottom:18px;border-radius:14px;font-size:20px;color:var(--accent);
  background:rgba(var(--accent-rgb),.14);border:1px solid rgba(var(--accent-rgb),.4);transition:transform .3s}
.mp-tile:hover .mp-tile-icon{transform:rotate(-7deg) scale(1.08)}
.mp-tile-label{position:relative;font-size:17px;font-weight:800}
.mp-tile-desc{position:relative;margin-top:6px;color:#a3a3a3;font-size:12px}
.mp-tile-arrow{position:absolute;top:24px;right:22px;color:#a3a3a3;transition:transform .25s,color .25s}
.mp-tile:hover .mp-tile-arrow{transform:translateX(5px);color:var(--accent)}

.mp-footer{margin:6px 0 0;text-align:center;color:#737373;font-size:12px}
.mp-divider{display:flex;align-items:center;gap:16px;margin:34px 0 6px}
.mp-divider-line{flex:1;height:1px;background:#141414}
.mp-divider-label{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;white-space:nowrap}

/* Loading + error */
.mp-loadcard{display:flex;flex-direction:column;align-items:center;gap:18px;padding:36px 44px;border-radius:28px}
.mp-load-ring{position:relative;width:72px;height:72px;display:grid;place-items:center}
.mp-load-orbit{position:absolute;inset:0;border-radius:50%;border:3px solid transparent;border-top-color:#16a34a;border-right-color:rgba(34,197,94,.35)}
.mp-load-emoji{font-size:28px}
.mp-errorcard{width:100%;max-width:440px;padding:32px;border-radius:28px;text-align:center}
.mp-errorcard h2{margin:12px 0 8px;font-size:22px;font-weight:800}
.mp-errorcard p{margin:0;color:#a3a3a3;line-height:1.7;font-size:14px;overflow-wrap:anywhere}
.mp-error-icon{font-size:36px}

/* Photo viewer */
.mp-viewer{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.65);-webkit-backdrop-filter:none;backdrop-filter:none;cursor:zoom-out}
.mp-viewer-content{position:relative;display:flex;flex-direction:column;align-items:center;max-width:min(92vw,720px);max-height:92vh;padding:18px;border-radius:26px;cursor:default;background:rgba(0,0,0,.65)}
.mp-viewer-image{display:block;width:auto;height:auto;max-width:min(84vw,660px);max-height:70vh;object-fit:contain;border-radius:16px;background:#141414}
.mp-x{position:absolute;top:-14px;right:-14px;z-index:2;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;font-size:26px;line-height:1;color:#f5f5f5;cursor:pointer;background:#141414;border:1px solid #262626}
.mp-x:hover{background:#222222}
.mp-viewer-caption{margin:16px 0 4px;font-size:16px;font-weight:800;text-align:center}
.mp-viewer-hint{color:#a3a3a3;font-size:11px;text-align:center}

/* Toast */
.mp-toast{position:fixed;z-index:1200;left:50%;bottom:28px;transform:translateX(-50%);padding:12px 18px;border-radius:14px;font-size:13px;font-weight:700;color:#4ade80;
  background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 20px 50px -15px rgba(0,0,0,0.40)}

@keyframes mpPulse{0%,100%{opacity:1}50%{opacity:.5}}

@media (max-width:980px){
  .mp-two{grid-template-columns:1fr}
  .mp-hero-actions{margin-left:0;width:100%}
}
@media (max-width:760px){.mp-tiles{grid-template-columns:1fr}}
@media (max-width:560px){
  .mp-root{padding:26px 11px 80px}
  .mp-hero{flex-direction:column;align-items:flex-start;gap:20px}
  .mp-avatar{width:112px;height:112px}
  .mp-field{padding:11px}
  .mp-viewer-content{padding:12px}
  .mp-x{top:-10px;right:-6px}
  .mp-divider-label{white-space:normal;text-align:center}
}
@media (prefers-reduced-motion:reduce){
  .mp-root *,.mp-root *::before,.mp-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
