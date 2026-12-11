import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import Home from "./../Home";
import ActiveDonationBanner from "../../../components/ActiveDonationBanner";
import { useActiveDonation } from "../../../hooks/useActiveDonation";

import CatIcon from "../../../components/CatIcon";
import NearbyRiders from "../../../components/NearbyRiders";
// Categories that need a rider pickup: only one can be in progress at a time.
const PICKUP_PATHS = new Set(["/afterlogin/donate/food", "/afterlogin/donate/clothes", "/afterlogin/donate/other"]);

/* Palette matches the rest of the app (lime / teal / sky family) */
const CARDS = [
  {
    title: "Food",
    desc: "Donate surplus cooked or packed food to those in need",
    icon: "food",
    path: "/afterlogin/donate/food",
    color: "#4ade80",
    rgb: "22,163,74",
  },
  {
    title: "Clothes",
    desc: "Donate wearable clothes in good condition",
    icon: "clothes",
    path: "/afterlogin/donate/clothes",
    color: "#2dd4bf",
    rgb: "2,132,199",
  },
  {
    title: "Money",
    desc: "Contribute financially and support people in need",
    icon: "money",
    path: "/afterlogin/donate/money",
    color: "#fbbf24",
    rgb: "217,119,6",
  },
  {
    title: "Other",
    desc: "Donate essentials like books, utensils, and more",
    icon: "other",
    path: "/afterlogin/donate/other",
    color: "#4ade80",
    rgb: "13,148,136",
  },
  {
    title: "Near Orphanages",
    desc: "Support children nearby with essential items",
    icon: "orphanage",
    path: "/afterlogin/donate/nearorphanages",
    color: "#4ade80",
    rgb: "22,163,74",
  },
];

/* "Not sure?" helper: each answer points to a card by path */
const HELPER = [
  { id: "food", label: "I have extra food", icon: "food", path: "/afterlogin/donate/food", reply: "Surplus food is a great fit for Food. A rider can collect it from you." },
  { id: "clothes", label: "Clothes I no longer wear", icon: "clothes", path: "/afterlogin/donate/clothes", reply: "Wearable clothes in good condition belong under Clothes." },
  { id: "money", label: "I'd rather give money", icon: "money", path: "/afterlogin/donate/money", reply: "Money lets you contribute directly, whenever it suits you." },
  { id: "kids", label: "I want to help children", icon: "orphanage", path: "/afterlogin/donate/nearorphanages", reply: "Near Orphanages lets you support children close to you with essentials." },
  { id: "books", label: "Books, utensils or other items", icon: "other", path: "/afterlogin/donate/other", reply: "Everyday essentials like these go under Other." },
];

