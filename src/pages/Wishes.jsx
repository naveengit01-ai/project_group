import { BASE_URL } from "../api";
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
  Mail,
  Maximize2,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const API_BASE_URL = BASE_URL;

// --------------------------------------------------
// OCCASION THEMES
// Each occasion gets its own palette, wording and motion.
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
  coverSub: "Someone made a moment just for you.",
  ...PALETTES[palette],
  ...extra,
});

const THEMES = {
  Birthday: makeTheme("party", {
    emoji: "🎂", greeting: "Happy Birthday", sub: "Today is all about you.",
    motion: "rise", glyphs: ["🎈", "🎉", "✨", "🎊"], count: 24,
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
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

.wx-root { font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif; }
.wx-display { font-family: 'Fraunces', Georgia, serif; font-optical-sizing: auto; }

.wx-bg {
  background:
    #141414;
}
.wx-grad { background: linear-gradient(90deg, var(--c1), var(--c2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.wx-btn { background: linear-gradient(90deg, var(--c1), var(--c2)); color: #a5b4fc; box-shadow: 0 12px 34px -10px var(--c1); }
.wx-glass { background: #141414; border: 1px solid #262626; backdrop-filter: none; -webkit-backdrop-filter: none; }

.wx-p { position: absolute; will-change: transform; animation-iteration-count: infinite; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.22)); }
.wx-p-fall { animation-name: wx-fall; animation-timing-function: linear; }
.wx-p-rise { animation-name: wx-rise; animation-timing-function: linear; }
.wx-p-float { animation-name: wx-float; animation-timing-function: ease-in-out; }

@keyframes wx-fall { 0% { transform: translate3d(0,-12vh,0) rotate(0); } 50% { transform: translate3d(34px,55vh,0) rotate(180deg); } 100% { transform: translate3d(-22px,112vh,0) rotate(360deg); } }
@keyframes wx-rise { 0% { transform: translate3d(0,112vh,0) rotate(-8deg); } 50% { transform: translate3d(28px,50vh,0) rotate(8deg); } 100% { transform: translate3d(-14px,-14vh,0) rotate(-6deg); } }
@keyframes wx-float { 0%,100% { transform: translate3d(0,0,0); opacity: .15; } 50% { transform: translate3d(14px,-42px,0); opacity: .85; } }
@keyframes wx-bob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
@keyframes wx-wiggle { 0%,55%,100% { transform: rotate(0); } 60% { transform: rotate(-9deg); } 68% { transform: rotate(9deg); } 76% { transform: rotate(-6deg); } 84% { transform: rotate(5deg); } }
@keyframes wx-ring { 0% { transform: scale(.85); opacity: .55; } 100% { transform: scale(1.9); opacity: 0; } }
@keyframes wx-shake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-8px) rotate(-1.5deg); } 40% { transform: translateX(8px) rotate(1.5deg); } 60% { transform: translateX(-5px); } 80% { transform: translateX(5px); } }
@keyframes wx-tick { from { transform: translateY(-30%); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes wx-in { from { opacity: 0; transform: translateY(26px) scale(.98); filter: blur(6px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes wx-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wx-cover-out { 0% { opacity: 1; transform: scale(1); filter: none; } 100% { opacity: 0; transform: scale(1.18); filter: blur(10px); } }
@keyframes wx-orb-open { 0% { transform: scale(1); } 40% { transform: scale(.88); } 100% { transform: scale(1.6); } }
@keyframes wx-burst { 0% { transform: translate(-50%,-50%) scale(.4) rotate(0); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + 140px)) rotate(var(--r)) scale(1); opacity: 0; } }
@keyframes wx-glow-ring { 0% { transform: translate(-50%,-50%) scale(.2); opacity: .8; } 100% { transform: translate(-50%,-50%) scale(5); opacity: 0; } }
@keyframes wx-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.wx-bob { animation: wx-bob 4s ease-in-out infinite; }
.wx-wiggle { animation: wx-wiggle 3.2s ease-in-out infinite; transform-origin: 50% 80%; }
.wx-ring { animation: wx-ring 2.8s ease-out infinite; }
.wx-shake { animation: wx-shake .5s ease; }
.wx-tick { animation: wx-tick .35s ease-out both; }
.wx-in { opacity: 0; animation: wx-in .9s cubic-bezier(.2,.7,.2,1) forwards; }
.wx-fade { animation: wx-fade .6s ease both; }
.wx-cover-out { animation: wx-cover-out .9s ease-in forwards; pointer-events: none; }
.wx-orb-open { animation: wx-orb-open .9s ease-in forwards; }
.wx-burst { position: fixed; left: 50%; top: 45%; border-radius: 2px; animation: wx-burst 1.9s cubic-bezier(.15,.8,.3,1) forwards; pointer-events: none; z-index: 50; }
.wx-glow-ring { position: fixed; left: 50%; top: 45%; width: 120px; height: 120px; border-radius: 9999px; border: 2px solid var(--c1); animation: wx-glow-ring 2.2s ease-out forwards; pointer-events: none; z-index: 50; }
.wx-skel { background: #141414; background-size: 200% 100%; animation: wx-shimmer 1.5s linear infinite; }

.wx-root :focus-visible { outline: 2px solid var(--c1); outline-offset: 3px; }

@media (prefers-reduced-motion: reduce) {
  .wx-p, .wx-bob, .wx-wiggle, .wx-ring, .wx-shake, .wx-tick, .wx-fade, .wx-skel, .wx-burst, .wx-glow-ring, .wx-orb-open { animation: none !important; }
  .wx-in { animation: none !important; opacity: 1 !important; }
  .wx-cover-out { animation-duration: .01s !important; }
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
  const vars = {
    "--bg1": theme.bg1,
    "--bg2": theme.bg2,
    "--glow1": theme.glow1,
    "--glow2": theme.glow2,
    "--c1": theme.c1,
    "--c2": theme.c2,
  };

  return (
    <div
      className="wx-root wx-bg relative min-h-screen overflow-x-hidden text-white"
      style={vars}
    >
      <Particles theme={theme} />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

function Burst({ theme }) {
  const pieces = useMemo(() => {
    if (!theme.burst) return [];
    return Array.from({ length: 70 }, (_, i) => {
      const angle = rnd(i + 3) * Math.PI * 2;
      const dist = 140 + rnd(i + 9) * 380;
      return {
        id: i,
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist - 90,
        r: (rnd(i + 17) - 0.5) * 900,
        w: 6 + rnd(i + 5) * 6,
        h: 8 + rnd(i + 7) * 10,
        color: theme.confetti[i % theme.confetti.length],
        delay: rnd(i + 29) * 0.15,
      };
    });
  }, [theme]);

  return (
    <div aria-hidden="true">
      <span className="wx-glow-ring" />
      {pieces.map((p) => (
        <span
          key={p.id}
          className="wx-burst"
          style={{
            "--x": `${p.x}px`,
            "--y": `${p.y}px`,
            "--r": `${p.r}deg`,
            width: p.w,
            height: p.h,
            background: p.color,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

function Orb({ emoji, opening, children }) {
  return (
    <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
      <span
        className="wx-ring absolute inset-0 rounded-full border"
        style={{ borderColor: "var(--c1)" }}
      />
      <span
        className="wx-ring absolute inset-0 rounded-full border"
        style={{ borderColor: "var(--c2)", animationDelay: "1.4s" }}
      />
      <div
        className={`wx-glass flex h-32 w-32 items-center justify-center rounded-full shadow-2xl ${
          opening ? "wx-orb-open" : "wx-bob"
        }`}
        style={{ boxShadow: "0 0 70px -10px var(--c1)" }}
      >
        <span className={`text-6xl ${opening ? "" : "wx-wiggle"}`}>{emoji}</span>
      </div>
      {children}
    </div>
  );
}

function LoadingScreen() {
  return (
    <ThemeShell theme={DEFAULT_THEME}>
      <main className="flex min-h-screen items-center justify-center px-5">
        <div className="text-center">
          <RefreshCw
            size={38}
            className="mx-auto animate-spin"
            style={{ color: "var(--c1)" }}
          />
          <p className="mt-5 text-sm font-semibold text-slate-900">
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

          <p className="mt-3 text-sm leading-7 text-slate-700">{message}</p>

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
    <div className="wx-glass min-w-0 rounded-2xl px-2 py-4 text-center shadow-lg sm:px-5 sm:py-6">
      <p
        key={value}
        className="wx-tick wx-display text-3xl font-extrabold tabular-nums text-white sm:text-5xl"
      >
        {String(value).padStart(2, "0")}
      </p>
      <p className="mt-2 text-[11px] font-semibold text-slate-500 sm:text-xs">
        {label}
      </p>
    </div>
  );
}

function LockedWish({ wish, countdown, theme }) {
  const [nudge, setNudge] = useState(0);
  const hint = HINTS[nudge % HINTS.length];

  return (
    <ThemeShell theme={theme}>
      <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center px-4 py-14 text-center">
        <Orb emoji={theme.emoji}>
          <span
            className="wx-glass absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-full"
            style={{ color: "var(--c1)" }}
          >
            <LockKeyhole size={18} />
          </span>
        </Orb>

        <h1 className="wx-display mt-10 text-4xl font-extrabold leading-tight sm:text-6xl">
          Hey {wish?.recipientName || "there"},
          <span className="wx-grad mt-1 block">something special is waiting.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-base leading-8 text-slate-700 sm:text-lg">
          Someone prepared a surprise just for you. It opens at exactly the
          right moment.
        </p>

        {wish?.occasionTitle && (
          <div className="wx-glass mt-7 w-full max-w-lg rounded-2xl p-5">
            <p className="text-sm text-slate-500">
              {theme.emoji} {wish.occasionType}
            </p>
            <p className="wx-display mt-1 text-xl font-bold text-white">
              {wish.occasionTitle}
            </p>
          </div>
        )}

        {/* Countdown */}
        <div className="mt-10 w-full">
          <div className="mb-5 flex items-center justify-center gap-2 text-sm font-semibold text-slate-700">
            <Clock size={17} />
            Your surprise opens in
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-4">
            <CountdownBox value={countdown.days} label="Days" />
            <CountdownBox value={countdown.hours} label="Hours" />
            <CountdownBox value={countdown.minutes} label="Minutes" />
            <CountdownBox value={countdown.seconds} label="Seconds" />
          </div>
        </div>

        {/* Sealed envelope teaser */}
        <div
          key={nudge}
          className={`mt-10 w-full max-w-sm ${nudge > 0 ? "wx-shake" : ""}`}
        >
          <button
            type="button"
            onClick={() => setNudge((n) => n + 1)}
            className="wx-glass group relative w-full overflow-hidden rounded-2xl p-5 text-left transition hover:-translate-y-0.5"
            aria-label="Try to peek inside"
          >
            <div className="flex items-center gap-4">
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white"
                style={{ color: "var(--c1)" }}
              >
                <Mail size={22} />
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <span className="wx-skel block h-2.5 w-4/5 rounded-full" />
                <span className="wx-skel block h-2.5 w-3/5 rounded-full" />
              </div>
              <LockKeyhole size={18} className="shrink-0 text-slate-500" />
            </div>
            <p className="mt-4 text-sm text-slate-700">{hint}</p>
          </button>
        </div>

        <div className="wx-glass mt-6 flex w-full max-w-lg items-center justify-center gap-3 rounded-2xl p-4 text-left">
          <CalendarDays
            size={22}
            className="shrink-0"
            style={{ color: "var(--c1)" }}
          />
          <div>
            <p className="text-xs text-slate-500">Opens on (IST)</p>
            <p className="mt-1 text-sm font-semibold text-white">
              {formatDate(wish?.scheduledAt)}
            </p>
          </div>
        </div>

        <p className="mt-8 text-xs text-slate-400">Made with love through DWJD</p>
      </main>
    </ThemeShell>
  );
}

// --------------------------------------------------
// PUBLISHED STATE: the reveal
// --------------------------------------------------

function GiftCover({ wish, theme, opening, onOpen }) {
  return (
    <main
      className={`flex min-h-screen flex-col items-center justify-center px-5 text-center ${
        opening ? "wx-cover-out" : ""
      }`}
    >
      <Orb emoji={theme.emoji} opening={opening} />

      <h1 className="wx-display mt-10 text-4xl font-extrabold leading-tight sm:text-6xl">
        {wish.recipientName || "Hey there"},
        <span className="wx-grad mt-1 block">this one’s for you.</span>
      </h1>

      <p className="mx-auto mt-5 max-w-md text-base leading-8 text-slate-700">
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

      <p className="mt-6 text-xs text-slate-400">Made with love through DWJD</p>
    </main>
  );
}

function FailedTile({ item, onRetry }) {
  const link = getOriginalLink(item);

  return (
    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl bg-black/25 px-5 text-center">
      <ImageOff size={30} className="text-slate-400" />
      <p className="text-sm text-slate-700">This memory couldn’t be loaded.</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white"
        >
          Try again
        </button>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-white"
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
      className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-black/30"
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
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />

      {loaded && (
        <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white opacity-0  transition group-hover:opacity-100">
          <Maximize2 size={16} />
        </span>
      )}
    </button>
  );
}

function MediaVideo({ item }) {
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
        className="aspect-video w-full rounded-2xl bg-black"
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
      onError={() => setBroken(true)}
      className="aspect-video w-full rounded-2xl bg-black object-contain"
    >
      Your browser does not support video playback.
    </video>
  );
}

function MediaCard({ item, index, onOpen }) {
  const isVideo =
    item.resourceType === "video" || item.mimeType?.startsWith("video/");

  return (
    <div
      className="wx-glass wx-in overflow-hidden rounded-3xl p-2 shadow-xl transition duration-300 hover:-translate-y-1"
      style={{ animationDelay: `${0.15 + index * 0.12}s` }}
    >
      {isVideo ? (
        <MediaVideo item={item} />
      ) : (
        <MediaImage item={item} onOpen={onOpen} />
      )}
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
      className="wx-fade fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 "
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-white transition hover:bg-white"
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

function PublishedWish({ wish, theme }) {
  const [stage, setStage] = useState("closed"); // closed | opening | open
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const timerRef = useRef(null);

  const media = Array.isArray(wish.media) ? wish.media : [];
  const closeLightbox = useCallback(() => setLightboxSrc(null), []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const openGift = () => {
    if (stage !== "closed") return;
    setStage("opening");
    timerRef.current = setTimeout(() => {
      setStage("open");
      window.scrollTo({ top: 0 });
    }, 1000);
  };

  const replay = () => {
    clearTimeout(timerRef.current);
    setStage("closed");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const delay = (n) => ({ animationDelay: `${n}s` });
  const nameEnd = theme.calm ? "." : "!";

  return (
    <ThemeShell theme={theme}>
      {stage !== "closed" && <Burst theme={theme} />}

      {stage !== "open" ? (
        <GiftCover
          wish={wish}
          theme={theme}
          opening={stage === "opening"}
          onOpen={openGift}
        />
      ) : (
        <main className="mx-auto max-w-4xl px-4 py-14 sm:py-20">
          {/* Hero */}
          <header className="text-center">
            <div className="wx-in wx-bob text-7xl" style={delay(0)}>
              {theme.emoji}
            </div>

            <h1
              className="wx-in wx-display mt-6 text-4xl font-extrabold leading-tight sm:text-6xl"
              style={delay(0.15)}
            >
              {theme.greeting},
              <span className="wx-grad mt-2 block">
                {wish.recipientName}
                {nameEnd}
              </span>
            </h1>

            <p
              className="wx-in mx-auto mt-5 max-w-md text-lg text-slate-700"
              style={delay(0.3)}
            >
              {theme.sub}
            </p>

            {wish.occasionTitle && (
              <p
                className="wx-in mt-3 text-base font-semibold text-slate-900"
                style={delay(0.4)}
              >
                {wish.occasionTitle}
              </p>
            )}

            <div
              className="wx-in wx-glass mx-auto mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-slate-700"
              style={delay(0.5)}
            >
              <CalendarDays size={16} style={{ color: "var(--c1)" }} />
              {formatDate(wish.scheduledAt)}
            </div>
          </header>

          {/* Dedication */}
          {wish.dedicationName && (
            <div
              className="wx-in wx-glass mx-auto mt-14 max-w-2xl rounded-3xl p-8 text-center shadow-xl sm:p-10"
              style={delay(0.65)}
            >
              <Heart
                size={28}
                className="mx-auto"
                style={{ color: "var(--c1)" }}
                fill="currentColor"
              />
              <p className="mt-4 text-sm text-slate-500">A dedication for you</p>
              <p className="wx-display mt-3 text-2xl font-bold text-white sm:text-3xl">
                {wish.dedicationName}
              </p>
            </div>
          )}

          {/* Message */}
          {wish.donorMessage && (
            <section
              className="wx-in wx-glass relative mx-auto mt-8 max-w-2xl rounded-3xl p-8 shadow-xl sm:p-12"
              style={delay(0.8)}
            >
              <span
                aria-hidden="true"
                className="wx-display absolute left-6 top-2 select-none text-8xl leading-none opacity-30"
                style={{ color: "var(--c1)" }}
              >
                “
              </span>

              <h2 className="relative text-center text-sm font-semibold text-slate-500">
                A message for you
              </h2>

              <p className="wx-display relative mx-auto mt-6 max-w-prose whitespace-pre-wrap text-center text-lg leading-9 text-slate-900 sm:text-xl sm:leading-10">
                {wish.donorMessage}
              </p>
            </section>
          )}

          {/* Memories */}
          {media.length > 0 && (
            <section className="mt-16">
              <div className="wx-in mb-8 text-center" style={delay(0.95)}>
                <div
                  className="wx-glass mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
                  style={{ color: "var(--c1)" }}
                >
                  <ImageIcon size={26} />
                </div>
                <h2 className="wx-display mt-4 text-2xl font-extrabold text-white sm:text-3xl">
                  Special memories
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  {media.length} {media.length === 1 ? "moment" : "moments"}{" "}
                  captured just for you.
                </p>
              </div>

              <div
                className={`grid gap-5 ${
                  media.length === 1
                    ? "mx-auto max-w-2xl"
                    : "sm:grid-cols-2"
                }`}
              >
                {media.map((item, index) => (
                  <MediaCard
                    key={item._id || item.driveFileId || index}
                    item={item}
                    index={index}
                    onOpen={setLightboxSrc}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Footer */}
          <footer className="mt-20 text-center">
            <div
              className="wx-glass mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ color: "var(--c1)" }}
            >
              <Heart size={26} fill="currentColor" />
            </div>

            <h2 className="wx-display mt-5 text-2xl font-extrabold text-white">
              Keep smiling
            </h2>

            <p className="mt-3 text-sm text-slate-500">
              This moment was made possible through DWJD.
            </p>

            <button
              type="button"
              onClick={replay}
              className="wx-glass mt-8 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white active:scale-[.98]"
            >
              <RotateCcw size={16} />
              Replay the surprise
            </button>

            <p className="mt-8 text-xs text-slate-400">With love · DWJD</p>
          </footer>
        </main>
      )}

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