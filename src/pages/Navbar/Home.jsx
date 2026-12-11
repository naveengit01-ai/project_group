import { BASE_URL } from "../../api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";



/* Same palette family as the Become a Rider page (lime / teal / sky / mint / aqua) */
const ACCENTS = [
  { color: "#4ade80", rgb: "21,128,61" },
  { color: "#4ade80", rgb: "21,128,61" },
  { color: "#2dd4bf", rgb: "15,118,110" },
  { color: "#4ade80", rgb: "21,128,61" },
  { color: "#4ade80", rgb: "21,128,61" },
];

const SORTS = [
  { id: "default", label: "Featured" },
  { id: "ending", label: "Ending soon" },
  { id: "newest", label: "Newest" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getInitials(name = "") {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "DW"
  );
}

function getDriveFileId(url = "") {
  const value = String(url).trim();
  const patterns = [
    /drive\.google\.com\/file\/d\/([^/?#]+)/i,
    /drive\.google\.com\/thumbnail\?[^#]*\bid=([^&#]+)/i,
    /[?&]id=([^&#]+)/i,
  ];
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match?.[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  }
  return "";
}

function getCampaignImageUrl(url = "") {
  const value = String(url).trim();
  if (!value) return "";
  const fileId = getDriveFileId(value);
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`;
  }
  return value;
}

const getKey = (ad, index) => ad._id || `${ad.brand_name}-${ad.title}-${index}`;
const getType = (ad) =>
  String(ad.collaboration_type || "Paid Promotion").replace(/[_-]/g, " ");

function getTimeline(ad) {
  const end = ad.end_date ? new Date(ad.end_date).getTime() : NaN;
  const start = ad.start_date ? new Date(ad.start_date).getTime() : NaN;
  const now = Date.now();
  const daysLeft = Number.isNaN(end) ? null : Math.ceil((end - now) / 86400000);
  let progress = null;
  if (!Number.isNaN(end) && !Number.isNaN(start) && end > start) {
    progress = Math.min(1, Math.max(0, (now - start) / (end - start)));
  }
  return { daysLeft, progress };
}

function daysLabel(daysLeft) {
  if (daysLeft === null) return "Open campaign";
  if (daysLeft < 0) return "Ended";
  if (daysLeft === 0) return "Ends today";
  if (daysLeft === 1) return "1 day left";
  return `${daysLeft} days left`;
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */
const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const SearchIcon = () => (<Icon><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Icon>);

function HeartIcon({ filled }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.5 3 5 6.4 5c2 0 3.6 1.1 4.6 2.7h2C14 6.1 15.6 5 17.6 5 21 5 22.8 8.5 21.5 11.8 19.5 16.4 12 21 12 21z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Save button (heart with burst)                                      */
/* ------------------------------------------------------------------ */
function SaveButton({ saved, onToggle, label, reduceMotion }) {
  return (
    <motion.button
      type="button"
      className={`pc-save ${saved ? "on" : ""}`}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${label} from saved` : `Save ${label}`}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      whileTap={reduceMotion ? undefined : { scale: 0.85 }}
    >
      <motion.span
        key={String(saved)}
        style={{ display: "grid" }}
        initial={reduceMotion ? false : { scale: saved ? 0.4 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 12 }}
      >
        <HeartIcon filled={saved} />
      </motion.span>
      {saved && !reduceMotion &&
        [0, 1, 2, 3, 4, 5].map((i) => (
          <motion.i
            key={i}
            className="pc-burst"
            initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            animate={{
              opacity: 0,
              x: Math.cos((i / 6) * Math.PI * 2) * 22,
              y: Math.sin((i / 6) * Math.PI * 2) * 22,
              scale: 0.3,
            }}
            transition={{ duration: 0.55, ease: "easeOut" }}
          />
        ))}
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* Artwork                                                             */
/* ------------------------------------------------------------------ */
function CampaignArtwork({ ad, index }) {
  const imageUrl = getCampaignImageUrl(ad.image_url);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  return (
    <div className="pc-visual">
      <span className="pc-orbit a" />
      <span className="pc-orbit b" />
      {imageUrl && !imageFailed ? (
        <img
          key={imageUrl}
          className="pc-image"
          src={imageUrl}
          alt={`${ad.brand_name || "Partner"} campaign`}
          loading={index < 2 ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="pc-monogram">{getInitials(ad.brand_name)}</div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Card with 3D tilt + cursor spotlight                                */
/* ------------------------------------------------------------------ */
function CampaignCard({ ad, index, accent, saved, onToggleSave, onOpen, reduceMotion }) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const sx = useSpring(rx, { stiffness: 220, damping: 20 });
  const sy = useSpring(ry, { stiffness: 220, damping: 20 });
  const rotateX = useTransform(sx, (v) => `${v}deg`);
  const rotateY = useTransform(sy, (v) => `${v}deg`);
  const { daysLeft } = getTimeline(ad);
  const urgent = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;

  const handleMove = (event) => {
    if (reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    event.currentTarget.style.setProperty("--mx", `${px * 100}%`);
    event.currentTarget.style.setProperty("--my", `${py * 100}%`);
    ry.set((px - 0.5) * 9);
    rx.set((0.5 - py) * 9);
  };

  const handleLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <motion.article
      layout={!reduceMotion}
      className="pc-glass pc-card"
      style={{
        "--accent": accent.color,
        "--accent-rgb": accent.rgb,
        rotateX,
        rotateY,
        transformPerspective: 900,
      }}
      initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <div className="pc-spot" />

      <div className="pc-card-top">
        <span className="pc-chip">
          <i /> {urgent ? "Ending soon" : "Live"}
        </span>
        <SaveButton
          saved={saved}
          onToggle={onToggleSave}
          label={ad.title || ad.brand_name || "campaign"}
          reduceMotion={reduceMotion}
        />
      </div>

      <CampaignArtwork ad={ad} index={index} />

      <div className="pc-card-body">
        <div className="pc-row">
          <p className="pc-brand">{ad.brand_name || "Community partner"}</p>
          <span className="pc-type">{getType(ad)}</span>
        </div>

        <h3 className="pc-card-title">{ad.title || "Making a difference together"}</h3>

        <p className="pc-card-desc">
          {ad.description ||
            "Working together to support food donations and create a stronger community."}
        </p>

        <div className="pc-card-foot">
          <span className="pc-date">
            {ad.end_date ? `Ends ${formatDate(ad.end_date)}` : "Making an impact today"}
          </span>
          <button
            type="button"
            className="pc-btn pc-btn-glass pc-btn-sm"
            onClick={onOpen}
            aria-label={`View ${ad.title || ad.brand_name || "campaign"} details`}
          >
            View details
          </button>
        </div>
      </div>
    </motion.article>
  );
}

/* ------------------------------------------------------------------ */
/* Modal with previous / next, progress and share                      */
/* ------------------------------------------------------------------ */
function CampaignModal({ campaign, accent, position, total, saved, onToggleSave, onPrev, onNext, onClose, onShare, reduceMotion }) {
  const imageUrl = getCampaignImageUrl(campaign.image_url);
  const [imageFailed, setImageFailed] = useState(false);
  const { daysLeft, progress } = getTimeline(campaign);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUrl]);

  return (
    <motion.div
      className="pc-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pc-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.section
        className="pc-glass pc-modal"
        style={{ "--accent": accent.color, "--accent-rgb": accent.rgb }}
        initial={reduceMotion ? false : { opacity: 0, y: 30, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: "spring", damping: 26, stiffness: 320 }}
      >
        <div className="pc-modal-head">
          <div>
            <p className="pc-eyebrow" style={{ margin: 0 }}>
              Campaign {position} of {total}
            </p>
          </div>
          <button type="button" className="pc-x" onClick={onClose} aria-label="Close campaign details">
            ×
          </button>
        </div>

        <div className="pc-modal-art">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={imageUrl || campaign.brand_name}
              className="pc-modal-art-in"
              initial={reduceMotion ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22 }}
            >
              {imageUrl && !imageFailed ? (
                <img
                  src={imageUrl}
                  alt={`${campaign.brand_name || "Partner"} campaign`}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <span className="pc-monogram big">{getInitials(campaign.brand_name)}</span>
              )}
            </motion.div>
          </AnimatePresence>

          {total > 1 && (
            <>
              <button type="button" className="pc-nav left" onClick={onPrev} aria-label="Previous campaign">‹</button>
              <button type="button" className="pc-nav right" onClick={onNext} aria-label="Next campaign">›</button>
            </>
          )}
        </div>

        <h3 id="pc-modal-title" className="pc-modal-title">
          {campaign.title || campaign.brand_name || "Partner campaign"}
        </h3>
        <p className="pc-modal-brand">{campaign.brand_name || "Community partner"}</p>
        <p className="pc-modal-desc">
          {campaign.description || "Together, we can make a meaningful difference."}
        </p>

        {progress !== null && (
          <div className="pc-timeline">
            <div className="pc-timeline-top">
              <span>Campaign progress</span>
              <strong>{daysLabel(daysLeft)}</strong>
            </div>
            <div className="pc-track">
              <motion.div
                className="pc-fill"
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(progress * 100)}%` }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                key={campaign._id || campaign.title}
              />
            </div>
          </div>
        )}

        <div className="pc-details">
          {campaign.start_date && (
            <div><span>Starts</span><strong>{formatDate(campaign.start_date)}</strong></div>
          )}
          {campaign.end_date && (
            <div><span>Ends</span><strong>{formatDate(campaign.end_date)}</strong></div>
          )}
          {campaign.collaboration_type && (
            <div><span>Collaboration</span><strong>{getType(campaign)}</strong></div>
          )}
        </div>

        <div className="pc-cam-actions">
          <button type="button" className={`pc-btn pc-btn-glass ${saved ? "ok" : ""}`} onClick={onToggleSave}>
            {saved ? "Saved ✓" : "Save campaign"}
          </button>
          <button type="button" className="pc-btn pc-btn-glass" onClick={onShare}>
            Copy details
          </button>
          <button type="button" className="pc-btn pc-btn-primary" onClick={onClose}>
            Back to partners
          </button>
        </div>

        <p className="pc-hint">Tip: use ← → to browse campaigns and Esc to close.</p>
      </motion.section>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Home() {
  const reduceMotion = useReducedMotion();

  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedKey, setSelectedKey] = useState(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("default");
  const [savedKeys, setSavedKeys] = useState(() => new Set());
  const [savedOnly, setSavedOnly] = useState(false);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);

  const showToast = useCallback((text) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const fetchPromotions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${BASE_URL}/advertisements/active`);
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const data = await response.json();
      if (!Array.isArray(data.advertisements)) {
        throw new Error(data.message || "Unexpected promotions response.");
      }
      setAds(data.advertisements);
    } catch (err) {
      console.error("Campaign loading failed:", err);
      setError("We couldn't load the live campaigns. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPromotions();
  }, [fetchPromotions]);

  /* Keep each ad's original index so accent colors stay stable while filtering */
  const keyed = useMemo(
    () => ads.map((ad, index) => ({ ad, index, key: getKey(ad, index) })),
    [ads]
  );

  const types = useMemo(() => {
    const counts = new Map();
    keyed.forEach(({ ad }) => {
      const type = getType(ad);
      counts.set(type, (counts.get(type) || 0) + 1);
    });
    return [...counts.entries()];
  }, [keyed]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = keyed.filter(({ ad, key }) => {
      if (filter !== "All" && getType(ad) !== filter) return false;
      if (savedOnly && !savedKeys.has(key)) return false;
      if (!q) return true;
      return [ad.title, ad.brand_name, ad.description].some((field) =>
        String(field || "").toLowerCase().includes(q)
      );
    });

    const time = (value, fallback) => {
      const t = value ? new Date(value).getTime() : NaN;
      return Number.isNaN(t) ? fallback : t;
    };

    if (sort === "ending") {
      list = [...list].sort((a, b) => time(a.ad.end_date, Infinity) - time(b.ad.end_date, Infinity));
    } else if (sort === "newest") {
      list = [...list].sort((a, b) => time(b.ad.start_date, -Infinity) - time(a.ad.start_date, -Infinity));
    }
    return list;
  }, [keyed, query, filter, sort, savedOnly, savedKeys]);

  const toggleSave = (key, title) => {
    setSavedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
        showToast("Removed from saved");
      } else {
        next.add(key);
        showToast(`Saved ${title || "campaign"}`);
      }
      return next;
    });
  };

  const selectedPos = selectedKey ? visible.findIndex((item) => item.key === selectedKey) : -1;
  const selectedItem = selectedPos >= 0 ? visible[selectedPos] : null;

  const go = useCallback(
    (step) => {
      if (!visible.length || selectedPos < 0) return;
      const next = (selectedPos + step + visible.length) % visible.length;
      setSelectedKey(visible[next].key);
    },
    [visible, selectedPos]
  );

  useEffect(() => {
    if (!selectedItem) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedKey(null);
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedItem, go]);

  const shareCampaign = async (ad) => {
    const text = [ad.title, ad.brand_name && `by ${ad.brand_name}`, ad.end_date && `ends ${formatDate(ad.end_date)}`]
      .filter(Boolean)
      .join(" — ");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Campaign details copied");
    } catch {
      showToast("Couldn't copy on this browser");
    }
  };

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.12 + i * 0.07 },
  });

  const filtersActive = query || filter !== "All" || savedOnly;
  const resetFilters = () => {
    setQuery("");
    setFilter("All");
    setSavedOnly(false);
    setSort("default");
  };

  return (
    <main className="pc-page">
      <style>{CSS}</style>

      {/* Ambient background */}
      <motion.div className="pc-orb" style={{ width: 460, height: 460, top: "-8%", left: "-10%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
      <motion.div className="pc-orb" style={{ width: 520, height: 520, bottom: "-14%", right: "-12%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
      <motion.div className="pc-orb" style={{ width: 300, height: 300, top: "42%", right: "18%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
      <div className="pc-grain" />

      <div className="pc-shell">
        {/* HEADER */}
        <header className="pc-header">
          <motion.div
            className="pc-badge"
            animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            🤝
          </motion.div>
          <motion.p className="pc-eyebrow" {...item(0)}>Goodness in motion · Live partner network</motion.p>
          <motion.h2 className="pc-title" {...item(1)}>Good things happen when we team up.</motion.h2>
          <motion.p className="pc-sub" {...item(2)}>
            Meet the brands helping turn everyday generosity into real meals, meaningful action,
            and less food waste.
          </motion.p>

          {/* progress-style stat steps, like the rider form */}
          {!loading && !error && ads.length > 0 && (
            <motion.ol className="pc-steps" aria-label="Campaign summary" {...item(3)}>
              <li className="pc-step done">
                <span className="pc-dot">{ads.length}</span>
                <span className="l">Active</span>
              </li>
              <li className={`pc-step ${visible.length !== ads.length ? "done" : ""}`}>
                <span className="pc-dot">{visible.length}</span>
                <span className="l">Showing</span>
              </li>
              <li className={`pc-step ${savedKeys.size ? "done" : ""}`}>
                <span className="pc-dot">{savedKeys.size}</span>
                <span className="l">Saved</span>
              </li>
              <li className={`pc-step ${types.length ? "done" : ""}`}>
                <span className="pc-dot">{types.length}</span>
                <span className="l">Types</span>
              </li>
            </motion.ol>
          )}
        </header>

        {/* TOOLBAR */}
        {!loading && !error && ads.length > 0 && (
          <motion.div className="pc-glass pc-toolbar" {...item(4)}>
            <label className="pc-label pc-search">
              Search partners
              <div className="pc-field">
                <SearchIcon />
                <input
                  className="pc-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Brand, campaign or keyword"
                />
              </div>
            </label>

            <div className="pc-group" role="group" aria-label="Filter by collaboration type">
              <button type="button" className={`pc-pill ${filter === "All" ? "active" : ""}`} onClick={() => setFilter("All")}>
                All <b>{ads.length}</b>
              </button>
              {types.map(([type, count]) => (
                <button key={type} type="button" className={`pc-pill ${filter === type ? "active" : ""}`} onClick={() => setFilter(type)}>
                  {type} <b>{count}</b>
                </button>
              ))}
            </div>

            <div className="pc-group" role="group" aria-label="Sort campaigns">
              {SORTS.map((option) => (
                <button key={option.id} type="button" className={`pc-pill ${sort === option.id ? "active" : ""}`} onClick={() => setSort(option.id)}>
                  {option.label}
                </button>
              ))}
              <button
                type="button"
                className={`pc-pill heart ${savedOnly ? "active" : ""}`}
                aria-pressed={savedOnly}
                onClick={() => setSavedOnly((v) => !v)}
              >
                ♥ Saved only
              </button>
            </div>
          </motion.div>
        )}

        {/* CONTENT */}
        {loading ? (
          <div className="pc-glass pc-state" role="status">
            <div className="pc-loader"><span /><span /><span /></div>
            <h3>Finding the good in progress</h3>
            <p>Loading live campaigns…</p>
            <div className="pc-skeletons" aria-hidden>
              {[0, 1, 2].map((i) => <div key={i} className="pc-skel" />)}
            </div>
          </div>
        ) : error ? (
          <div className="pc-glass pc-state" role="alert">
            <h3>Campaigns are temporarily unavailable</h3>
            <p>{error}</p>
            <button type="button" className="pc-btn pc-btn-primary pc-inline" onClick={fetchPromotions}>
              Try again ↗
            </button>
          </div>
        ) : ads.length === 0 ? (
          <div className="pc-glass pc-state">
            <h3>Our next collaboration is on its way.</h3>
            <p>Check back soon to see our new campaigns.</p>
            <button type="button" className="pc-btn pc-btn-primary pc-inline" onClick={fetchPromotions}>
              Refresh campaigns ↻
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="pc-glass pc-state" role="status">
            <h3>No campaigns match</h3>
            <p>Try a different keyword or clear your filters to see every partner.</p>
            {filtersActive && (
              <button type="button" className="pc-btn pc-btn-glass pc-inline" onClick={resetFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <motion.div className="pc-grid" layout={!reduceMotion}>
            <AnimatePresence mode="popLayout">
              {visible.map(({ ad, index, key }, position) => (
                <CampaignCard
                  key={key}
                  ad={ad}
                  index={position}
                  accent={ACCENTS[index % ACCENTS.length]}
                  saved={savedKeys.has(key)}
                  onToggleSave={() => toggleSave(key, ad.title || ad.brand_name)}
                  onOpen={() => setSelectedKey(key)}
                  reduceMotion={reduceMotion}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {!loading && !error && ads.length > 0 && (
          <p className="pc-legal">
            Every partnership can help make a meal matter. {ads.length} partners and counting.
          </p>
        )}
      </div>

      {/* MODAL */}
      <AnimatePresence>
        {selectedItem && (
          <CampaignModal
            key="modal"
            campaign={selectedItem.ad}
            accent={ACCENTS[selectedItem.index % ACCENTS.length]}
            position={selectedPos + 1}
            total={visible.length}
            saved={savedKeys.has(selectedItem.key)}
            onToggleSave={() => toggleSave(selectedItem.key, selectedItem.ad.title || selectedItem.ad.brand_name)}
            onPrev={() => go(-1)}
            onNext={() => go(1)}
            onClose={() => setSelectedKey(null)}
            onShare={() => shareCampaign(selectedItem.ad)}
            reduceMotion={reduceMotion}
          />
        )}
      </AnimatePresence>

      {/* TOAST */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast}
            role="status"
            className="pc-toast"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Styles (self-contained, same system as the Become a Rider page)     */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.pc-page{position:relative;min-height:100vh;padding:clamp(40px,6vw,80px) 16px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;
  background:#141414}
.pc-page *,.pc-page *::before,.pc-page *::after{box-sizing:border-box}
.pc-orb{position:absolute;border-radius:50%;filter:blur(70px);pointer-events:none}
.pc-grain{position:absolute;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}
.pc-shell{position:relative;z-index:2;width:min(1180px,100%);margin:0 auto}

.pc-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0),inset 0 0 0 1px rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.pc-glass{background:#141414}}

/* Header */
.pc-header{text-align:center;max-width:720px;margin:0 auto 30px}
.pc-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 22px;
  background:#141414;border:1px solid #262626;
  box-shadow:0 10px 30px -8px rgba(34,197,94,0.20),inset 0 1px 0 rgba(255,255,255,0);font-size:27px}
.pc-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.pc-title{font-size:clamp(30px,5.4vw,52px);line-height:1.1;margin:0 0 14px;font-weight:800;letter-spacing:-.025em}
.pc-sub{color:#a3a3a3;font-size:15px;line-height:1.7;margin:0 auto 28px;max-width:560px}

/* Steps (stats) */
.pc-steps{display:flex;align-items:flex-start;margin:0 auto;padding:0;list-style:none;max-width:520px}
.pc-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.pc-step:not(:last-child)::after{content:"";position:absolute;top:15px;left:calc(50% + 19px);right:calc(-50% + 19px);height:2px;border-radius:2px;background:#1a1a1a}
.pc-step.done:not(:last-child)::after{background:#16a34a}
.pc-dot{min-width:32px;height:32px;padding:0 6px;border-radius:99px;display:grid;place-items:center;font-size:13px;font-weight:800;
  background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.pc-step.done .pc-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.pc-step .l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.pc-step.done .l{color:#f5f5f5}

/* Toolbar */
.pc-toolbar{display:grid;gap:16px;padding:18px;border-radius:24px;margin-bottom:22px}
.pc-label{display:block;font-size:13px;font-weight:700;color:#d4d4d4}
.pc-field{position:relative;margin-top:8px}
.pc-field svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#737373;transition:color .25s;pointer-events:none}
.pc-field:focus-within svg{color:#4ade80}
.pc-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.pc-input::placeholder{color:#737373}
.pc-input:hover{border-color:#262626}
.pc-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.pc-group{display:flex;flex-wrap:wrap;gap:8px}
.pc-pill{display:inline-flex;align-items:center;gap:7px;border-radius:99px;padding:9px 14px;font:700 12px/1 'DM Sans',sans-serif;cursor:pointer;
  color:#d4d4d4;text-transform:capitalize;background:#141414;border:1px solid #262626;
  transition:background .25s,color .25s,border-color .25s,transform .15s}
.pc-pill:hover{background:#1a1a1a}
.pc-pill:active{transform:scale(.97)}
.pc-pill b{font-size:11px;padding:2px 7px;border-radius:99px;background:#1a1a1a}
.pc-pill.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 10px 24px -10px rgba(34,197,94,0.24)}
.pc-pill.active b{background:rgba(15,23,42,0.45)}
.pc-pill:focus-visible,.pc-save:focus-visible,.pc-nav:focus-visible,.pc-x:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}

/* Grid + cards */
.pc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;perspective:1200px}
.pc-card{position:relative;display:flex;flex-direction:column;min-width:0;border-radius:26px;padding:14px;overflow:hidden;will-change:transform;
  transition:border-color .3s,box-shadow .3s}
.pc-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.pc-card:hover{border-color:rgba(var(--accent-rgb),.55);box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),0 0 40px -12px rgba(var(--accent-rgb),.45),inset 0 1px 0 rgba(255,255,255,0)}
.pc-spot{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;
  background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(var(--accent-rgb),.22),transparent 65%)}
.pc-card:hover .pc-spot{opacity:1}
.pc-card-top{position:absolute;z-index:4;top:26px;left:26px;right:26px;display:flex;align-items:center;justify-content:space-between}
.pc-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;
  color:var(--accent);background:rgba(0,0,0,.65);border:1px solid rgba(var(--accent-rgb),.4);-webkit-backdrop-filter:none;backdrop-filter:none}
.pc-chip i{width:6px;height:6px;border-radius:50%;background:var(--accent);box-shadow:0 0 10px var(--accent);animation:pcPulse 2s infinite}
.pc-save{position:relative;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;cursor:pointer;color:#f5f5f5;
  background:rgba(0,0,0,.65);border:1px solid #262626;-webkit-backdrop-filter:none;backdrop-filter:none;transition:background .25s,color .25s,border-color .25s}
.pc-save:hover{background:#222222}
.pc-save.on{color:#f87171;border-color:rgba(239,68,68,.35);background:rgba(239,68,68,.12)}
.pc-burst{position:absolute;left:50%;top:50%;width:5px;height:5px;margin:-2px 0 0 -2px;border-radius:50%;background:#dc2626;pointer-events:none}

.pc-visual{position:relative;display:flex;align-items:center;justify-content:center;height:250px;border-radius:18px;overflow:hidden;isolation:isolate;
  background:radial-gradient(ellipse at 50% 48%,rgba(var(--accent-rgb),.2),transparent 62%),rgba(0,0,0,.65);border:1px solid #222222}
.pc-orbit{position:absolute;border-radius:50%;border:1px solid rgba(var(--accent-rgb),.2);pointer-events:none;z-index:-1}
.pc-orbit.a{width:210px;height:210px;animation:pcSpin 26s linear infinite}
.pc-orbit.b{width:150px;height:150px;border-style:dashed;opacity:.7;animation:pcSpin 18s linear infinite reverse}
.pc-image{display:block;width:auto;height:auto;max-width:min(82%,260px);max-height:190px;object-fit:contain;border-radius:12px;
  filter:drop-shadow(0 8px 20px rgba(0,0,0,0.25));transition:transform .45s ease}
.pc-card:hover .pc-image{transform:scale(1.05)}
.pc-monogram{display:grid;width:84px;height:84px;place-items:center;border-radius:24px;font-size:28px;font-weight:800;color:var(--accent);
  background:rgba(var(--accent-rgb),.12);border:1px solid rgba(var(--accent-rgb),.45)}
.pc-monogram.big{width:96px;height:96px;font-size:32px}

.pc-card-body{display:flex;flex:1;flex-direction:column;padding:18px 8px 6px}
.pc-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.pc-brand{margin:0;color:var(--accent);font-size:13px;font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pc-type{flex-shrink:0;max-width:50%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:5px 10px;border-radius:99px;font-size:11px;font-weight:600;
  text-transform:capitalize;color:#a3a3a3;background:#141414;border:1px solid #262626}
.pc-card-title{margin:12px 0 0;font-size:22px;line-height:1.25;font-weight:800;letter-spacing:-.02em;overflow-wrap:anywhere}
.pc-card-desc{display:-webkit-box;min-height:66px;margin:10px 0 18px;overflow:hidden;color:#a3a3a3;font-size:13px;line-height:1.7;overflow-wrap:anywhere;
  -webkit-line-clamp:3;-webkit-box-orient:vertical}
.pc-card-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:auto;padding-top:14px;border-top:1px solid #222222}
.pc-date{font-size:12px;color:#a3a3a3;min-width:0}

/* Buttons */
.pc-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:13px 16px;font-size:14px;font-weight:800;font-family:inherit;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.pc-btn:active:not(:disabled){transform:scale(.98)}
.pc-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.pc-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.pc-btn-primary:hover{box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.pc-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.pc-btn-primary:hover::after{transform:translateX(120%)}
.pc-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.pc-btn-glass:hover{background:#222222}
.pc-btn-glass.ok{color:#4ade80;border-color:rgba(34,197,94,.35);background:rgba(34,197,94,.10)}
.pc-btn-sm{padding:10px 14px;font-size:13px}
.pc-inline{margin-top:22px}

/* States */
.pc-state{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:280px;padding:40px 20px;border-radius:28px}
.pc-state h3{margin:18px 0 8px;font-size:22px;font-weight:800}
.pc-state p{max-width:430px;margin:0;color:#a3a3a3;font-size:14px;line-height:1.7}
.pc-loader{display:flex;gap:7px}
.pc-loader span{width:8px;height:8px;border-radius:50%;background:#16a34a;animation:pcBounce .8s ease-in-out infinite alternate}
.pc-loader span:nth-child(2){animation-delay:.18s}.pc-loader span:nth-child(3){animation-delay:.36s}
.pc-skeletons{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;width:100%;margin-top:28px}
.pc-skel{height:90px;border-radius:16px;background:#141414;background-size:200% 100%;animation:pcShimmer 1.4s linear infinite}

.pc-legal{margin:26px 0 0;color:#737373;font-size:12px;text-align:center;line-height:1.6}

/* Modal */
.pc-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);-webkit-backdrop-filter:none;backdrop-filter:none}
.pc-modal{position:relative;width:100%;max-width:540px;max-height:92vh;overflow:auto;border-radius:26px;padding:20px;background:rgba(0,0,0,.65)}
.pc-modal-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}
.pc-x{width:42px;height:42px;flex-shrink:0;border-radius:12px;font-size:22px;color:#f5f5f5;cursor:pointer;background:#1a1a1a;border:1px solid #262626;transition:background .2s}
.pc-x:hover{background:#222222}
.pc-modal-art{position:relative;height:240px;border-radius:18px;overflow:hidden;display:grid;place-items:center;border:1px solid #262626;
  background:radial-gradient(circle,rgba(var(--accent-rgb),.2),transparent 70%),#141414}
.pc-modal-art-in{display:grid;place-items:center;width:100%;height:100%}
.pc-modal-art img{display:block;width:auto;height:auto;max-width:78%;max-height:210px;object-fit:contain;border-radius:12px}
.pc-nav{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:12px;font-size:24px;line-height:1;color:#f5f5f5;cursor:pointer;
  background:rgba(0,0,0,.65);border:1px solid #262626;transition:background .2s}
.pc-nav:hover{background:#222222}
.pc-nav.left{left:10px}.pc-nav.right{right:10px}
.pc-modal-title{margin:20px 0 0;font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-.02em}
.pc-modal-brand{margin:8px 0;color:var(--accent);font-size:13px;font-weight:700}
.pc-modal-desc{color:#d4d4d4;font-size:14px;line-height:1.75;margin:0 0 4px}
.pc-timeline{margin-top:18px}
.pc-timeline-top{display:flex;justify-content:space-between;font-size:12px;color:#a3a3a3;margin-bottom:8px}
.pc-timeline-top strong{color:#4ade80}
.pc-track{height:8px;border-radius:99px;background:#1a1a1a;overflow:hidden}
.pc-fill{height:100%;border-radius:99px;background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.pc-details{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-top:18px}
.pc-details>div{padding:12px 14px;border-radius:14px;background:#141414;border:1px solid #262626}
.pc-details span{display:block;margin-bottom:5px;font-size:11px;font-weight:600;color:#a3a3a3}
.pc-details strong{font-size:13px;text-transform:capitalize}
.pc-cam-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.pc-cam-actions .pc-btn{flex:1;min-width:130px}
.pc-hint{margin:12px 0 0;color:#737373;font-size:11px;line-height:1.5}

/* Toast */
.pc-toast{position:fixed;z-index:1200;left:50%;bottom:28px;transform:translateX(-50%);padding:12px 18px;border-radius:14px;font-size:13px;font-weight:700;color:#4ade80;
  background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 20px 50px -15px rgba(0,0,0,0.40)}

@keyframes pcPulse{0%,100%{opacity:1}50%{opacity:.4}}
@keyframes pcBounce{to{transform:translateY(-7px);opacity:.5}}
@keyframes pcSpin{to{transform:rotate(360deg)}}
@keyframes pcShimmer{to{background-position:-200% 0}}

@media (min-width:760px){
  .pc-toolbar{grid-template-columns:1fr 1fr;align-items:end}
  .pc-search{grid-column:1/-1}
}
@media (max-width:980px){.pc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:620px){
  .pc-grid{grid-template-columns:1fr}
  .pc-skeletons{grid-template-columns:1fr}
  .pc-visual{height:230px}
  .pc-modal-title{font-size:24px}
}
@media (prefers-reduced-motion:reduce){
  .pc-page *,.pc-page *::before,.pc-page *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;