/* ------------------------------------------------------------------ */
/* Category card: 3D tilt + cursor spotlight                           */
/* ------------------------------------------------------------------ */
function CategoryCard({ card, index, highlighted, onOpen, reduceMotion }) {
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
    ry.set((px - 0.5) * 12);
    rx.set((0.5 - py) * 12);
  };

  const onLeave = () => {
    rx.set(0);
    ry.set(0);
  };

  return (
    <motion.button
      type="button"
      className={`dt-glass dt-card ${highlighted ? "hl" : ""}`}
      style={{ "--accent": card.color, "--accent-rgb": card.rgb, rotateX, rotateY, transformPerspective: 900 }}
      initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: highlighted && !reduceMotion ? 1.03 : 1 }}
      transition={{ duration: 0.5, delay: 0.3 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      onClick={onOpen}
      aria-label={`Donate ${card.title}. Shortcut key ${index + 1}`}
    >
      <span className="dt-spot" />
      <span className="dt-key" aria-hidden="true">{index + 1}</span>

      <span className="dt-icon">
        <motion.span
          style={{ display: "grid" }}
          animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 3 + index * 0.3, repeat: Infinity, ease: "easeInOut" }}
        >
          <CatIcon kind={card.icon} size={24} />
        </motion.span>
      </span>

      <span className="dt-card-title">{card.title}</span>
      <span className="dt-card-desc">{card.desc}</span>

      <span className="dt-card-cta">
        Donate now
        <span className="dt-card-arrow">→</span>
      </span>
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function DonationsType() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const [pick, setPick] = useState(null);
  const [leaving, setLeaving] = useState("");
  const timer = useRef(null);
  const activeDonation = useActiveDonation();

  const open = useCallback(
    (card) => {
      if (leaving) return;
      const target =
        activeDonation && PICKUP_PATHS.has(card.path)
          ? `/afterlogin/donate/track/${activeDonation._id}`
          : card.path;
      setLeaving(target === card.path ? card.title : "your active donation");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => navigate(target), reduceMotion ? 0 : 280);
    },
    [navigate, leaving, reduceMotion, activeDonation]
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  /* Keyboard shortcuts: press 1–5 to open a category */
  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable) return;
      const n = Number(event.key);
      if (n >= 1 && n <= CARDS.length) open(CARDS[n - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const chosen = HELPER.find((h) => h.id === pick);
  const chosenCard = chosen ? CARDS.find((c) => c.path === chosen.path) : null;

  const surprise = () => {
    const options = HELPER.filter((h) => h.id !== pick);
    setPick(options[Math.floor(Math.random() * options.length)].id);
  };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  return (
    <>
      <style>{CSS}</style>

      <div className="dt-root">
        <div className="dt-wrap">
          {/* HEADER */}
          <header className="dt-header">
            <motion.div
              className="dt-badge"
              animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              💚
            </motion.div>
            <motion.p className="dt-eyebrow" {...item(0)}>Make a difference</motion.p>
            <motion.h1 className="dt-title" {...item(1)}>
              What would you like to <span>donate?</span>
            </motion.h1>
            <motion.p className="dt-subtitle" {...item(2)}>
              Choose a category to continue your donation.
            </motion.p>
          </header>

          <ActiveDonationBanner donation={activeDonation} />

          {/* HELPER */}
          <motion.section className="dt-glass dt-helper" aria-label="Help me choose" {...item(3)}>
            <p className="dt-helper-title">Not sure where to start? Tell us what you have.</p>

            <div className="dt-chips" role="group" aria-label="What would you like to give?">
              {HELPER.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`dt-chip ${pick === h.id ? "active" : ""}`}
                  aria-pressed={pick === h.id}
                  onClick={() => setPick(pick === h.id ? null : h.id)}
                >
                  <CatIcon kind={h.icon} size={15} /> {h.label}
                </button>
              ))}
              <button type="button" className="dt-chip dt-chip-ghost" onClick={surprise}>
                🎲 Surprise me
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {chosen && chosenCard && (
                <motion.div
                  key={chosen.id}
                  className="dt-answer"
                  role="status"
                  initial={reduceMotion ? false : { opacity: 0, y: -8, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="dt-answer-in">
                    <span>
                      <strong>{chosenCard.title}</strong> {chosen.reply}
                    </span>
                    <button type="button" className="dt-btn dt-btn-primary" onClick={() => open(chosenCard)}>
                      Go to {chosenCard.title} →
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>

          {/* CATEGORY CARDS */}
          <div className="dt-grid">
            {CARDS.map((card, i) => (
              <CategoryCard
                key={card.path}
                card={card}
                index={i}
                highlighted={chosen?.path === card.path}
                onOpen={() => open(card)}
                reduceMotion={reduceMotion}
              />
            ))}
          </div>

          <motion.p className="dt-tip" {...item(9)}>
            Tip: press <kbd>1</kbd>–<kbd>5</kbd> on your keyboard to jump straight to a category.
          </motion.p>

          {/* RIDERS NEAR YOU */}
          <NearbyRiders />

          {/* DIVIDER */}
          <div className="dt-divider">
            <div className="dt-divider-line" />
            <span className="dt-divider-label">Sponsorships &amp; Partners</span>
            <div className="dt-divider-line" />
          </div>

          <Home />
        </div>
      </div>

      {/* Opening indicator */}
      <AnimatePresence>
        {leaving && (
          <motion.div
            className="dt-toast"
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <span className="dt-spinner" aria-hidden /> Opening {leaving}…
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Styles: transparent root so the Afterlogin gradient, orbs and grain */
/* show through the whole page.                                        */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.dt-root{position:relative;width:100%;padding:38px 16px 100px;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif}
.dt-root *,.dt-root *::before,.dt-root *::after{box-sizing:border-box}
.dt-root button{font-family:inherit}
.dt-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.dt-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.dt-glass{background:#141414}}

/* Header */
.dt-header{text-align:center;margin-bottom:30px}
.dt-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 22px;font-size:27px;
  background:#141414;border:1px solid #262626;
  box-shadow:0 10px 30px -8px rgba(34,197,94,0.20),inset 0 1px 0 rgba(255,255,255,0)}
.dt-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.dt-title{font-size:clamp(30px,5.4vw,54px);line-height:1.1;margin:0 0 12px;font-weight:800;letter-spacing:-.03em}
.dt-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.dt-subtitle{margin:0;color:#a3a3a3;font-size:15px;line-height:1.7}

/* Helper */
.dt-helper{border-radius:24px;padding:20px 22px;margin-bottom:26px}
.dt-helper-title{margin:0 0 14px;font-size:14px;font-weight:700;color:#f5f5f5}
.dt-chips{display:flex;flex-wrap:wrap;gap:8px}
.dt-chip{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:10px 15px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,transform .15s,box-shadow .25s}
.dt-chip:hover{background:#1a1a1a}
.dt-chip:active{transform:scale(.97)}
.dt-chip.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 10px 24px -10px rgba(34,197,94,0.24)}
.dt-chip-ghost{border-style:dashed}
.dt-chip:focus-visible,.dt-btn:focus-visible,.dt-card:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.dt-answer{overflow:hidden}
.dt-answer-in{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:16px;padding:14px 16px;border-radius:16px;
  color:#4ade80;font-size:13px;line-height:1.6;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.dt-answer-in strong{color:#f5f5f5}
.dt-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:12px;padding:10px 15px;font-size:12px;font-weight:800;cursor:pointer;transition:transform .15s,box-shadow .3s}
.dt-btn:active{transform:scale(.98)}
.dt-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 12px 28px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.dt-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.dt-btn-primary:hover::after{transform:translateX(120%)}

/* Cards */
.dt-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px;perspective:1200px}
.dt-grid>.dt-card{grid-column:span 2}
.dt-grid>.dt-card:nth-child(n+4){grid-column:span 3}
.dt-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;text-align:left;min-width:0;padding:26px 24px;border-radius:26px;overflow:hidden;
  color:#f5f5f5;cursor:pointer;will-change:transform;transition:border-color .3s,box-shadow .3s}
.dt-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.dt-card:hover,.dt-card.hl{border-color:rgba(var(--accent-rgb),.6);box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),0 0 40px -10px rgba(var(--accent-rgb),.5),inset 0 1px 0 rgba(255,255,255,0)}
.dt-card.hl{animation:dtGlow 1.6s ease-in-out infinite}
.dt-spot{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;
  background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(var(--accent-rgb),.24),transparent 65%)}
.dt-card:hover .dt-spot{opacity:1}
.dt-key{position:absolute;top:18px;right:18px;display:grid;place-items:center;width:24px;height:24px;border-radius:8px;font-size:11px;font-weight:800;
  color:#a3a3a3;background:#1a1a1a;border:1px solid #262626}
.dt-icon{position:relative;display:grid;place-items:center;width:56px;height:56px;margin-bottom:18px;border-radius:18px;font-size:26px;
  background:rgba(var(--accent-rgb),.14);border:1px solid rgba(var(--accent-rgb),.4);transition:transform .3s,box-shadow .3s}
.dt-card:hover .dt-icon{transform:rotate(-5deg) scale(1.08);box-shadow:0 10px 26px -8px rgba(var(--accent-rgb),.55)}
.dt-card-title{position:relative;font-size:20px;font-weight:800;letter-spacing:-.02em;margin-bottom:8px;transition:color .25s}
.dt-card:hover .dt-card-title,.dt-card.hl .dt-card-title{color:var(--accent)}
.dt-card-desc{position:relative;font-size:13px;line-height:1.65;color:#a3a3a3;margin-bottom:22px}
.dt-card-cta{position:relative;display:inline-flex;align-items:center;gap:8px;margin-top:auto;font-size:13px;font-weight:800;color:var(--accent);transition:gap .25s}
.dt-card:hover .dt-card-cta{gap:13px}
.dt-card-arrow{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;font-size:12px;background:rgba(var(--accent-rgb),.14);border:1px solid rgba(var(--accent-rgb),.45);transition:all .25s}
.dt-card:hover .dt-card-arrow{background:var(--accent);color:#f5f5f5;border-color:var(--accent)}

.dt-tip{margin:22px 0 0;text-align:center;color:#a3a3a3;font-size:12px}
.dt-tip kbd{display:inline-block;min-width:20px;padding:2px 6px;border-radius:6px;font:700 11px 'DM Sans',sans-serif;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626}

/* Divider */
.dt-divider{display:flex;align-items:center;gap:16px;margin:56px 0 28px}
.dt-divider-line{flex:1;height:1px;background:#141414}
.dt-divider-label{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;white-space:nowrap}

/* Toast */
.dt-toast{position:fixed;z-index:1200;left:50%;bottom:28px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:12px 18px;border-radius:14px;
  font-size:13px;font-weight:700;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);
  -webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 20px 50px -15px rgba(0,0,0,0.40)}
.dt-spinner{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;animation:dtSpin .7s linear infinite}

@keyframes dtSpin{to{transform:rotate(360deg)}}
@keyframes dtGlow{0%,100%{box-shadow:0 30px 80px -20px rgba(15,23,42,0.1),0 0 30px -8px rgba(var(--accent-rgb),.4)}50%{box-shadow:0 30px 80px -20px rgba(15,23,42,0.1),0 0 56px -4px rgba(var(--accent-rgb),.75)}}

@media (max-width:900px){
  .dt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .dt-grid>.dt-card,.dt-grid>.dt-card:nth-child(n+4){grid-column:auto}
  .dt-grid>.dt-card:last-child{grid-column:1/-1}
}
@media (max-width:540px){
  .dt-root{padding:26px 11px 80px}
  .dt-grid{grid-template-columns:1fr;gap:14px}
  .dt-grid>.dt-card:last-child{grid-column:auto}
  .dt-helper{padding:16px}
  .dt-tip{display:none}
  .dt-divider-label{white-space:normal;text-align:center}
}
@media (prefers-reduced-motion:reduce){
  .dt-root *,.dt-root *::before,.dt-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
