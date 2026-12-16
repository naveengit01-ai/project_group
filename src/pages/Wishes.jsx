import { BASE_URL } from "../api";
import { createSongPlayer, createWishMusic, defaultMoodFor, resolveWishMood } from "../lib/wishMusic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarDays,
  Clock,
  Gift,
  Heart,
  Image as ImageIcon,
  ImageOff,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  VolumeX,
  X,
} from "lucide-react";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const API_BASE_URL = BASE_URL;
const MUSIC_PREF_KEY = "dwjd:wishMusic";

// --------------------------------------------------
// OCCASION THEMES
// Each occasion gets its own palette, wording, motion,
// music mood and interactive keepsake.
// --------------------------------------------------

const PALETTES = {
  party: {
    bg1: "#1a0b2e", bg2: "#45104e",
    glow1: "rgba(244,114,182,.35)", glow2: "rgba(251,191,36,.22)",
    c1: "#fda4af", c2: "#fcd34d",
    confetti: ["#f472b6", "#fbbf24", "#60a5fa", "#a78bfa", "#34d399"],
  },
  romantic: {
    bg1: "#1f0a14", bg2: "#4a1230",
    glow1: "rgba(244,63,94,.32)", glow2: "rgba(253,224,71,.18)",
    c1: "#fda4af", c2: "#fde68a",
    confetti: ["#fb7185", "#fda4af", "#fde68a", "#fff1f2", "#f472b6"],
  },
  achievement: {
    bg1: "#0b1226", bg2: "#1e2a5a",
    glow1: "rgba(250,204,21,.25)", glow2: "rgba(96,165,250,.25)",
    c1: "#fde68a", c2: "#93c5fd",
    confetti: ["#fde047", "#facc15", "#93c5fd", "#e0e7ff", "#fb923c"],
  },
  career: {
    bg1: "#06162a", bg2: "#0b3a5a",
    glow1: "rgba(34,211,238,.28)", glow2: "rgba(129,140,248,.25)",
    c1: "#67e8f9", c2: "#a5b4fc",
    confetti: ["#22d3ee", "#818cf8", "#fde047", "#f0abfc", "#ffffff"],
  },
  baby: {
    bg1: "#0f1d3a", bg2: "#3a2a5a",
    glow1: "rgba(125,211,252,.28)", glow2: "rgba(249,168,212,.28)",
    c1: "#bae6fd", c2: "#fbcfe8",
    confetti: ["#bae6fd", "#fbcfe8", "#fde68a", "#c4b5fd", "#ffffff"],
  },
  warm: {
    bg1: "#2a1206", bg2: "#5a2a0b",
    glow1: "rgba(251,146,60,.3)", glow2: "rgba(253,224,71,.2)",
    c1: "#fdba74", c2: "#fde68a",
    confetti: ["#fb923c", "#fbbf24", "#fde68a", "#f87171", "#ffffff"],
  },
  festival: {
    bg1: "#230a2e", bg2: "#5a1045",
    glow1: "rgba(251,146,60,.3)", glow2: "rgba(217,70,239,.28)",
    c1: "#fdba74", c2: "#f0abfc",
    confetti: ["#fb923c", "#f0abfc", "#fde047", "#f472b6", "#34d399"],
  },
  calm: {
    bg1: "#0b1020", bg2: "#1b2340",
    glow1: "rgba(129,140,248,.22)", glow2: "rgba(148,163,184,.16)",
    c1: "#e2e8f0", c2: "#a5b4fc",
    confetti: ["#e2e8f0", "#c7d2fe"],
  },
  sunny: {
    bg1: "#10240f", bg2: "#3a4a0b",
    glow1: "rgba(250,204,21,.28)", glow2: "rgba(134,239,172,.2)",
    c1: "#fde047", c2: "#86efac",
    confetti: ["#fde047", "#86efac", "#fb923c", "#ffffff", "#facc15"],
  },
  gratitude: {
    bg1: "#1a1030", bg2: "#2e1a4a",
    glow1: "rgba(252,211,77,.22)", glow2: "rgba(249,168,212,.22)",
    c1: "#fcd34d", c2: "#f9a8d4",
    confetti: ["#fcd34d", "#f9a8d4", "#c4b5fd", "#ffffff"],
  },
  fresh: {
    bg1: "#06201a", bg2: "#0b3a30",
    glow1: "rgba(52,211,153,.28)", glow2: "rgba(45,212,191,.22)",
    c1: "#6ee7b7", c2: "#5eead4",
    confetti: ["#34d399", "#5eead4", "#fde68a", "#ffffff"],
  },
};

const makeTheme = (palette, extra) => ({
  count: 20,
  burst: true,
  calm: false,
  keepsake: "love",
  footer: "Keep smiling",
  coverSub: "Someone made a moment just for you.",
  ...PALETTES[palette],
  ...extra,
});

const THEMES = {
  Birthday: makeTheme("party", {
    emoji: "🎂", greeting: "Happy Birthday", sub: "Today is all about you.",
    motion: "rise", glyphs: ["🎈", "🎉", "✨", "🎊"], count: 24, keepsake: "cake",
  }),
  Wedding: makeTheme("romantic", {
    emoji: "💍", greeting: "Congratulations on your wedding", sub: "Here’s to a lifetime together.",
    motion: "fall", glyphs: ["🌸", "💗", "✨", "🤍"],
  }),
  "Wedding Anniversary": makeTheme("romantic", {
    emoji: "❤️", greeting: "Happy Anniversary", sub: "Celebrating your love story.",
    motion: "fall", glyphs: ["🌹", "💗", "✨", "❤️"],
  }),
  Engagement: makeTheme("romantic", {
    emoji: "💐", greeting: "Congratulations on your engagement", sub: "A beautiful new chapter begins.",
    motion: "fall", glyphs: ["💐", "💗", "✨", "🌸"],
  }),
  Graduation: makeTheme("achievement", {
    emoji: "🎓", greeting: "Congratulations, graduate", sub: "You earned every bit of this.",
    motion: "rise", glyphs: ["⭐", "🎓", "✨"],
  }),
  "New Job": makeTheme("career", {
    emoji: "💼", greeting: "Congratulations on your new job", sub: "Big things are ahead.",
    motion: "rise", glyphs: ["✨", "⭐", "💼"],
  }),
  Promotion: makeTheme("career", {
    emoji: "🚀", greeting: "Congratulations on your promotion", sub: "Hard work, recognised.",
    motion: "rise", glyphs: ["🚀", "✨", "⭐"],
  }),
  "Baby Shower": makeTheme("baby", {
    emoji: "👶", greeting: "Celebrating the little one", sub: "So much love is on its way.",
    motion: "rise", glyphs: ["🫧", "⭐", "☁️", "🍼"],
  }),
  "Newborn / Naming Ceremony": makeTheme("baby", {
    emoji: "🍼", greeting: "Welcome, little one", sub: "A new life, a lot of joy.",
    motion: "rise", glyphs: ["🫧", "⭐", "☁️", "🍼"],
  }),
  Housewarming: makeTheme("warm", {
    emoji: "🏡", greeting: "Happy housewarming", sub: "May your new home be full of warmth.",
    motion: "fall", glyphs: ["✨", "🏡", "🔑"],
  }),
  Retirement: makeTheme("achievement", {
    emoji: "🌟", greeting: "Happy retirement", sub: "You’ve earned every moment of rest.",
    motion: "rise", glyphs: ["🌟", "✨", "⭐"],
  }),
  Festival: makeTheme("festival", {
    emoji: "🎉", greeting: "Happy festival", sub: "Wishing you light and joy.",
    motion: "rise", glyphs: ["🪔", "✨", "🎆", "🎉"], count: 24,
  }),
  "Memorial / In Loving Memory": makeTheme("calm", {
    emoji: "🕊️", greeting: "Holding you close", sub: "In loving memory, always remembered.",
    motion: "float", glyphs: ["✦", "·", "✧", "🕊️"], burst: false, calm: true, count: 16,
    coverSub: "Someone wanted you to have this.",
    keepsake: "candle", footer: "Always in our hearts",
  }),
  "Get Well Soon": makeTheme("sunny", {
    emoji: "🌻", greeting: "Get well soon", sub: "Sending you strength and sunshine.",
    motion: "fall", glyphs: ["🌻", "🌼", "✨"],
  }),
  "Thank You": makeTheme("gratitude", {
    emoji: "🙏", greeting: "Thank you", sub: "Your kindness matters more than you know.",
    motion: "fall", glyphs: ["💛", "✨", "🌸"],
  }),
  "Just Because": makeTheme("fresh", {
    emoji: "💚", greeting: "Thinking of you", sub: "No reason needed.",
    motion: "float", glyphs: ["💚", "✨", "🍃"],
  }),
  Other: makeTheme("party", {
    emoji: "✨", greeting: "A special wish", sub: "Made with you in mind.",
    motion: "rise", glyphs: ["✨", "⭐", "💫"],
  }),
};

const DEFAULT_THEME = THEMES.Other;
const getTheme = (type) => THEMES[type] || DEFAULT_THEME;

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const formatDate = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
};

const getCountdown = (target) => {
  const difference = new Date(target).getTime() - Date.now();

  if (!Number.isFinite(difference) || difference <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }

  return {
    expired: false,
    days: Math.floor(difference / (1000 * 60 * 60 * 24)),
    hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((difference / (1000 * 60)) % 60),
    seconds: Math.floor((difference / 1000) % 60),
  };
};

// Deterministic pseudo-random so particles don't jump between renders.
const rnd = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

// Split text into user-perceived characters (keeps emoji intact).
const toGraphemes = (text) => {
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    return Array.from(new Intl.Segmenter().segment(text), (s) => s.segment);
  }
  return Array.from(text);
};

const readMusicPref = () => {
  try {
    return window.localStorage.getItem(MUSIC_PREF_KEY) !== "off";
  } catch {
    return true;
  }
};

const saveMusicPref = (on) => {
  try {
    window.localStorage.setItem(MUSIC_PREF_KEY, on ? "on" : "off");
  } catch {
    // Storage can be unavailable (private mode); the toggle still works.
  }
};

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.(REDUCED_QUERY).matches
  );

  useEffect(() => {
    const mq = window.matchMedia?.(REDUCED_QUERY);
    if (!mq) return undefined;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return reduced;
}

// --------------------------------------------------
// MEDIA URL HANDLING
//
// Why images showed as broken:
// Media is stored on Google Drive. Plain Drive links
// (uc?export=view / webContentLink) are often refused
// when used inside an <img> tag: the file isn't shared as
// "Anyone with the link", Drive throttles hot-linking, or
// it answers with an HTML page instead of image bytes.
// The browser then shows the broken-image icon + alt text.
//
// Fix: try Drive's thumbnail endpoints first (built for
// embedding), fall back through other URLs, never send a
// referrer, and show a friendly tile if everything fails.
// --------------------------------------------------

const getDriveId = (item) => {
  if (item?.driveFileId) return item.driveFileId;
  const url = item?.url || "";
  const match = url.match(/[?&]id=([\w-]+)/) || url.match(/\/d\/([\w-]+)/);
  return match ? match[1] : null;
};

const getImageCandidates = (item) => {
  const id = getDriveId(item);
  const list = [item.thumbnailUrl, item.previewUrl];

  if (id) {
    list.push(
      `https://drive.google.com/thumbnail?id=${id}&sz=w1600`,
      `https://lh3.googleusercontent.com/d/${id}=w1600`
    );
  }

  list.push(item.url);

  if (id) {
    list.push(`https://drive.google.com/uc?export=view&id=${id}`);
  }

  return [...new Set(list.filter(Boolean))];
};

const getOriginalLink = (item) => {
  const id = getDriveId(item);
  return id ? `https://drive.google.com/file/d/${id}/view` : item.url;
};

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.wx-root { font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif; -webkit-tap-highlight-color: transparent; }
.wx-display { font-family: 'Fraunces', Georgia, serif; font-optical-sizing: auto; }
.wx-hand { font-family: 'Caveat', 'Segoe Print', cursive; }

/* ---------- background ---------- */
.wx-aurora { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; background: linear-gradient(160deg, var(--bg1), var(--bg2)); }
.wx-aurora::before, .wx-aurora::after { content: ""; position: absolute; width: 80vmax; height: 80vmax; border-radius: 50%; will-change: transform; }
.wx-aurora::before { background: radial-gradient(circle, var(--glow1), transparent 62%); top: -35vmax; left: -25vmax; animation: wx-drift1 22s ease-in-out infinite alternate; }
.wx-aurora::after { background: radial-gradient(circle, var(--glow2), transparent 62%); bottom: -40vmax; right: -30vmax; animation: wx-drift2 27s ease-in-out infinite alternate; }
@keyframes wx-drift1 { to { transform: translate(22vw, 16vh) scale(1.15); } }
@keyframes wx-drift2 { to { transform: translate(-18vw, -14vh) scale(1.1); } }

.wx-stars { position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background-image:
    radial-gradient(1.2px 1.2px at 20px 30px, rgba(255,255,255,.7), transparent),
    radial-gradient(1px 1px at 120px 90px, rgba(255,255,255,.5), transparent),
    radial-gradient(1.4px 1.4px at 200px 160px, rgba(255,255,255,.6), transparent),
    radial-gradient(1px 1px at 60px 200px, rgba(255,255,255,.45), transparent);
  background-size: 240px 240px; animation: wx-twinkle 5s ease-in-out infinite alternate; }
@keyframes wx-twinkle { from { opacity: .35; } to { opacity: .9; } }

.wx-spot { position: fixed; inset: 0; z-index: 1; pointer-events: none; background: radial-gradient(520px circle at var(--mx, 50%) var(--my, 30%), rgba(255,255,255,.07), transparent 60%); }

/* ---------- surfaces ---------- */
.wx-grad { background-image: linear-gradient(90deg, var(--c1), var(--c2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wx-shimmer { background-image: linear-gradient(100deg, var(--c1) 0%, var(--c2) 35%, #fff 50%, var(--c2) 65%, var(--c1) 100%); background-size: 250% 100%; }
.wx-btn { background: linear-gradient(90deg, var(--c1), var(--c2)); color: #1a1026; box-shadow: 0 14px 38px -12px var(--c1); }
.wx-glass { background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.14); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }

/* ---------- ambient particles ---------- */
.wx-p { position: absolute; will-change: transform; animation-iteration-count: infinite; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.22)); }
.wx-p-fall { animation-name: wx-fall; animation-timing-function: linear; }
.wx-p-rise { animation-name: wx-rise; animation-timing-function: linear; }
.wx-p-float { animation-name: wx-float; animation-timing-function: ease-in-out; }
@keyframes wx-fall { 0% { transform: translate3d(0,-12vh,0) rotate(0); } 50% { transform: translate3d(34px,55vh,0) rotate(180deg); } 100% { transform: translate3d(-22px,112vh,0) rotate(360deg); } }
@keyframes wx-rise { 0% { transform: translate3d(0,112vh,0) rotate(-8deg); } 50% { transform: translate3d(28px,50vh,0) rotate(8deg); } 100% { transform: translate3d(-14px,-14vh,0) rotate(-6deg); } }
@keyframes wx-float { 0%,100% { transform: translate3d(0,0,0); opacity: .15; } 50% { transform: translate3d(14px,-42px,0); opacity: .85; } }

/* ---------- envelope ---------- */
.wx-env { position: relative; display: block; width: min(290px, 78vw); aspect-ratio: 3 / 2; margin: 0 auto; perspective: 1000px; background: none; border: 0; padding: 0; cursor: pointer; }
.wx-env > span { position: absolute; display: block; }
.wx-env-shadow { left: 10%; right: 10%; bottom: -30px; height: 18px; border-radius: 50%; background: rgba(0,0,0,.5); filter: blur(10px); }
.wx-env-back { inset: 0; border-radius: 14px; background: linear-gradient(160deg, #eadfce, #cfbb9e); box-shadow: 0 30px 60px -20px rgba(0,0,0,.7), 0 0 90px -18px var(--c1); }
.wx-env-letter { left: 7%; right: 7%; top: 7%; height: 86%; z-index: 2; border-radius: 10px; background: #fffdf8; box-shadow: 0 6px 18px rgba(0,0,0,.18); display: flex !important; flex-direction: column; align-items: center; padding-top: 9%; gap: 9px; }
.wx-env-letter-emoji { font-size: clamp(30px, 9vw, 42px); line-height: 1; }
.wx-env-line { display: block; width: 60%; height: 6px; border-radius: 9px; background: linear-gradient(90deg, var(--c1), var(--c2)); opacity: .6; }
.wx-env-line.short { width: 38%; }
.wx-env-front { inset: 0; z-index: 3; border-radius: 14px; background: linear-gradient(135deg, var(--glow1), var(--glow2)), linear-gradient(200deg, #f7efe3, #e3d1b6); clip-path: polygon(0 0, 50% 54%, 100% 0, 100% 100%, 0 100%); }
.wx-env-flap { left: 0; right: 0; top: 0; height: 58%; z-index: 4; transform-origin: 50% 0; border-radius: 14px 14px 0 0; background: linear-gradient(135deg, var(--glow2), var(--glow1)), linear-gradient(180deg, #efe4d2, #d6c2a4); clip-path: polygon(0 0, 100% 0, 50% 100%); }
.wx-env-seal { left: 50%; top: 58%; z-index: 5; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; display: flex !important; align-items: center; justify-content: center; font-size: 24px; color: #1a1026;
  background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.6), transparent 42%), linear-gradient(135deg, var(--c1), var(--c2));
  box-shadow: 0 8px 18px rgba(0,0,0,.35), inset 0 -4px 8px rgba(0,0,0,.18), 0 0 0 4px rgba(255,255,255,.25);
  animation: wx-seal-pulse 2.4s ease-in-out infinite; }
@keyframes wx-seal-pulse { 0%,100% { box-shadow: 0 8px 18px rgba(0,0,0,.35), inset 0 -4px 8px rgba(0,0,0,.18), 0 0 0 4px rgba(255,255,255,.25); } 50% { box-shadow: 0 8px 18px rgba(0,0,0,.35), inset 0 -4px 8px rgba(0,0,0,.18), 0 0 0 10px rgba(255,255,255,0); } }

.wx-env.is-opening .wx-env-seal { animation: wx-seal-pop .4s ease-in forwards; }
.wx-env.is-opening .wx-env-flap { animation: wx-flap-open .6s .3s cubic-bezier(.5,0,.3,1) forwards; }
.wx-env.is-opening .wx-env-letter { animation: wx-letter-up .75s .8s cubic-bezier(.2,.8,.2,1) forwards; }
@keyframes wx-seal-pop { 0% { transform: scale(1); } 40% { transform: scale(1.3) rotate(-12deg); } 100% { transform: scale(0) rotate(30deg); opacity: 0; } }
@keyframes wx-flap-open { 0% { transform: rotateX(0); z-index: 4; } 49% { z-index: 4; } 50% { z-index: 1; } 100% { transform: rotateX(180deg); z-index: 1; } }
@keyframes wx-letter-up { to { transform: translateY(-58%); } }

/* ---------- motion helpers ---------- */
@keyframes wx-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
@keyframes wx-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-9px) rotate(-2deg); } 40% { transform: translateX(9px) rotate(2deg); } 60% { transform: translateX(-5px); } 80% { transform: translateX(5px); } }
@keyframes wx-tick { from { transform: translateY(-35%) rotateX(70deg); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes wx-in { from { opacity: 0; transform: translateY(26px) scale(.98); filter: blur(6px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes wx-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wx-cover-out { 0% { opacity: 1; transform: scale(1); filter: none; } 100% { opacity: 0; transform: scale(1.15); filter: blur(10px); } }
@keyframes wx-burst { 0% { transform: translate(-50%,-50%) scale(.4) rotate(0); opacity: 0; } 4% { opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + 140px)) rotate(var(--r)) scale(1); opacity: 0; } }
@keyframes wx-glow-ring { 0% { transform: translate(-50%,-50%) scale(.2); opacity: 0; } 5% { opacity: .8; } 100% { transform: translate(-50%,-50%) scale(5); opacity: 0; } }
@keyframes wx-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@keyframes wx-sheen { from { background-position: 125% 0; } to { background-position: -125% 0; } }
@keyframes wx-char { from { opacity: 0; transform: translateY(.55em) rotate(10deg) scale(.6); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes wx-pop { from { opacity: 0; transform: scale(.7) translateY(10px); filter: blur(8px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes wx-spin { to { transform: rotate(360deg); } }
@keyframes wx-blink { 50% { opacity: 0; } }
@keyframes wx-spark { 0% { transform: translate(-50%,-50%) scale(.3); opacity: 1; } 100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--r)) scale(1); opacity: 0; } }
@keyframes wx-final { 0% { transform: scale(1.9); opacity: 0; } 25% { opacity: .95; } 100% { transform: scale(.55); opacity: 0; } }
@keyframes wx-beat { 0%,100% { transform: scale(1); } 15% { transform: scale(1.08); } 30% { transform: scale(.98); } 45% { transform: scale(1.05); } }
@keyframes wx-eq { 0%,100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }
@keyframes wx-develop { from { filter: sepia(.9) brightness(1.6) blur(6px); opacity: .3; } to { filter: none; opacity: 1; } }

.wx-bob { animation: wx-bob 4s ease-in-out infinite; }
.wx-shake { animation: wx-shake .5s ease; }
.wx-tick { animation: wx-tick .4s cubic-bezier(.2,.8,.2,1) both; }
.wx-in { opacity: 0; animation: wx-in .9s cubic-bezier(.2,.7,.2,1) forwards; }
.wx-fade { animation: wx-fade .6s ease both; }
.wx-cover-out { animation: wx-cover-out .6s 1.3s ease-in forwards; pointer-events: none; }
.wx-burst { position: fixed; left: 50%; top: 40%; opacity: 0; animation: wx-burst 1.9s cubic-bezier(.15,.8,.3,1) both; pointer-events: none; z-index: 50; }
.wx-glow-ring { position: fixed; left: 50%; top: 40%; width: 120px; height: 120px; border-radius: 9999px; border: 2px solid var(--c1); opacity: 0; animation: wx-glow-ring 2.2s ease-out both; pointer-events: none; z-index: 50; }
.wx-skel { background: linear-gradient(90deg, rgba(255,255,255,.06), rgba(255,255,255,.16), rgba(255,255,255,.06)); background-size: 200% 100%; animation: wx-shimmer 1.5s linear infinite; }
.wx-char { display: inline-block; opacity: 0; animation: wx-char .75s cubic-bezier(.2,.8,.2,1.2) forwards; }
.wx-name { display: block; animation: wx-pop .9s cubic-bezier(.2,.8,.2,1) both, wx-sheen 6s linear infinite; }
.wx-caret { display: inline-block; width: 2px; height: 1.05em; margin-left: 2px; vertical-align: -0.15em; background: var(--c1); animation: wx-blink 1s steps(1) infinite; }
.wx-spark { position: fixed; pointer-events: none; z-index: 55; animation: wx-spark 1.05s cubic-bezier(.2,.8,.3,1) forwards; }
.wx-final { font-size: 42vmin; font-weight: 800; line-height: 1; animation: wx-final 1s ease-out forwards; }
.wx-beat { animation: wx-beat 1.6s ease-in-out infinite; }
.wx-tilt { transition: transform .3s ease-out; transform-style: preserve-3d; }

/* ---------- hero halo ---------- */
.wx-halo { position: relative; width: 132px; height: 132px; margin: 0 auto; display: flex; align-items: center; justify-content: center; }
.wx-halo::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(from 0deg, var(--c1), var(--c2), transparent 55%, var(--c1)); -webkit-mask: radial-gradient(circle, transparent 60%, #000 62%); mask: radial-gradient(circle, transparent 60%, #000 62%); animation: wx-spin 7s linear infinite; opacity: .85; }
.wx-halo::after { content: ""; position: absolute; inset: 14px; border-radius: 50%; background: radial-gradient(circle, var(--glow1), transparent 70%); }

/* ---------- polaroids ---------- */
.wx-polaroid { background: #fffdf8; padding: 10px 10px 0; border-radius: 6px; box-shadow: 0 28px 50px -22px rgba(0,0,0,.8); transform: rotate(var(--rot)); transition: transform .45s cubic-bezier(.2,.8,.2,1), box-shadow .45s; }
.wx-polaroid:hover { transform: rotate(0) translateY(-8px) scale(1.02); box-shadow: 0 40px 70px -24px rgba(0,0,0,.85); }
.wx-develop { animation: wx-develop 1.8s ease-out both; }

/* ---------- birthday cake ---------- */
.wx-cake { position: relative; width: 220px; margin: 0 auto; }
.wx-candles { position: relative; z-index: 2; display: flex; justify-content: center; align-items: flex-end; gap: 20px; height: 76px; margin-bottom: -4px; }
.wx-candle { position: relative; width: 12px; height: 44px; border: 0; padding: 0; border-radius: 4px; cursor: pointer; background: repeating-linear-gradient(45deg, #fff 0 6px, var(--c1) 6px 12px); box-shadow: inset -3px 0 0 rgba(0,0,0,.08); }
.wx-candle::before { content: ""; position: absolute; inset: -34px -10px -6px; }
.wx-candle.tall { width: 18px; height: 70px; background: linear-gradient(90deg, #f8fafc, #e2e8f0); }
.wx-flame { position: absolute; left: 50%; bottom: 100%; width: 14px; height: 24px; margin: 0 0 3px -7px; border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; transform-origin: 50% 100%;
  background: radial-gradient(circle at 50% 72%, #fff 0 16%, #fde047 30%, #fb923c 62%, rgba(251,146,60,0) 72%);
  box-shadow: 0 0 26px 8px rgba(253,186,116,.45); animation: wx-flicker .9s ease-in-out infinite alternate; transition: opacity .25s, transform .25s; }
.wx-flame.is-out { opacity: 0; transform: scale(.2) translateY(6px); animation: none; }
.wx-flame.is-new { animation: wx-ignite .6s ease-out, wx-flicker .9s .6s ease-in-out infinite alternate; }
@keyframes wx-flicker { 0% { transform: rotate(-3deg) scaleY(1); } 50% { transform: rotate(2deg) scaleY(1.1); } 100% { transform: rotate(-1deg) scaleY(.93); } }
@keyframes wx-ignite { from { transform: scale(0); opacity: 0; } 60% { transform: scale(1.3); opacity: 1; } to { transform: scale(1); } }
.wx-smoke { position: absolute; left: 50%; bottom: 100%; width: 10px; height: 10px; margin-left: -5px; border-radius: 50%; background: rgba(226,232,240,.6); filter: blur(3px); animation: wx-smoke 1.6s ease-out forwards; pointer-events: none; }
@keyframes wx-smoke { 0% { transform: translate(0,0) scale(.6); opacity: .8; } 100% { transform: translate(10px,-64px) scale(2.8); opacity: 0; } }
.wx-icing { position: relative; z-index: 1; height: 26px; border-radius: 14px 14px 6px 6px; background: #fff7ed; }
.wx-icing::after { content: ""; position: absolute; top: 100%; left: 0; right: 0; height: 16px; background: radial-gradient(circle at 10px 0, #fff7ed 9px, transparent 10px) 0 0 / 27px 16px repeat-x; }
.wx-sponge { height: 72px; margin-top: -6px; border-radius: 0 0 12px 12px; background: radial-gradient(circle at 30% 60%, rgba(255,255,255,.5) 2px, transparent 3px) 0 0 / 26px 22px, linear-gradient(180deg, var(--c1), var(--c2)); box-shadow: inset 0 -10px 0 rgba(0,0,0,.12); }
.wx-plate { height: 14px; margin: -3px -20px 0; border-radius: 50%; background: rgba(255,255,255,.85); box-shadow: 0 12px 30px rgba(0,0,0,.45); }
.wx-candle-glow { position: absolute; left: 50%; top: 0; width: 240px; height: 240px; margin-left: -120px; margin-top: -90px; border-radius: 50%; background: radial-gradient(circle, rgba(253,186,116,.28), transparent 65%); pointer-events: none; transition: opacity .8s; }

/* ---------- music button ---------- */
.wx-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
.wx-eq i { display: block; width: 3px; height: 100%; border-radius: 2px; background: currentColor; transform-origin: 50% 100%; animation: wx-eq .9s ease-in-out infinite; }
.wx-eq i:nth-child(2) { animation-delay: -.3s; } .wx-eq i:nth-child(3) { animation-delay: -.6s; } .wx-eq i:nth-child(4) { animation-delay: -.15s; }

.wx-root :focus-visible { outline: 2px solid var(--c1); outline-offset: 3px; }

/* ---------- memory reel (slideshow) ---------- */
.wx-reel { position: relative; overflow: hidden; aspect-ratio: 4 / 5; max-height: 78vh; width: 100%; margin: 0 auto; border-radius: 28px; background: #05050a; box-shadow: 0 0 0 1px rgba(255,255,255,.12), 0 40px 90px -30px rgba(0,0,0,.9), 0 0 80px -30px var(--c1); user-select: none; -webkit-user-select: none; touch-action: manipulation; cursor: pointer; isolation: isolate; }
@media (min-width: 640px) { .wx-reel { aspect-ratio: 16 / 10; } }
.wx-reel-cinema { position: fixed; inset: 0; z-index: 70; max-height: none; aspect-ratio: auto; border-radius: 0; box-shadow: none; }
.wx-reel-slide { position: absolute; inset: 0; margin: 0; overflow: hidden; visibility: hidden; opacity: 0; z-index: 0; }
.wx-reel-slide.prev { visibility: visible; opacity: 1; z-index: 1; }
.wx-reel-slide.on { visibility: visible; opacity: 1; z-index: 2; animation: var(--fx-name, wx-fx-fade) 1.15s cubic-bezier(.22,.8,.2,1) both; }
.wx-reel-bg { position: absolute; inset: -8%; width: 116%; height: 116%; object-fit: cover; filter: blur(28px) saturate(1.3) brightness(.55); transform: scale(1.1); }
.wx-reel-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; transform: translate(var(--kx0), var(--ky0)) scale(var(--ks0)); transition: opacity .5s; filter: drop-shadow(0 20px 40px rgba(0,0,0,.55)); }
.wx-reel-slide.on .wx-reel-photo, .wx-reel-slide.prev .wx-reel-photo { animation: wx-kb var(--dur) linear both; }
.wx-reel-still .wx-reel-photo { animation: none !important; transform: none; }
.wx-reel-in { opacity: 0; animation: wx-fx-fade .9s ease forwards; }
.wx-reel-in:has(.wx-reel-cinema) { position: relative; z-index: 80; }
@keyframes wx-kb { from { transform: translate(var(--kx0), var(--ky0)) scale(var(--ks0)); } to { transform: translate(var(--kx1), var(--ky1)) scale(var(--ks1)); } }

.fx-fade { --fx-name: wx-fx-fade; } .fx-iris { --fx-name: wx-fx-iris; } .fx-slide { --fx-name: wx-fx-slide; }
.fx-flip { --fx-name: wx-fx-flip; } .fx-drop { --fx-name: wx-fx-drop; } .fx-zoom { --fx-name: wx-fx-zoom; }
.fx-wipe { --fx-name: wx-fx-wipe; } .fx-shutter { --fx-name: wx-fx-shutter; }
@keyframes wx-fx-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wx-fx-iris { from { clip-path: circle(0% at 50% 55%); } to { clip-path: circle(75% at 50% 55%); } }
@keyframes wx-fx-slide { from { transform: translateX(105%) skewX(-8deg); } to { transform: none; } }
@keyframes wx-fx-flip { from { transform: perspective(1200px) rotateY(-80deg); opacity: 0; transform-origin: 0 50%; } to { transform: none; opacity: 1; transform-origin: 0 50%; } }
@keyframes wx-fx-drop { 0% { transform: translateY(-110%) rotate(var(--tilt)) scale(.85); } 70% { transform: translateY(2%) rotate(calc(var(--tilt) * -.3)) scale(1); } 100% { transform: none; } }
@keyframes wx-fx-zoom { from { transform: scale(1.45); opacity: 0; filter: blur(10px); } to { transform: none; opacity: 1; filter: none; } }
@keyframes wx-fx-wipe { from { clip-path: polygon(0 0, 0 0, 0 100%, 0 100%); } to { clip-path: polygon(0 0, 130% 0, 100% 100%, 0 100%); } }
@keyframes wx-fx-shutter { from { clip-path: inset(50% 0 50% 0); } to { clip-path: inset(0 0 0 0); } }

.wx-reel-caption { position: absolute; inset: auto 0 0 0; padding: 70px 22px 46px; text-align: center; background: linear-gradient(transparent, rgba(0,0,0,.72)); pointer-events: none; }
.wx-reel-caption-text { display: inline-block; font-size: clamp(26px, 5vw, 38px); line-height: 1.1; color: #fff; text-shadow: 0 2px 18px rgba(0,0,0,.6); }
.wx-reel-slide.on .wx-reel-caption-text { animation: wx-caption 1s .6s cubic-bezier(.2,.8,.2,1) both; }
@keyframes wx-caption { from { opacity: 0; transform: translateY(14px) rotate(-3deg); letter-spacing: .12em; } to { opacity: 1; transform: rotate(-2deg); } }
.wx-reel-floater { position: absolute; bottom: 18%; z-index: 3; opacity: 0; pointer-events: none; animation: wx-floater 3.6s ease-out both; filter: drop-shadow(0 4px 10px rgba(0,0,0,.4)); }
@keyframes wx-floater { 0% { opacity: 0; transform: translateY(0) scale(.6); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(-220px) rotate(25deg) scale(1.1); } }

.wx-reel-end { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px; text-align: center; background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--c1) 35%, transparent), transparent 60%), radial-gradient(circle at 50% 110%, color-mix(in srgb, var(--c2) 40%, transparent), transparent 55%), #07070d; }
.wx-reel-fan { position: relative; width: min(70%, 380px); height: 38%; margin-bottom: 18px; }
.wx-reel-fan img { position: absolute; left: 50%; top: 50%; width: 38%; aspect-ratio: 4 / 5; object-fit: cover; border: 5px solid #fffdf8; border-bottom-width: 16px; border-radius: 4px; box-shadow: 0 18px 36px -12px rgba(0,0,0,.8); transform: translate(calc(-50% + var(--x)), -50%) rotate(var(--r)); }
.wx-reel-end.on .wx-reel-fan img { animation: wx-fan .8s cubic-bezier(.2,.9,.25,1.2) both; }
@keyframes wx-fan { from { opacity: 0; transform: translate(-50%, 10%) rotate(0) scale(.6); } to { opacity: 1; transform: translate(calc(-50% + var(--x)), -50%) rotate(var(--r)); } }
.wx-reel-end-emoji { font-size: 42px; }
.wx-reel-end-title { margin-top: 6px; font-size: clamp(22px, 4.2vw, 34px); font-weight: 800; color: #fff; }
.wx-reel-end-name { margin-top: 6px; font-size: clamp(20px, 3.6vw, 28px); font-weight: 800; }

.wx-reel-bars { position: absolute; top: 12px; left: 14px; right: 14px; z-index: 5; display: flex; gap: 5px; }
.wx-reel-bar { position: relative; flex: 1; height: 3px; overflow: hidden; border-radius: 3px; background: rgba(255,255,255,.28); }
.wx-reel-bar i { position: absolute; inset: 0; background: #fff; transform-origin: 0 50%; transform: scaleX(0); }
.wx-reel-fill { animation: wx-fill linear forwards; }
@keyframes wx-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.wx-reel-top { position: absolute; top: 24px; left: 16px; z-index: 5; }
.wx-reel-count { display: inline-block; padding: 4px 10px; border-radius: 999px; background: rgba(0,0,0,.4); font-size: 12px; font-weight: 700; color: rgba(255,255,255,.9); backdrop-filter: blur(6px); }
.wx-reel-controls { position: absolute; top: 22px; right: 14px; z-index: 5; display: flex; gap: 8px; }
.wx-reel-controls button { display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; border: 0; border-radius: 999px; background: rgba(0,0,0,.45); color: #fff; backdrop-filter: blur(6px); cursor: pointer; transition: background .2s, transform .2s; }
.wx-reel-controls button:hover { background: rgba(0,0,0,.65); transform: scale(1.06); }
.wx-reel-dots { position: absolute; bottom: 16px; left: 0; right: 0; z-index: 5; display: flex; justify-content: center; gap: 8px; }
.wx-reel-dots button { width: 8px; height: 8px; padding: 0; border: 0; border-radius: 999px; background: rgba(255,255,255,.45); cursor: pointer; transition: width .3s, background .3s; }
.wx-reel-dots button.on { width: 22px; background: var(--c1); }
.wx-reel-held { position: absolute; left: 50%; top: 50%; z-index: 6; display: flex; align-items: center; justify-content: center; width: 64px; height: 64px; margin: -32px 0 0 -32px; border-radius: 999px; background: rgba(0,0,0,.45); color: #fff; pointer-events: none; }
@media (prefers-reduced-motion: reduce) {
  .wx-reel-slide.on { animation-name: wx-fx-fade !important; animation-duration: .4s !important; }
  .wx-reel-photo, .wx-reel-caption-text, .wx-reel-fan img { animation: none !important; }
  .wx-reel-in { animation: none !important; opacity: 1 !important; }
}

@media (prefers-reduced-motion: reduce) {
  .wx-p, .wx-bob, .wx-shake, .wx-tick, .wx-fade, .wx-skel, .wx-burst, .wx-glow-ring, .wx-beat, .wx-eq i,
  .wx-aurora::before, .wx-aurora::after, .wx-stars, .wx-halo::before, .wx-env-seal, .wx-flame, .wx-smoke, .wx-spark, .wx-final, .wx-develop { animation: none !important; }
  .wx-burst, .wx-glow-ring, .wx-spark, .wx-final, .wx-smoke { display: none !important; }
  .wx-in, .wx-char, .wx-name { animation: none !important; opacity: 1 !important; }
  .wx-env.is-opening span, .wx-cover-out { animation-duration: .01s !important; animation-delay: 0s !important; }
  .wx-polaroid, .wx-tilt { transition: none !important; }
}
`;

// --------------------------------------------------
// SHARED UI
// --------------------------------------------------

function Particles({ theme }) {
  const items = useMemo(
    () =>
      Array.from({ length: theme.count }, (_, i) => {
        const dur = 11 + rnd(i + 1) * 12;
        return {
          id: i,
          glyph: theme.glyphs[i % theme.glyphs.length],
          left: rnd(i + 11) * 100,
          top: rnd(i + 23) * 100,
          size: 14 + rnd(i + 31) * 22,
          dur,
          delay: -rnd(i + 41) * dur,
          opacity: 0.35 + rnd(i + 53) * 0.5,
        };
      }),
    [theme]
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {items.map((p) => (
        <span
          key={p.id}
          className={`wx-p wx-p-${theme.motion}`}
          style={{
            left: `${p.left}%`,
            top: theme.motion === "float" ? `${p.top}%` : 0,
            fontSize: p.size,
            opacity: p.opacity,
            animationDuration: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
          }}
        >
          {p.glyph}
        </span>
      ))}
    </div>
  );
}

function ThemeShell({ theme, children }) {
  const spotRef = useRef(null);
  const frame = useRef(0);

  const vars = {
    "--bg1": theme.bg1,
    "--bg2": theme.bg2,
    "--glow1": theme.glow1,
    "--glow2": theme.glow2,
    "--c1": theme.c1,
    "--c2": theme.c2,
  };

  // A soft light that follows the mouse (desktop only).
  const onPointerMove = (event) => {
    if (event.pointerType !== "mouse" || !spotRef.current) return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      spotRef.current?.style.setProperty("--mx", `${clientX}px`);
      spotRef.current?.style.setProperty("--my", `${clientY}px`);
    });
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return (
    <div
      className="wx-root relative min-h-screen overflow-x-hidden text-white"
      style={vars}
      onPointerMove={onPointerMove}
    >
      <div aria-hidden="true" className="wx-aurora" />
      <div aria-hidden="true" className="wx-stars" />
      <div aria-hidden="true" className="wx-spot" ref={spotRef} />
      <Particles theme={theme} />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

function Burst({ theme, delay = 0 }) {
  const pieces = useMemo(() => {
    if (!theme.burst) return [];
    return Array.from({ length: 80 }, (_, i) => {
      const angle = rnd(i + 3) * Math.PI * 2;
      const dist = 140 + rnd(i + 9) * 400;
      return {
        id: i,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist - 90,
        r: (rnd(i + 17) - 0.5) * 900,
        w: 6 + rnd(i + 5) * 6,
        h: 8 + rnd(i + 7) * 10,
        round: i % 4 === 0,
        color: theme.confetti[i % theme.confetti.length],
        delay: rnd(i + 29) * 0.15,
      };
    });
  }, [theme]);

  return (
    <div aria-hidden="true">
      <span className="wx-glow-ring" style={{ animationDelay: `${delay}s` }} />
      {pieces.map((p) => (
        <span
          key={p.id}
          className="wx-burst"
          style={{
            "--x": `${p.x}px`,
            "--y": `${p.y}px`,
            "--r": `${p.r}deg`,
            width: p.w,
            height: p.round ? p.w : p.h,
            borderRadius: p.round ? "50%" : 2,
            background: p.color,
            animationDelay: `${delay + p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

// Glyphs that fly out from a point: taps, celebrations.
function useSparks(theme, reduced) {
  const [sparks, setSparks] = useState([]);
  const nextId = useRef(0);

  const spawn = useCallback(
    (x, y, { count = 7, glyphs = theme.glyphs, spread = 90, size = [14, 26] } = {}) => {
      if (reduced) return;

      const batch = Array.from({ length: count }, () => {
        nextId.current += 1;
        const id = nextId.current;
        const angle = Math.random() * Math.PI * 2;
        const dist = spread * (0.45 + Math.random() * 0.55);
        return {
          id,
          x,
          y,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - spread * 0.4,
          r: (Math.random() - 0.5) * 140,
          glyph: glyphs[id % glyphs.length],
          size: size[0] + Math.random() * (size[1] - size[0]),
        };
      });

      const ids = new Set(batch.map((b) => b.id));
      setSparks((list) => [...list.slice(-100), ...batch]);
      setTimeout(() => setSparks((list) => list.filter((s) => !ids.has(s.id))), 1150);
    },
    [theme, reduced]
  );

  const layer = (
    <div aria-hidden="true">
      {sparks.map((s) => (
        <span
          key={s.id}
          className="wx-spark"
          style={{
            left: s.x,
            top: s.y,
            fontSize: s.size,
            "--dx": `${s.dx}px`,
            "--dy": `${s.dy}px`,
            "--r": `${s.r}deg`,
          }}
        >
          {s.glyph}
        </span>
      ))}
    </div>
  );

  return [spawn, layer];
}

// Gentle 3D tilt toward the mouse (no effect on touch).
function Tilt({ children, className = "", max = 5 }) {
  const ref = useRef(null);

  const onMove = (event) => {
    if (event.pointerType !== "mouse" || !ref.current) return;
    if (window.matchMedia?.(REDUCED_QUERY).matches) return;
    const r = ref.current.getBoundingClientRect();
    const px = (event.clientX - r.left) / r.width - 0.5;
    const py = (event.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${-py * max}deg) rotateY(${px * max}deg)`;
  };

  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={`wx-tilt ${className}`}>
      {children}
    </div>
  );
}

function Envelope({ emoji, opening = false, locked = false, onClick, label, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`wx-env ${opening ? "is-opening" : "wx-bob"}`}
    >
      <span className="wx-env-shadow" />
      <span className="wx-env-back" />
      <span className="wx-env-letter">
        <span className="wx-env-letter-emoji">{emoji}</span>
        <span className="wx-env-line" />
        <span className="wx-env-line short" />
      </span>
      <span className="wx-env-front" />
      <span className="wx-env-flap" />
      <span className="wx-env-seal">
        {locked ? <LockKeyhole size={22} strokeWidth={2.4} /> : emoji}
      </span>
    </button>
  );
}

function SplitText({ text, start = 0, step = 0.03 }) {
  const words = useMemo(() => {
    let index = 0;
    return text.split(" ").map((word) =>
      toGraphemes(word).map((ch) => {
        index += 1;
        return { ch, delay: start + index * step };
      })
    );
  }, [text, start, step]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((chars, w) => (
          <span key={w}>
            <span className="inline-block whitespace-nowrap">
              {chars.map((c, i) => (
                <span key={i} className="wx-char" style={{ animationDelay: `${c.delay}s` }}>
                  {c.ch}
                </span>
              ))}
            </span>
            {w < words.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    </>
  );
}

function LoadingScreen() {
  return (
    <ThemeShell theme={DEFAULT_THEME}>
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="text-center">
          <div className="wx-halo">
            <span className="relative z-10 text-5xl">✉️</span>
          </div>
          <p className="mt-6 text-sm font-semibold text-white/80">
            Preparing your surprise...
          </p>
        </div>
      </main>
    </ThemeShell>
  );
}

function ErrorScreen({ message, onRetry }) {
  return (
    <ThemeShell theme={DEFAULT_THEME}>
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="wx-glass wx-fade w-full max-w-md rounded-3xl p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
            <AlertCircle size={30} />
          </div>

          <h1 className="wx-display mt-6 text-2xl font-extrabold text-white">
            We couldn’t open this page
          </h1>

          <p className="mt-3 text-sm leading-7 text-white/70">{message}</p>

          {onRetry && (
            <button
              onClick={onRetry}
              className="wx-btn mt-7 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition hover:-translate-y-0.5 active:scale-[.98]"
            >
              <RefreshCw size={16} />
              Try again
            </button>
          )}
        </div>
      </main>
    </ThemeShell>
  );
}

// --------------------------------------------------
// LOCKED STATE: build anticipation
// --------------------------------------------------

const HINTS = [
  "Tap the envelope if you’re curious…",
  "Not yet. No peeking! 🤫",
  "Good things take a little time.",
  "Still sealed. Almost there…",
  "We promise it’s worth the wait.",
];

function CountdownBox({ value, label }) {
  return (
    <div className="wx-glass min-w-0 rounded-2xl px-2 py-4 text-center shadow-lg [perspective:400px] sm:px-5 sm:py-6">
      <p
        key={value}
        className="wx-tick wx-display text-3xl font-extrabold tabular-nums text-white sm:text-5xl"
      >
        {String(value).padStart(2, "0")}
      </p>
      <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-white/50 sm:text-xs">
        {label}
      </p>
    </div>
  );
}

function LockedWish({ wish, countdown, theme }) {
  const [nudge, setNudge] = useState(0);
  const hint = HINTS[nudge % HINTS.length];

  const finalSeconds =
    !countdown.expired &&
    countdown.days === 0 &&
    countdown.hours === 0 &&
    countdown.minutes === 0 &&
    countdown.seconds <= 10;

  return (
    <ThemeShell theme={theme}>
      {finalSeconds && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
        >
          <span key={countdown.seconds} className="wx-final wx-display wx-grad">
            {countdown.seconds}
          </span>
        </div>
      )}

      <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center px-4 py-14 text-center">
        <div key={nudge} className={`w-full ${nudge > 0 ? "wx-shake" : ""}`}>
          <Envelope
            emoji={theme.emoji}
            locked
            label="Sealed surprise. Tap to try peeking."
            onClick={() => setNudge((n) => n + 1)}
          />
        </div>
        <p className="mt-10 min-h-[1.5rem] text-sm text-white/60" aria-live="polite">
          {hint}
        </p>

        <h1 className="wx-display mt-6 text-4xl font-extrabold leading-tight sm:text-6xl">
          Hey {wish?.recipientName || "there"},
          <span className="wx-grad mt-1 block">something special is waiting.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-white/70 sm:text-lg">
          Someone prepared a surprise just for you. It opens at exactly the
          right moment.
        </p>

        {wish?.occasionTitle && (
          <div className="wx-glass mt-7 w-full max-w-lg rounded-2xl p-5">
            <p className="text-sm text-white/55">
              {theme.emoji} {wish.occasionType}
            </p>
            <p className="wx-display mt-1 text-xl font-bold text-white">
              {wish.occasionTitle}
            </p>
          </div>
        )}

        {/* Countdown */}
        <div className="mt-10 w-full">
          <div className="mb-5 flex items-center justify-center gap-2 text-sm font-semibold text-white/75">
            <Clock size={17} />
            {finalSeconds ? "Here it comes…" : "Your surprise opens in"}
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-4">
            <CountdownBox value={countdown.days} label="Days" />
            <CountdownBox value={countdown.hours} label="Hours" />
            <CountdownBox value={countdown.minutes} label="Minutes" />
            <CountdownBox value={countdown.seconds} label="Seconds" />
          </div>
        </div>

        <div className="wx-glass mt-8 flex w-full max-w-lg items-center justify-center gap-3 rounded-2xl p-4 text-left">
          <CalendarDays
            size={22}
            className="shrink-0"
            style={{ color: "var(--c1)" }}
          />
          <div>
            <p className="text-xs text-white/50">Opens on (IST)</p>
            <p className="mt-1 text-sm font-semibold text-white">
              {formatDate(wish?.scheduledAt)}
            </p>
          </div>
        </div>

        <p className="mt-8 text-xs text-white/40">Made with love through DWJD</p>
      </main>
    </ThemeShell>
  );
}

// --------------------------------------------------
// PUBLISHED STATE: the reveal
// --------------------------------------------------

function GiftCover({ wish, theme, opening, onOpen, hasMusic }) {
  return (
    <main
      className={`flex min-h-screen flex-col items-center justify-center px-5 py-14 text-center ${
        opening ? "wx-cover-out" : ""
      }`}
    >
      <Envelope
        emoji={theme.emoji}
        opening={opening}
        disabled={opening}
        label="Open your surprise"
        onClick={onOpen}
      />

      <h1 className="wx-display mt-16 text-4xl font-extrabold leading-tight sm:text-6xl">
        {wish.recipientName || "Hey there"},
        <span className="wx-grad mt-1 block">this one’s for you.</span>
      </h1>

      <p className="mx-auto mt-5 max-w-md text-base leading-8 text-white/70">
        {theme.coverSub}
      </p>

      <button
        type="button"
        onClick={onOpen}
        disabled={opening}
        className="wx-btn mt-10 inline-flex items-center gap-3 rounded-2xl px-9 py-4 text-base font-extrabold transition duration-200 hover:-translate-y-1 hover:brightness-110 active:scale-[.97] disabled:opacity-70"
      >
        <Gift size={20} />
        Open your surprise
      </button>

      {hasMusic && (
        <p className="mt-5 flex items-center gap-1.5 text-xs text-white/50">
          <Music size={13} /> Best with sound on
        </p>
      )}

      <p className="mt-8 text-xs text-white/40">Made with love through DWJD</p>
    </main>
  );
}

function FailedTile({ item, onRetry }) {
  const link = getOriginalLink(item);

  return (
    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-sm bg-slate-800 px-5 text-center">
      <ImageOff size={30} className="text-white/50" />
      <p className="text-sm text-white/75">This memory couldn’t be loaded.</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
        >
          Try again
        </button>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white/80 transition hover:bg-white/10"
          >
            Open original
          </a>
        )}
      </div>
    </div>
  );
}

function MediaImage({ item, onOpen }) {
  const candidates = useMemo(() => getImageCandidates(item), [item]);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const src = candidates[index];
  const failed = index >= candidates.length;

  const retry = () => {
    setIndex(0);
    setLoaded(false);
  };

  if (failed) return <FailedTile item={item} onRetry={retry} />;

  return (
    <button
      type="button"
      onClick={() => loaded && onOpen(src)}
      aria-label="View photo larger"
      className="group relative block aspect-[4/3] w-full overflow-hidden rounded-sm bg-slate-900"
    >
      {!loaded && <span className="wx-skel absolute inset-0" />}

      <img
        key={src}
        src={src}
        alt={item.name || "Special memory"}
        loading="lazy"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(false);
          setIndex((i) => i + 1);
        }}
        className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${
          loaded ? "wx-develop" : "opacity-0"
        }`}
      />

      {loaded && (
        <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
          <Maximize2 size={16} />
        </span>
      )}
    </button>
  );
}

function MediaVideo({ item, onPlay }) {
  const driveId = getDriveId(item);
  const isDriveUrl = /drive\.google\.com|googleusercontent\.com/.test(
    item.url || ""
  );
  const [broken, setBroken] = useState(false);

  const useIframe = driveId && (isDriveUrl || broken);

  if (useIframe) {
    return (
      <iframe
        title={item.name || "Special video"}
        src={`https://drive.google.com/file/d/${driveId}/preview`}
        allow="autoplay; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-sm bg-black"
      />
    );
  }

  if (broken) {
    return <FailedTile item={item} onRetry={() => setBroken(false)} />;
  }

  return (
    <video
      src={item.url}
      controls
      playsInline
      preload="metadata"
      onPlay={onPlay}
      onError={() => setBroken(true)}
      className="aspect-video w-full rounded-sm bg-black object-contain"
    >
      Your browser does not support video playback.
    </video>
  );
}

const ROTATIONS = [-3, 2.2, -1.6, 3, -2.4, 1.4];

function MediaCard({ item, index, onOpen, onPlayVideo }) {
  const isVideo =
    item.resourceType === "video" || item.mimeType?.startsWith("video/");

  return (
    <div className="wx-in" style={{ animationDelay: `${0.15 + index * 0.12}s` }}>
      <figure
        className="wx-polaroid"
        style={{ "--rot": `${ROTATIONS[index % ROTATIONS.length]}deg` }}
        data-nospark
      >
        {isVideo ? (
          <MediaVideo item={item} onPlay={onPlayVideo} />
        ) : (
          <MediaImage item={item} onOpen={onOpen} />
        )}
        <figcaption className="wx-hand py-2.5 text-center text-xl text-stone-700">
          {isVideo ? "A little video" : "Memory"} #{index + 1}
        </figcaption>
      </figure>
    </div>
  );
}

function Lightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      onClick={onClose}
      data-nospark
      className="wx-fade fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
      >
        <X size={22} />
      </button>

      <img
        src={src}
        alt="Special memory"
        referrerPolicy="no-referrer"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[88vh] max-w-full rounded-2xl object-contain shadow-2xl"
      />
    </div>
  );
}

// ---------- memory reel: a slideshow made just for this wish ----------
//
// Two or more photos become a short film. The wish itself seeds the
// choreography (transition order, pan & zoom, captions, floating
// glyphs), so no two wishes play the same way, yet the same wish
// replays identically.

const REEL_FX = ["iris", "slide", "flip", "drop", "zoom", "wipe", "shutter", "fade"];
const REEL_FX_CALM = ["fade", "iris", "shutter", "zoom"];
const REEL_CAPTIONS = [
  "Remember this one?",
  "Still smiling at this",
  "A moment worth keeping",
  "Pure joy, right here",
  "This one's my favourite",
  "Look at that smile",
  "Made for you",
  "Never forget this day",
];
const REEL_CAPTIONS_CALM = [
  "Forever in our hearts",
  "A gentle memory",
  "Always remembered",
  "With love, always",
  "Some moments stay",
  "Held close, forever",
];
const REEL_SLIDE_MS = 5200;
const REEL_END = "end";

const hashString = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

// mulberry32: tiny, deterministic PRNG.
const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const shuffled = (list, rand) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

function planReel(photos, theme, seedText, reduced) {
  const rand = seededRandom(hashString(seedText));
  const fx = reduced ? ["fade"] : shuffled(theme.calm ? REEL_FX_CALM : REEL_FX, rand);
  const captions = shuffled(theme.calm ? REEL_CAPTIONS_CALM : REEL_CAPTIONS, rand);
  const glyphs = theme.glyphs?.length ? theme.glyphs : ["✨"];

  return photos.map((item, i) => {
    const zoomIn = rand() > 0.45;
    const big = 1.14 + rand() * 0.08;
    const dx = (rand() - 0.5) * 7;
    const dy = (rand() - 0.5) * 5;
    return {
      item,
      fx: fx[i % fx.length],
      caption: captions[i % captions.length],
      tilt: ((rand() - 0.5) * 14).toFixed(1),
      vars: {
        "--ks0": zoomIn ? 1.02 : big,
        "--ks1": zoomIn ? big : 1.02,
        "--kx0": `${-dx}%`,
        "--ky0": `${-dy}%`,
        "--kx1": `${dx}%`,
        "--ky1": `${dy}%`,
        "--dur": `${REEL_SLIDE_MS + 900}ms`,
      },
      floaters: Array.from({ length: 3 }, (_, k) => ({
        glyph: glyphs[Math.floor(rand() * glyphs.length)],
        left: `${8 + rand() * 84}%`,
        delay: `${0.5 + k * 0.7 + rand() * 0.4}s`,
        size: `${18 + rand() * 14}px`,
      })),
    };
  });
}

function ReelImage({ item, onFail, onReady }) {
  const candidates = useMemo(() => getImageCandidates(item), [item]);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = candidates[index];

  useEffect(() => {
    if (index >= candidates.length) onFail();
  }, [index, candidates.length, onFail]);

  if (!src) return null;

  return (
    <>
      <img src={src} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="wx-reel-bg" />
      {!loaded && <span className="wx-skel absolute inset-0" />}
      <img
        key={src}
        src={src}
        alt={item.name || "Special memory"}
        referrerPolicy="no-referrer"
        draggable={false}
        onLoad={() => {
          setLoaded(true);
          onReady(src);
        }}
        onError={() => {
          setLoaded(false);
          setIndex((i) => i + 1);
        }}
        className={`wx-reel-photo ${loaded ? "" : "opacity-0"}`}
      />
    </>
  );
}

function MemoryReel({ photos, theme, seedText, recipientName, reduced }) {
  const plan = useMemo(
    () => planReel(photos, theme, seedText, reduced),
    [photos, theme, seedText, reduced]
  );
  const [failed, setFailed] = useState(() => new Set());
  const [sources, setSources] = useState({});
  const order = useMemo(
    () => [...plan.map((_, i) => i).filter((i) => !failed.has(i)), REEL_END],
    [plan, failed]
  );

  const [pos, setPos] = useState(0);
  const [prev, setPrev] = useState(null);
  const [turn, setTurn] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const [cinema, setCinema] = useState(false);
  const rootRef = useRef(null);
  const holdRef = useRef(null);

  const at = Math.min(pos, order.length - 1);
  const current = order[at];
  const running = inView && pageVisible && !paused && !held;

  const go = useCallback(
    (delta) => {
      setPrev(current);
      setTurn((t) => t + 1);
      setPos((p) => (Math.min(p, order.length - 1) + delta + order.length) % order.length);
    },
    [current, order.length]
  );

  const goTo = (n) => {
    if (n === at) return;
    setPrev(current);
    setTurn((t) => t + 1);
    setPos(n);
  };

  const markFailed = useCallback((i) => {
    setFailed((set) => (set.has(i) ? set : new Set(set).add(i)));
  }, []);
  const markReady = useCallback((i, src) => {
    setSources((s) => (s[i] === src ? s : { ...s, [i]: src }));
  }, []);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || !("IntersectionObserver" in window)) {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.45,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!cinema) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => {
      if (event.key === "Escape") setCinema(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [cinema]);

  useEffect(() => () => clearTimeout(holdRef.current), []);

  // Tap the left third to go back, elsewhere to go on; press and hold to pause.
  const onPointerDown = (event) => {
    if (event.target.closest("button")) return;
    clearTimeout(holdRef.current);
    holdRef.current = setTimeout(() => {
      holdRef.current = null;
      setHeld(true);
    }, 220);
  };
  const onPointerUp = (event) => {
    if (event.target.closest("button")) return;
    if (holdRef.current) {
      clearTimeout(holdRef.current);
      holdRef.current = null;
      const box = rootRef.current.getBoundingClientRect();
      go(event.clientX - box.left < box.width * 0.3 ? -1 : 1);
    }
    setHeld(false);
  };
  const onPointerCancel = () => {
    clearTimeout(holdRef.current);
    holdRef.current = null;
    setHeld(false);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowRight") go(1);
    else if (event.key === "ArrowLeft") go(-1);
    else if (event.key === " " && event.target === event.currentTarget) {
      event.preventDefault();
      setPaused((p) => !p);
    }
  };

  const photoCount = order.length - 1;
  const slideNumber = current === REEL_END ? photoCount : at + 1;
  const stateOf = (key) => (key === current ? "on" : key === prev ? "prev" : "");
  const endPhotos = plan.filter((_, i) => !failed.has(i) && sources[i]);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="slideshow"
      aria-label={`A slideshow of ${photoCount} memories`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      data-nospark
      className={`wx-reel ${cinema ? "wx-reel-cinema" : ""} ${reduced ? "wx-reel-still" : ""}`}
    >
      {plan.map((slide, i) =>
        failed.has(i) ? null : (
          <figure
            key={i}
            className={`wx-reel-slide fx-${slide.fx} ${stateOf(i)}`}
            style={{ ...slide.vars, "--tilt": `${slide.tilt}deg` }}
            aria-hidden={i !== current}
          >
            <ReelImage
              item={slide.item}
              onFail={() => markFailed(i)}
              onReady={(src) => markReady(i, src)}
            />
            {i === current && !reduced && (
              <span key={turn} aria-hidden="true">
                {slide.floaters.map((f, k) => (
                  <span
                    key={k}
                    className="wx-reel-floater"
                    style={{ left: f.left, animationDelay: f.delay, fontSize: f.size }}
                  >
                    {f.glyph}
                  </span>
                ))}
              </span>
            )}
            <figcaption className="wx-reel-caption">
              <span key={i === current ? turn : "idle"} className="wx-hand wx-reel-caption-text">
                {slide.caption}
              </span>
            </figcaption>
          </figure>
        )
      )}

      {/* Finale: the memories, fanned out like prints on a table */}
      <div className={`wx-reel-slide wx-reel-end fx-zoom ${stateOf(REEL_END)}`} aria-hidden={current !== REEL_END}>
        <div className="wx-reel-fan" key={current === REEL_END ? turn : "idle"}>
          {endPhotos.slice(0, 5).map((slide, k, list) => (
            <img
              key={k}
              src={sources[plan.indexOf(slide)]}
              alt=""
              referrerPolicy="no-referrer"
              style={{
                "--r": `${(k - (list.length - 1) / 2) * 9}deg`,
                "--x": `${(k - (list.length - 1) / 2) * 34}%`,
                animationDelay: `${0.25 + k * 0.12}s`,
              }}
            />
          ))}
        </div>
        <p className="wx-reel-end-emoji">{theme.emoji}</p>
        <p className="wx-display wx-reel-end-title">
          {theme.calm ? "Always in our hearts" : "Here’s to many more moments"}
        </p>
        <p className="wx-reel-end-name wx-grad">{recipientName}</p>
      </div>

      {/* Progress, story-style */}
      <div className="wx-reel-bars" aria-hidden="true">
        {order.map((key, i) => (
          <span key={key} className="wx-reel-bar">
            {i < at && <i style={{ transform: "none" }} />}
            {i === at && (
              <i
                key={turn}
                className="wx-reel-fill"
                style={{
                  animationDuration: `${key === REEL_END ? REEL_SLIDE_MS + 1500 : REEL_SLIDE_MS}ms`,
                  animationPlayState: running ? "running" : "paused",
                }}
                onAnimationEnd={() => go(1)}
              />
            )}
          </span>
        ))}
      </div>

      <div className="wx-reel-top">
        <span className="wx-reel-count">
          {current === REEL_END ? "♥" : `${slideNumber} / ${photoCount}`}
        </span>
      </div>

      <div className="wx-reel-controls">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
        >
          {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
        </button>
        <button
          type="button"
          onClick={() => setCinema((c) => !c)}
          aria-label={cinema ? "Exit full screen" : "Watch full screen"}
        >
          {cinema ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>

      <div className="wx-reel-dots">
        {order.map((key, i) => (
          <button
            key={key}
            type="button"
            onClick={() => goTo(i)}
            aria-label={key === REEL_END ? "Go to the ending" : `Go to memory ${i + 1}`}
            aria-current={i === at}
            className={i === at ? "on" : ""}
          />
        ))}
      </div>

      {held && <span className="wx-reel-held" aria-hidden="true"><Pause size={26} fill="currentColor" /></span>}
    </div>
  );
}

// ---------- message, typed out like a letter ----------

function Typewriter({ text, startDelay = 0, reduced }) {
  const chars = useMemo(() => toGraphemes(text), [text]);
  const [count, setCount] = useState(reduced ? chars.length : 0);
  const done = count >= chars.length;

  useEffect(() => {
    if (reduced) return undefined;

    // Long messages type faster: never more than ~7 seconds.
    const step = Math.max(12, Math.min(38, 7000 / Math.max(chars.length, 1)));
    let interval;

    const timeout = setTimeout(() => {
      interval = setInterval(() => {
        setCount((c) => {
          if (c >= chars.length) {
            clearInterval(interval);
            return c;
          }
          return c + 1;
        });
      }, step);
    }, startDelay * 1000);

    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [chars, startDelay, reduced]);

  const shown = reduced ? chars.length : count;

  return (
    <>
      <p className="sr-only">{text}</p>
      <p
        aria-hidden="true"
        className="wx-display relative mx-auto mt-6 max-w-prose whitespace-pre-wrap text-center text-lg leading-9 text-white/90 sm:text-xl sm:leading-10"
      >
        <span>{chars.slice(0, shown).join("")}</span>
        {!done && !reduced && <span className="wx-caret" />}
        <span className="invisible">{chars.slice(shown).join("")}</span>
      </p>
      {!done && !reduced && (
        <div className="mt-5 text-center">
          <button
            type="button"
            onClick={() => setCount(chars.length)}
            className="text-xs font-semibold text-white/50 underline-offset-4 transition hover:text-white hover:underline"
          >
            Show the full message
          </button>
        </div>
      )}
    </>
  );
}

// ---------- interactive keepsakes ----------

const CANDLES = 5;

function BirthdayCake({ onCelebrate }) {
  const [lit, setLit] = useState(() => Array(CANDLES).fill(true));
  const [round, setRound] = useState(0);
  const cakeRef = useRef(null);
  const celebrateRef = useRef(onCelebrate);
  const allOut = lit.every((l) => !l);

  useEffect(() => {
    celebrateRef.current = onCelebrate;
  }, [onCelebrate]);

  // Celebrate once, the moment the last candle goes out.
  useEffect(() => {
    if (!allOut) return;
    const r = cakeRef.current?.getBoundingClientRect();
    if (r) celebrateRef.current(r.left + r.width / 2, r.top + 30, ["🎉", "✨", "🎊", "🎈", "⭐"]);
  }, [allOut]);

  const blow = (i) => setLit((prev) => prev.map((l, k) => (k === i ? false : l)));

  const relight = () => {
    setLit(Array(CANDLES).fill(true));
    setRound((n) => n + 1);
  };

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-[.2em] text-white/50">
        Make a wish
      </p>
      <h2 className="wx-display mt-2 text-2xl font-extrabold text-white sm:text-3xl">
        {allOut ? "Wish made! 🎉" : "Close your eyes, make a wish…"}
      </h2>

      <div ref={cakeRef} className="wx-cake mt-10">
        <div className="wx-candles">
          {lit.map((on, i) => (
            <button
              key={`${round}-${i}`}
              type="button"
              className="wx-candle"
              onClick={() => blow(i)}
              aria-label={on ? `Blow out candle ${i + 1}` : `Candle ${i + 1} is out`}
              aria-pressed={!on}
            >
              <span className={`wx-flame ${on ? "" : "is-out"}`} />
              {!on && <span className="wx-smoke" />}
            </button>
          ))}
        </div>
        <div className="wx-icing" />
        <div className="wx-sponge" />
        <div className="wx-plate" />
      </div>

      <p className="mt-8 text-sm text-white/65" aria-live="polite">
        {allOut
          ? "May every bit of it come true. ✨"
          : `Tap each candle to blow it out (${lit.filter(Boolean).length} left)`}
      </p>

      {allOut && (
        <button
          type="button"
          onClick={relight}
          className="wx-glass wx-fade mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
        >
          <RotateCcw size={15} /> Light them again
        </button>
      )}
    </>
  );
}

function MemorialCandle({ onCelebrate }) {
  const [lit, setLit] = useState(false);
  const ref = useRef(null);

  const light = () => {
    if (lit) return;
    setLit(true);
    const r = ref.current?.getBoundingClientRect();
    if (r) onCelebrate(r.left + r.width / 2, r.top, ["✦", "✧", "·"], { count: 10, spread: 70 });
  };

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-[.2em] text-white/50">
        A quiet moment
      </p>
      <h2 className="wx-display mt-2 text-2xl font-extrabold text-white sm:text-3xl">
        {lit ? "A light, kept in memory" : "Light a candle"}
      </h2>

      <div ref={ref} className="relative mx-auto mt-14 flex h-28 w-24 items-end justify-center">
        <span className="wx-candle-glow" style={{ opacity: lit ? 1 : 0 }} />
        <span className="wx-candle tall" style={{ cursor: "default" }}>
          {lit && <span className="wx-flame is-new" />}
        </span>
      </div>
      <div className="mx-auto h-3 w-24 rounded-full bg-white/20" />

      {!lit ? (
        <button
          type="button"
          onClick={light}
          className="wx-btn mt-8 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition hover:-translate-y-0.5"
        >
          <Sparkles size={16} /> Light a candle
        </button>
      ) : (
        <p className="wx-fade mt-8 text-sm text-white/65">
          Some lights never go out.
        </p>
      )}
    </>
  );
}

function HoldHeart({ onCelebrate }) {
  const [progress, setProgress] = useState(0);
  const [fills, setFills] = useState(0);
  const btnRef = useRef(null);
  const holding = useRef(false);
  const running = useRef(false);
  const value = useRef(0);
  const last = useRef(0);
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const complete = () => {
    holding.current = false;
    value.current = 0;
    setProgress(0);
    setFills((n) => n + 1);
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      onCelebrate(r.left + r.width / 2, r.top + r.height / 2, ["💗", "💖", "✨", "💕"], {
        count: 22,
        spread: 170,
      });
    }
  };

  function step(t) {
    const dt = last.current ? (t - last.current) / 1000 : 0;
    last.current = t;
    value.current = holding.current
      ? Math.min(1, value.current + dt / 1.1)
      : Math.max(0, value.current - dt / 0.5);

    if (value.current >= 1) {
      running.current = false;
      complete();
      return;
    }

    setProgress(value.current);

    if (holding.current || value.current > 0) {
      raf.current = requestAnimationFrame(step);
    } else {
      running.current = false;
    }
  }

  const run = () => {
    if (running.current) return;
    running.current = true;
    last.current = 0;
    raf.current = requestAnimationFrame(step);
  };

  const press = (event) => {
    event.preventDefault();
    holding.current = true;
    run();
  };

  const release = () => {
    holding.current = false;
  };

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-[.2em] text-white/50">
        Feel the love
      </p>
      <h2 className="wx-display mt-2 text-2xl font-extrabold text-white sm:text-3xl">
        {fills > 0 ? "Your heart is full 💗" : "Press & hold the heart"}
      </h2>

      <button
        ref={btnRef}
        type="button"
        onPointerDown={press}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.key === " " || event.key === "Enter") && !event.repeat) {
            event.preventDefault();
            complete();
          }
        }}
        aria-label="Press and hold to fill the heart"
        className="relative mx-auto mt-8 block h-32 w-32 touch-none select-none [-webkit-touch-callout:none]"
        style={{ transform: `scale(${1 + progress * 0.2})` }}
      >
        <span className={`absolute inset-0 flex items-center justify-center ${progress === 0 ? "wx-beat" : ""}`}>
          <Heart size={104} strokeWidth={1.5} className="text-white/30" />
          <span
            className="absolute inset-0 flex items-center justify-center"
            style={{ clipPath: `inset(${(1 - progress) * 100}% 0 0 0)`, color: "var(--c1)" }}
          >
            <Heart size={104} strokeWidth={1.5} fill="currentColor" />
          </span>
        </span>
      </button>

      <p className="mt-6 text-sm text-white/65" aria-live="polite">
        {fills > 0
          ? `Filled ${fills} ${fills === 1 ? "time" : "times"}. Hold again anytime.`
          : "Keep holding until it fills up."}
      </p>
    </>
  );
}

function Keepsake({ theme, onCelebrate, style }) {
  let content;
  if (theme.keepsake === "cake") content = <BirthdayCake onCelebrate={onCelebrate} />;
  else if (theme.keepsake === "candle") content = <MemorialCandle onCelebrate={onCelebrate} />;
  else content = <HoldHeart onCelebrate={onCelebrate} />;

  return (
    <section className="wx-in mx-auto mt-10 max-w-2xl" style={style} data-nospark>
      <div className="wx-glass rounded-3xl px-6 py-10 text-center shadow-xl sm:px-10">
        {content}
      </div>
    </section>
  );
}

function MusicToggle({ on, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      aria-label={on ? "Mute music" : "Play music"}
      className="wx-glass wx-fade fixed bottom-5 right-5 z-[45] inline-flex items-center gap-2.5 rounded-full px-4 py-3 text-xs font-semibold text-white shadow-2xl transition hover:bg-white/15 active:scale-95"
    >
      <span style={{ color: "var(--c1)" }} className="flex h-4 w-4 items-center justify-center">
        {on ? (
          <span className="wx-eq">
            <i /><i /><i /><i />
          </span>
        ) : (
          <VolumeX size={16} />
        )}
      </span>
      {on ? "Music on" : "Music off"}
    </button>
  );
}

function SectionTitle({ children }) {
  return (
    <h2 className="relative flex items-center justify-center gap-3 text-center text-xs font-semibold uppercase tracking-[.25em] text-white/50">
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-white/30" />
      {children}
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-white/30" />
    </h2>
  );
}

function PublishedWish({ wish, theme }) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState("closed"); // closed | opening | open
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [musicOn, setMusicOn] = useState(readMusicPref);
  const [musicReady, setMusicReady] = useState(false);
  const timerRef = useRef(null);
  const musicRef = useRef(null);
  const [spawn, sparkLayer] = useSparks(theme, reduced);

  const media = useMemo(() => (Array.isArray(wish.media) ? wish.media : []), [wish.media]);
  const isVideoItem = (item) => item.resourceType === "video" || item.mimeType?.startsWith("video/");
  const photos = useMemo(() => media.filter((item) => !isVideoItem(item)), [media]);
  // Two or more photos play as a slideshow; videos stay as cards below it.
  const showReel = photos.length >= 2;
  const cards = showReel ? media.filter(isVideoItem) : media;
  const reelSeed = `${wish.recipientName}|${wish.scheduledAt}|${photos.map((p) => p.url).join("|")}`;
  // The donor's chosen tune, or the occasion's default; null = no music.
  const mood = resolveWishMood(wish.wishMusic, wish.occasionType);
  const closeLightbox = useCallback(() => setLightboxSrc(null), []);

  // The donor's own song: served by the API, with Drive as a second
  // source. If neither plays, the player falls back to the occasion tune.
  const songSources = useMemo(() => {
    const song = wish.wishAudio;
    if (!song?.url) return null;
    const list = [/^https?:/.test(song.url) ? song.url : `${API_BASE_URL}${song.url}`];
    if (song.driveFileId) {
      list.push(`https://drive.usercontent.google.com/download?id=${encodeURIComponent(song.driveFileId)}&export=download`);
    }
    return list;
  }, [wish.wishAudio]);

  const getMusic = () => {
    if (!mood) return null;
    if (!musicRef.current) {
      musicRef.current = songSources
        ? createSongPlayer(songSources, defaultMoodFor(wish.occasionType))
        : createWishMusic(mood);
    }
    return musicRef.current;
  };

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      musicRef.current?.destroy();
      musicRef.current = null;
    },
    []
  );

  // Pause the music while the tab/app is in the background.
  useEffect(() => {
    if (!musicReady) return undefined;
    const onVisibility = () => {
      const music = musicRef.current;
      if (!music) return;
      if (document.hidden) music.pause();
      else if (musicOn) music.start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [musicReady, musicOn]);

  // Drive videos play inside an iframe, which swallows clicks. When
  // focus moves into one, the viewer is likely starting the video.
  useEffect(() => {
    if (!musicReady || !musicOn) return undefined;
    const onBlur = () =>
      setTimeout(() => {
        if (document.activeElement?.tagName === "IFRAME") {
          setMusicOn(false);
          musicRef.current?.pause();
        }
      }, 0);
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [musicReady, musicOn]);

  const openGift = () => {
    if (stage !== "closed") return;

    // Must run inside the tap so the browser allows sound.
    const music = getMusic();
    if (music) {
      setMusicReady(true);
      if (musicOn) music.start();
    }

    setStage("opening");
    timerRef.current = setTimeout(
      () => {
        setStage("open");
        window.scrollTo({ top: 0 });
      },
      reduced ? 50 : 1900
    );
  };

  const toggleMusic = () => {
    const music = getMusic();
    const next = !musicOn;
    setMusicOn(next);
    saveMusicPref(next);
    if (!music) return;
    if (next) music.start();
    else music.pause();
  };

  // Videos have their own sound: step the music aside.
  const pauseForVideo = () => {
    if (musicOn) {
      setMusicOn(false);
      musicRef.current?.pause();
    }
  };

  const celebrate = useCallback(
    (x, y, glyphs, options = {}) => {
      spawn(x, y, { count: 18, spread: 150, size: [16, 30], glyphs, ...options });
      if (musicOn) musicRef.current?.chime();
    },
    [spawn, musicOn]
  );

  const replay = () => {
    clearTimeout(timerRef.current);
    setStage("closed");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onTap = (event) => {
    if (stage !== "open") return;
    if (event.target.closest("button, a, video, iframe, [data-nospark]")) return;
    spawn(event.clientX, event.clientY);
  };

  // Choreography for the reveal.
  const greeting = `${theme.greeting},`;
  const step = 0.035;
  const greetStart = 0.35;
  const nameAt = Math.min(greetStart + toGraphemes(greeting).length * step + 0.1, 1.6);
  const subAt = nameAt + 0.45;
  const infoAt = subAt + 0.15;
  const bodyAt = infoAt + 0.2;
  const delay = (n) => ({ animationDelay: `${n}s` });
  const nameEnd = theme.calm ? "." : "!";

  return (
    <ThemeShell theme={theme}>
      {stage !== "closed" && <Burst theme={theme} delay={0.8} />}
      {sparkLayer}

      {stage !== "open" ? (
        <GiftCover
          wish={wish}
          theme={theme}
          opening={stage === "opening"}
          onOpen={openGift}
          hasMusic={!!mood}
        />
      ) : (
        <main className="mx-auto max-w-4xl px-4 py-14 sm:py-20" onPointerDown={onTap}>
          {/* Hero */}
          <header className="text-center">
            <div className="wx-in" style={delay(0)}>
              <div className="wx-halo">
                <span className="wx-bob relative z-10 text-6xl sm:text-7xl">{theme.emoji}</span>
              </div>
            </div>

            <h1 className="wx-display mt-8 text-4xl font-extrabold leading-tight sm:text-6xl">
              <SplitText text={greeting} start={greetStart} step={step} />
              <span
                className="wx-grad wx-shimmer wx-name mt-2"
                style={{ animationDelay: `${nameAt}s, ${nameAt + 0.9}s` }}
              >
                {wish.recipientName}
                {nameEnd}
              </span>
            </h1>

            <p
              className="wx-in mx-auto mt-6 max-w-md text-lg text-white/75"
              style={delay(subAt)}
            >
              {theme.sub}
            </p>

            {wish.occasionTitle && (
              <p
                className="wx-in mt-3 text-base font-semibold text-white"
                style={delay(subAt + 0.08)}
              >
                {wish.occasionTitle}
              </p>
            )}

            <div
              className="wx-in wx-glass mx-auto mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-white/75"
              style={delay(infoAt)}
            >
              <CalendarDays size={16} style={{ color: "var(--c1)" }} />
              {formatDate(wish.scheduledAt)}
            </div>

            {!reduced && (
              <p className="wx-in mt-5 text-xs text-white/40" style={delay(infoAt + 0.6)}>
                Psst… tap anywhere ✨
              </p>
            )}
          </header>

          {/* Dedication */}
          {wish.dedicationName && (
            <div className="wx-in mx-auto mt-14 max-w-2xl" style={delay(bodyAt)}>
              <Tilt>
                <div className="wx-glass rounded-3xl p-8 text-center shadow-xl sm:p-10">
                  <Heart
                    size={28}
                    className="wx-beat mx-auto"
                    style={{ color: "var(--c1)" }}
                    fill="currentColor"
                  />
                  <p className="mt-4 text-sm text-white/55">A dedication for you</p>
                  <p className="wx-display mt-3 text-2xl font-bold text-white sm:text-3xl">
                    {wish.dedicationName}
                  </p>
                </div>
              </Tilt>
            </div>
          )}

          {/* Message */}
          {wish.donorMessage && (
            <div className="wx-in mx-auto mt-8 max-w-2xl" style={delay(bodyAt + 0.15)}>
              <Tilt max={3}>
                <section className="wx-glass relative rounded-3xl p-8 shadow-xl sm:p-12">
                  <span
                    aria-hidden="true"
                    className="wx-display absolute left-6 top-2 select-none text-8xl leading-none opacity-30"
                    style={{ color: "var(--c1)" }}
                  >
                    “
                  </span>

                  <SectionTitle>A message for you</SectionTitle>

                  <Typewriter
                    text={wish.donorMessage}
                    startDelay={bodyAt + 0.7}
                    reduced={reduced}
                  />
                </section>
              </Tilt>
            </div>
          )}

          {/* Interactive keepsake */}
          <Keepsake theme={theme} onCelebrate={celebrate} style={delay(bodyAt + 0.3)} />

          {/* Memories */}
          {media.length > 0 && (
            <section className="mt-20">
              <div className="wx-in mb-10 text-center" style={delay(bodyAt + 0.45)}>
                <div
                  className="wx-glass mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
                  style={{ color: "var(--c1)" }}
                >
                  <ImageIcon size={26} />
                </div>
                <h2 className="wx-display mt-4 text-2xl font-extrabold text-white sm:text-3xl">
                  {showReel ? "A little film of your memories" : "Special memories"}
                </h2>
                <p className="mt-2 text-sm text-white/55">
                  {showReel
                    ? "Tap to skip ahead · press and hold to pause"
                    : `${media.length} ${media.length === 1 ? "moment" : "moments"} captured just for you.`}
                </p>
              </div>

              {showReel && (
                // No transform on this wrapper: it would trap the reel's
                // full-screen (position: fixed) mode inside it.
                <div className="wx-reel-in" style={delay(bodyAt + 0.6)}>
                  <MemoryReel
                    photos={photos}
                    theme={theme}
                    seedText={reelSeed}
                    recipientName={wish.recipientName}
                    reduced={reduced}
                  />
                </div>
              )}

              {cards.length > 0 && (
                <div
                  className={`grid gap-8 sm:gap-10 ${showReel ? "mt-14" : ""} ${
                    cards.length === 1 ? "mx-auto max-w-2xl" : "sm:grid-cols-2"
                  }`}
                >
                  {cards.map((item, index) => (
                    <MediaCard
                      key={item._id || item.driveFileId || index}
                      item={item}
                      index={index}
                      onOpen={setLightboxSrc}
                      onPlayVideo={pauseForVideo}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Footer */}
          <footer className="mt-24 text-center">
            <div
              className="wx-glass mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ color: "var(--c1)" }}
            >
              <Heart size={26} fill="currentColor" className="wx-beat" />
            </div>

            <h2 className="wx-display mt-5 text-2xl font-extrabold text-white">
              {theme.footer}
            </h2>

            <p className="mt-3 text-sm text-white/55">
              This moment was made possible through DWJD.
            </p>

            <button
              type="button"
              onClick={replay}
              className="wx-glass mt-8 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/15 active:scale-[.98]"
            >
              <RotateCcw size={16} />
              Replay the surprise
            </button>

            <p className="mt-8 pb-16 text-xs text-white/40">With love · DWJD</p>
          </footer>
        </main>
      )}

      {musicReady && <MusicToggle on={musicOn} onToggle={toggleMusic} />}
      {lightboxSrc && <Lightbox src={lightboxSrc} onClose={closeLightbox} />}
    </ThemeShell>
  );
}

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function Wishes() {
  const { token } = useParams();

  const [wish, setWish] = useState(null);
  const [pageStatus, setPageStatus] = useState("loading");
  const [error, setError] = useState("");
  const [countdown, setCountdown] = useState(null);

  const loadWish = useCallback(async () => {
    if (!token) {
      setError("This wishes link is invalid.");
      setPageStatus("error");
      return;
    }

    setPageStatus("loading");
    setError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/occasion-donations/public/wishes/${encodeURIComponent(token)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data.status === "expired") {
          setPageStatus("expired");
          setError(data.message || "This wishes link has expired.");
          return;
        }

        if (data.status === "disabled") {
          setPageStatus("disabled");
          setError(data.message || "This wishes page is unavailable.");
          return;
        }

        throw new Error(
          data.message || `Request failed with status ${response.status}`
        );
      }

      if (data.status === "expired") {
        setPageStatus("expired");
        setError(data.message || "This wishes link has expired.");
        return;
      }

      if (data.status === "disabled") {
        setPageStatus("disabled");
        setError(data.message || "This wishes page is unavailable.");
        return;
      }

      if (!data.wish) {
        throw new Error("The wishes information is unavailable.");
      }

      setWish(data.wish);

      if (data.status === "locked") {
        setPageStatus("locked");
      } else if (data.status === "published") {
        setPageStatus("published");
      } else {
        throw new Error("Unexpected wishes page status.");
      }
    } catch (err) {
      setError(err.message || "Something went wrong while loading the wishes.");
      setPageStatus("error");
    }
  }, [token]);

  useEffect(() => {
    loadWish();
  }, [loadWish]);

  // Update countdown every second
  useEffect(() => {
    if (pageStatus !== "locked" || !wish?.scheduledAt) {
      return undefined;
    }

    const updateCountdown = () => {
      const nextCountdown = getCountdown(wish.scheduledAt);

      setCountdown(nextCountdown);

      if (nextCountdown.expired) {
        loadWish();
      }
    };

    updateCountdown();

    const timer = setInterval(updateCountdown, 1000);

    return () => clearInterval(timer);
  }, [pageStatus, wish?.scheduledAt, loadWish]);

  const theme = getTheme(wish?.occasionType);

  let screen;

  if (pageStatus === "loading") {
    screen = <LoadingScreen />;
  } else if (pageStatus === "error") {
    screen = <ErrorScreen message={error} onRetry={loadWish} />;
  } else if (pageStatus === "expired" || pageStatus === "disabled") {
    screen = <ErrorScreen message={error} onRetry={null} />;
  } else if (pageStatus === "locked") {
    screen = countdown ? (
      <LockedWish wish={wish} countdown={countdown} theme={theme} />
    ) : (
      <LoadingScreen />
    );
  } else if (pageStatus === "published") {
    screen = <PublishedWish wish={wish} theme={theme} />;
  } else {
    screen = (
      <ErrorScreen
        message="This wishes page is unavailable."
        onRetry={loadWish}
      />
    );
  }

  return (
    <>
      <style>{STYLES}</style>
      {screen}
    </>
  );
}
