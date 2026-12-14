import { Capacitor } from "@capacitor/core";
import { BASE_URL } from "./api";
import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Home from "./pages/Navbar/Home";
import AI_Bot from "./pages/Ai_Bot";
import { lazy, Suspense } from "react";
import { ArrowUpRight, Clock, Github, Linkedin, Mail, MapPin, Phone } from "lucide-react";
import { CONTACT, DEVELOPER } from "./lib/contact";

// Leaflet is only needed when the visitor scrolls to the contact section.
const OfficeMap = lazy(() => import("./components/OfficeMap"));

// In the Android app there is no browser tab to open, so stay in the app.
const openPage = (path) => {
  if (Capacitor.isNativePlatform()) window.location.assign(path);
  else window.open(`${window.location.origin}${path}`, "_blank", "noopener,noreferrer");
};

import { PageLoader } from "./NetworkStatus"; // Signup uses "../NetworkStatus"; adjust if your path differs
import BrandMark from "./components/BrandMark";

const images = [
  "https://images.unsplash.com/photo-1504754524776-8f4f37790ca0?w=1600&q=80",
  "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=1600&q=80",
  "https://images.unsplash.com/photo-1528715471579-d1bcf0ba5e83?w=1600&q=80",
  "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=1600&q=80"
];

const quotes = [
  "Some people waste food without knowing its value.",
  "Some people wait all day for a single meal.",
  "This gap should not exist.",
  "DWJD exists to reduce that gap."
];

const captions = {
  en: [
    "Every day, usable food is thrown away.",
    "At the same time, people go hungry.",
    "This is not a food problem.",
    "It is a distribution problem."
  ],
  te: [
    "ప్రతి రోజు తినదగిన ఆహారం వృథా అవుతుంది.",
    "అదే సమయంలో చాలా మంది ఆకలితో ఉంటారు.",
    "ఇది ఆహార సమస్య కాదు.",
    "ఇది పంపిణీ సమస్య."
  ]
};

const stats = [
  { value: "1.3B", label: "Tons wasted yearly", icon: "trash" },
  { value: "828M", label: "Face hunger daily", icon: "users" },
  { value: "100%", label: "Free to use", icon: "gift" }
];

const foodEmojis = [
  "🍱", "🥗", "🍛", "🥘", "🍲", "🫕",
  "🥙", "🍜", "🥡", "🫙", "🍚", "🥞"
];

const API_BASE_URL = BASE_URL;

// ==========================================
// ICONS (inline SVG, no extra package needed)
// ==========================================
const ICONS = {
  logIn: (<><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="m10 17 5-5-5-5" /><path d="M15 12H3" /></>),
  sparkles: (<><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 3v4M17 5h4" /></>),
  bike: (<><circle cx="18.5" cy="17.5" r="3.5" /><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="15" cy="5" r="1" /><path d="M12 17.5V14l-3-3 4-3 2 3h2" /></>),
  megaphone: (<><path d="m3 11 18-5v12L3 14v-3z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></>),
  trash: (<><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>),
  users: (<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  gift: (<><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></>),
  mouse: (<><rect x="6" y="2" width="12" height="20" rx="6" /><path d="M12 6v4" /></>),
  volume: (<><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M19 5a9 9 0 0 1 0 14" /></>),
  volumeOff: (<><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="m22 9-6 6" /><path d="m16 9 6 6" /></>),
  arrowUpRight: (<><path d="M7 17 17 7" /><path d="M7 7h10v10" /></>),
  alert: (<><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></>),
  code: (<><path d="m16 18 6-6-6-6" /><path d="m8 6-6 6 6 6" /></>),
  file: (<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M16 13H8M16 17H8M10 9H8" /></>),
  download: (<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>),
  android: (<><path d="M5 16V10a7 7 0 0 1 14 0v6z" /><path d="M5 16h14v2a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" /><path d="m7 4 1.5 2.5M17 4l-1.5 2.5" /><path d="M9.5 11v.01M14.5 11v.01" /></>),
  heart: (<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z" />),
  leaf: (<><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" /><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" /></>)
};

function Icon({ name, size = 18, className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

function getDriveFileId(value = "") {
  const url = String(value || "");

  return (
    url.match(/\/file\/d\/([\w-]+)/)?.[1] ||
    url.match(/[?&]id=([\w-]+)/)?.[1] ||
    url.match(/drive\.google\.com\/open\?id=([\w-]+)/)?.[1] ||
    null
  );
}

function getPromotionImageUrl(value = "") {
  const id = getDriveFileId(value);

  return id
    ? `https://drive.google.com/uc?export=view&id=${id}`
    : value;
}

function getPromotionVideoEmbedUrl(value = "") {
  const id = getDriveFileId(value);

  return id
    ? `https://drive.google.com/file/d/${id}/preview?autoplay=1&mute=1`
    : value;
}

/*
 * Direct video URLs:
 * - Autoplay muted
 * - Loop continuously
 * - Custom mute/unmute icon only
 * - Volume set to 65% when unmuted
 * - No native video controls
 *
 * Google Drive preview URLs are rendered separately as iframes below.
 * Their internal controls cannot reliably be controlled by this component.
 */
function PromotionVideo({ videoUrl, imageUrl }) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = muted;
    video.volume = 0.65;

    if (video.paused) {
      video.play().catch(() => {
        // The browser may restrict autoplay.
      });
    }
  }, [muted, videoUrl]);

  return (
    <div className="promo-video-wrap">
      <video
        ref={videoRef}
        autoPlay
        muted={muted}
        loop
        playsInline
        preload="metadata"
        poster={imageUrl || undefined}
      >
        <source src={videoUrl} />
      </video>

      <button
        type="button"
        className="promo-mute-button"
        onClick={() => {
          const video = videoRef.current;
          if (!video) return;

          video.volume = 0.65;
          video.muted = !video.muted;
          setMuted(video.muted);
        }}
        aria-label={muted ? "Unmute video" : "Mute video"}
      >
        <Icon name={muted ? "volumeOff" : "volume"} size={17} />
      </button>
    </div>
  );
}

export default function OpeningPage() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const touchStartY = useRef(0);
  const currentDY = useRef(0);
  const isActive = useRef(false);

  const [index, setIndex] = useState(0);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [captionIndex, setCaptionIndex] = useState(0);
  const [language] = useState("en");

  const [pageOffset, setPageOffset] = useState(0);
  const [phase, setPhase] = useState("idle");
  const [emoji, setEmoji] = useState("🍱");
  const [ripple, setRipple] = useState(false);

  const [promotions, setPromotions] = useState([]);
  const [promotionsLoading, setPromotionsLoading] = useState(true);
  const [promotionsError, setPromotionsError] = useState("");

  // Newest DWJD Android APK, offered on the website only (not inside the app).
  const [androidApp, setAndroidApp] = useState(null);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return undefined;
    const controller = new AbortController();
    fetch(`${API_BASE_URL}/releases/android/latest?app=user`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.version && data?.download_url) setAndroidApp(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // PAGE LOADER: short splash on first visit + loader while navigating
  const [booting, setBooting] = useState(true);
  const [leaving, setLeaving] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setBooting(false), 900);
    return () => clearTimeout(timer);
  }, []);

  const goTo = (path, label) => {
    setLeaving(label);
    setTimeout(() => navigate(path), 450);
  };

  // Signup-style animation helpers
  const orb = (props) =>
    reduceMotion
      ? {}
      : {
          animate: props,
          transition: {
            duration: 18,
            repeat: Infinity,
            repeatType: "mirror",
            ease: "easeInOut"
          }
        };

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.5,
      delay: 0.15 + i * 0.07,
      ease: [0.22, 1, 0.36, 1]
    }
  });

  // Fetch public active promotions.
  useEffect(() => {
    let cancelled = false;

    const loadPromotions = async () => {
      try {
        setPromotionsLoading(true);
        setPromotionsError("");

        const response = await fetch(
          `${API_BASE_URL}/advertisements/active`
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.message || "Could not load promotions."
          );
        }

        if (!cancelled) {
          setPromotions(
            Array.isArray(data.advertisements)
              ? data.advertisements
              : []
          );
        }
      } catch (error) {
        if (!cancelled) {
          setPromotionsError(
            error.message || "Could not load promotions."
          );
        }
      } finally {
        if (!cancelled) {
          setPromotionsLoading(false);
        }
      }
    };

    loadPromotions();

    return () => {
      cancelled = true;
    };
  }, []);

  // Hero background slideshow.
  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % images.length);
    }, 4000);

    return () => clearInterval(timer);
  }, []);

  // Rotating quotes.
  useEffect(() => {
    const timer = setInterval(() => {
      setQuoteIndex((current) => (current + 1) % quotes.length);
    }, 4500);

    return () => clearInterval(timer);
  }, []);

  // Rotating captions.
  useEffect(() => {
    const timer = setInterval(() => {
      setCaptionIndex(
        (current) => (current + 1) % captions.en.length
      );
    }, 3500);

    return () => clearInterval(timer);
  }, []);

  // Pull-down interaction.
  useEffect(() => {
    const TRIGGER = 72;

    const onStart = (clientY) => {
      if (window.scrollY !== 0) return;

      touchStartY.current = clientY;
      currentDY.current = 0;
      isActive.current = true;

      setEmoji(
        foodEmojis[
          Math.floor(Math.random() * foodEmojis.length)
        ]
      );
    };

    const onMove = (clientY) => {
      if (!isActive.current) return;

      if (window.scrollY !== 0) {
        isActive.current = false;
        setPageOffset(0);
        setPhase("idle");
        return;
      }

      const raw = clientY - touchStartY.current;

      if (raw <= 0) {
        setPageOffset(0);
        setPhase("idle");
        return;
      }

      currentDY.current = raw;

      const offset = Math.min(Math.log1p(raw) * 18, 110);

      setPageOffset(offset);
      setPhase("pulling");
    };

    const onEnd = () => {
      if (!isActive.current) return;

      isActive.current = false;

      if (currentDY.current > TRIGGER) {
        setPhase("snap");
        setRipple(false);

        setTimeout(() => {
          setPageOffset(0);
          setPhase("done");
          setRipple(true);

          setTimeout(() => {
            setPhase("idle");
            setRipple(false);
          }, 1200);
        }, 80);
      } else {
        setPhase("snap");

        setTimeout(() => {
          setPageOffset(0);
          setPhase("idle");
        }, 450);
      }
    };

    let mouseDown = false;

    const onTouchStart = (event) =>
      onStart(event.touches[0].clientY);

    const onTouchMove = (event) =>
      onMove(event.touches[0].clientY);

    const onTouchEnd = () => onEnd();

    const onMouseDown = (event) => {
      mouseDown = true;
      onStart(event.clientY);
    };

    const onMouseMove = (event) => {
      if (mouseDown) onMove(event.clientY);
    };

    const onMouseUp = () => {
      if (mouseDown) {
        mouseDown = false;
        onEnd();
      }
    };

    window.addEventListener("touchstart", onTouchStart, {
      passive: true
    });
    window.addEventListener("touchmove", onTouchMove, {
      passive: true
    });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const progress = Math.min(pageOffset / 72, 1);
  const isSnapping = phase === "snap" || phase === "done";
  const isDone = phase === "done";

  const pageStyle = {
    transform: `translateY(${pageOffset}px)`,
    transition: isSnapping
      ? "transform 0.45s cubic-bezier(0.34,1.56,0.64,1)"
      : "none",
    willChange: "transform"
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700;800&display=swap');

        *,*::before,*::after {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        html,body {
          overflow-x: hidden;
          background: #141414;
          color-scheme: dark;
        }

        .op-root {
          --lime: #16a34a;
          --teal: #15803d;
          --ink: #ffffff;
          --glass: #141414;
          --glass-line: #262626;
          position: relative;
          font-family: 'DM Sans', system-ui, sans-serif;
          background: #141414;
          color: #f5f5f5;
          min-height: 100vh;
          overflow-x: hidden;
        }

        /* drifting lights behind everything */
        .op-root::before,.op-root::after {
          content: "";
          position: fixed;
          z-index: 0;
          width: 520px;
          height: 520px;
          border-radius: 50%;
          filter: blur(90px);
          pointer-events: none;
          animation: orbDrift 18s ease-in-out infinite alternate;
        }

        .op-root::before {
          top: -12%;
          left: -10%;
          background: rgba(34,197,94,.10);
        }

        .op-root::after {
          bottom: -18%;
          right: -12%;
          background: rgba(34,197,94,.10);
          animation-duration: 22s;
          animation-direction: alternate-reverse;
        }

        @keyframes orbDrift {
          from { transform: translate(0,0); }
          to { transform: translate(90px,60px); }
        }

        /* Signup-style extra orb, grain and brand */
        .op-orb {
          position: fixed;
          z-index: 0;
          border-radius: 50%;
          filter: blur(80px);
          pointer-events: none;
        }

        .op-grain {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          opacity: .5;
          background-image: none;
          background-size: 24px 24px;
          -webkit-mask-image: radial-gradient(ellipse at center,#000 25%,transparent 75%);
          mask-image: radial-gradient(ellipse at center,#000 25%,transparent 75%);
        }

        .op-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 26px;
        }

        .op-logo {
          width: 48px;
          height: 48px;
          border-radius: 16px;
          display: grid;
          place-items: center;
          box-shadow: 0 10px 30px -8px rgba(0,0,0,0.5);
        }

        .op-brand b {
          display: block;
          font-size: 20px;
          font-weight: 800;
          letter-spacing: -.01em;
          text-align: left;
        }

        .op-brand small {
          display: block;
          margin-top: 3px;
          font-size: 10px;
          letter-spacing: .16em;
          color: #a3a3a3;
          text-align: left;
        }

        /* shared glass surface */
        .op-stat,.promo-card,.promo-empty,.promo-state,.developer-card,.promo-float {
          background: var(--glass);
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          border: 1px solid var(--glass-line);
          box-shadow: 0 24px 70px -22px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0);
        }

        /* PULL STRIP */
        .pull-strip {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          height: 110px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #141414;
          z-index: 1;
          pointer-events: none;
        }

        .pull-emoji {
          font-size: 42px;
          line-height: 1;
          transform-origin: center;
          filter: drop-shadow(0 4px 16px rgba(34,197,94,0.22));
        }

        .pull-hint {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: .12em;
          text-transform: uppercase;
          color: var(--lime);
        }

        .pull-track {
          width: 56px;
          height: 4px;
          background: #1a1a1a;
          border-radius: 100px;
          overflow: hidden;
        }

        .pull-fill {
          height: 100%;
          border-radius: 100px;
          background: linear-gradient(90deg,var(--lime),var(--teal));
          box-shadow: 0 0 10px rgba(34,197,94,0.24);
          transition: width .04s linear;
        }

        .burst-ring {
          position: fixed;
          top: 55px;
          left: 50%;
          transform: translateX(-50%);
          width: 60px;
          height: 60px;
          border-radius: 50%;
          border: 2px solid #16a34a;
          pointer-events: none;
          z-index: 9999;
          animation: burstRing .6s ease-out forwards;
        }

        @keyframes burstRing {
          0% { width: 40px; height: 40px; opacity: 1; margin-left: -20px; margin-top: -20px; }
          100% { width: 240px; height: 240px; opacity: 0; margin-left: -120px; margin-top: -120px; }
        }

        .full-ripple {
          position: fixed;
          inset: 0;
          background: rgba(34,197,94,.10);
          pointer-events: none;
          z-index: 9998;
          animation: fullRipple .7s ease-out forwards;
        }

        @keyframes fullRipple {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }

        .op-page {
          position: relative;
          z-index: 2;
        }

        /* HERO */
        .op-hero {
          position: relative;
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .op-bg {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .op-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(to bottom, rgba(10,10,10,.72) 0%, rgba(10,10,10,.82) 55%, #0a0a0a 100%);
        }

        .op-noise {
          position: absolute;
          inset: 0;
          opacity: .04;
          pointer-events: none;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        }

        .op-content {
          position: relative;
          z-index: 10;
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          /* Bottom room for the carousel dots (130px up) and the scroll cue,
             so they never sit on top of the buttons. */
          padding: 80px 24px 168px;
          min-height: 100vh;
        }

        .op-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          background: rgba(34,197,94,.10);
          border: 1px solid rgba(34,197,94,.35);
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          border-radius: 100px;
          padding: 8px 18px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .14em;
          text-transform: uppercase;
          color: var(--lime);
          margin-bottom: 28px;
          animation: fadeUp .8s ease both;
        }

        .op-eyebrow-dot {
          width: 7px;
          height: 7px;
          background: var(--lime);
          border-radius: 50%;
          box-shadow: 0 0 10px var(--lime);
          animation: blink 2s ease-in-out infinite;
        }

        @keyframes blink {
          0%,100% { opacity: 1; }
          50% { opacity: .3; }
        }

        .op-title {
          font-size: clamp(42px,8vw,92px);
          font-weight: 800;
          line-height: 1.02;
          letter-spacing: -.035em;
          margin-bottom: 14px;
          animation: fadeUp .8s .1s ease both;
        }

        .op-title-accent {
          display: block;
          background: linear-gradient(#16a34a,#16a34a);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          color: var(--lime);
        }

        .op-subtitle {
          max-width: 540px;
          color: #d4d4d4;
          font-size: clamp(15px,2vw,18px);
          font-weight: 400;
          line-height: 1.7;
          margin-bottom: 24px;
          animation: fadeUp .8s .2s ease both;
        }

        .op-caption {
          font-size: clamp(14px,1.8vw,17px);
          color: #4ade80;
          font-style: italic;
          font-weight: 400;
          min-height: 28px;
          margin-bottom: 8px;
        }

        .op-quote {
          font-size: 13px;
          color: #a3a3a3;
          font-style: italic;
          min-height: 22px;
          margin-bottom: 38px;
        }

        .op-stats {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
          justify-content: center;
          margin-bottom: 46px;
          animation: fadeUp .8s .35s ease both;
        }

        .op-stat {
          display: flex;
          flex-direction: column;
          align-items: center;
          min-width: 150px;
          padding: 20px 22px 18px;
          border-radius: 22px;
          text-align: center;
          transition: transform .3s, border-color .3s;
        }

        .op-stat:hover {
          transform: translateY(-5px);
          border-color: rgba(34,197,94,.35);
        }

        .op-stat-icon {
          display: grid;
          place-items: center;
          width: 40px;
          height: 40px;
          margin-bottom: 12px;
          border-radius: 13px;
          color: var(--lime);
          background: rgba(34,197,94,.10);
          border: 1px solid rgba(34,197,94,.35);
        }

        .op-stat-val {
          font-size: clamp(26px,4vw,36px);
          font-weight: 800;
          color: #f5f5f5;
          line-height: 1;
          letter-spacing: -.02em;
        }

        .op-stat-label {
          font-size: 12px;
          color: #a3a3a3;
          margin-top: 6px;
          max-width: 120px;
        }

        .op-stat-div { display: none; }

        .op-buttons {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          justify-content: center;
          animation: fadeUp .8s .45s ease both;
        }

        .op-btn {
          position: relative;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          gap: 9px;
          padding: 14px 26px;
          border-radius: 14px;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          transition: transform .25s cubic-bezier(.34,1.56,.64,1), box-shadow .3s, background .3s;
          border: none;
          outline: none;
          white-space: nowrap;
        }

        .op-btn:hover { transform: translateY(-3px); }
        .op-btn:active { transform: scale(.97); }
        .op-btn:focus-visible { box-shadow: 0 0 0 4px rgba(34,197,94,0.16); }

        .op-btn-outline {
          background: #1a1a1a;
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          border: 1px solid #262626;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0);
          color: #f5f5f5;
        }

        .op-btn-outline:hover {
          background: #222222;
          box-shadow: 0 10px 28px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0);
        }

        .op-btn-primary {
          background: #16a34a;
          color: var(--ink);
          box-shadow: 0 14px 34px -10px rgba(34,197,94,0.24), inset 0 1px 0 rgba(255,255,255,0);
        }

        .op-btn-primary:hover {
          box-shadow: 0 18px 40px -10px rgba(34,197,94,0.24), inset 0 1px 0 rgba(255,255,255,0);
        }

        .op-btn-primary::after {
          content: "";
          position: absolute;
          inset: 0;
          transform: translateX(-120%);
          background:none;
          transition: transform .8s;
        }

        .op-btn-primary:hover::after { transform: translateX(120%); }

        .op-btn svg { flex-shrink: 0; }

        /* ANDROID APK HIGHLIGHT */
        .op-apk {
          margin-top: 28px;
          width: min(560px, 100%);
          padding: 18px 20px 14px;
          border-radius: 20px;
          background: rgba(20,20,20,.82);
          border: 1px solid rgba(34,197,94,.45);
          box-shadow: 0 0 0 4px rgba(34,197,94,.08), 0 18px 44px -12px rgba(34,197,94,.35);
          text-align: left;
        }

        .op-apk-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .14em;
          text-transform: uppercase;
          color: var(--lime);
          margin-bottom: 12px;
        }

        .op-apk-body {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .op-apk-icon {
          flex-shrink: 0;
          display: grid;
          place-items: center;
          width: 48px;
          height: 48px;
          border-radius: 14px;
          background: rgba(34,197,94,.14);
          color: #4ade80;
        }

        .op-apk-text {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .op-apk-text b { font-size: 15px; color: #fff; }
        .op-apk-text small { font-size: 12.5px; color: #a3a3a3; }

        .op-apk-btn { text-decoration: none; flex-shrink: 0; }

        .op-apk-note {
          margin: 12px 0 0;
          font-size: 11.5px;
          line-height: 1.5;
          color: #8a8a8a;
        }

        @media (max-width: 520px) {
          .op-apk-body { flex-wrap: wrap; }
          .op-apk-btn { width: 100%; justify-content: center; }
        }

        .op-scroll {
          position: absolute;
          bottom: 28px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 10;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
          opacity: .55;
          color: #f5f5f5;
        }

        .op-scroll svg { animation: bob 2s ease-in-out infinite; }

        @keyframes bob {
          0%,100% { transform: translateY(0); }
          50% { transform: translateY(5px); }
        }

        .op-scroll-line {
          width: 1px;
          height: 34px;
          background: #141414;
          animation: scrollLine 2s ease-in-out infinite;
        }

        @keyframes scrollLine {
          0% { transform: scaleY(0); transform-origin: top; }
          50% { transform: scaleY(1); transform-origin: top; }
          51% { transform: scaleY(1); transform-origin: bottom; }
          100% { transform: scaleY(0); transform-origin: bottom; }
        }

        .op-scroll-text {
          font-size: 10px;
          letter-spacing: .14em;
          text-transform: uppercase;
          color: #d4d4d4;
        }

        .op-dots {
          position: absolute;
          bottom: 130px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 10;
          display: flex;
          gap: 6px;
        }

        .op-dot {
          width: 6px;
          height: 6px;
          border-radius: 100px;
          background: #222222;
          transition: all .4s ease;
        }

        .op-dot.active {
          width: 26px;
          background: linear-gradient(90deg,var(--lime),var(--teal));
        }

        .op-divider {
          position: relative;
          z-index: 2;
          width: 100%;
          height: 1px;
          background: #141414;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(24px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (max-width: 640px) {
          .op-stats { gap: 12px; }
          .op-stat { min-width: 128px; padding: 16px; }
          .op-dots { bottom: 118px; }
        }

        /* PROMOTIONS */
        .promo-section {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          padding: clamp(72px,9vw,124px) 24px 92px;
          background: transparent;
          color: #f5f5f5;
        }

        .promo-section::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          opacity: .35;
          background-image: none;
          background-size: 26px 26px;
          -webkit-mask-image: linear-gradient(to bottom,#000,transparent 85%);
          mask-image: linear-gradient(to bottom,#000,transparent 85%);
        }

        .promo-shell {
          max-width: 1240px;
          margin: 0 auto;
        }

        .promo-heading {
          text-align: center;
          max-width: 760px;
          margin: 0 auto 52px;
        }

        .promo-kicker {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          padding: 8px 14px;
          border: 1px solid rgba(34,197,94,.35);
          border-radius: 999px;
          background: rgba(34,197,94,.10);
          color: var(--lime);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .16em;
          text-transform: uppercase;
        }

        .promo-kicker-dot,
        .promo-media-tag span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--lime);
          box-shadow: 0 0 12px var(--lime);
        }

        .promo-overline {
          margin: 28px 0 9px;
          color: #a3a3a3;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .22em;
          text-transform: uppercase;
        }

        .promo-heading h2 {
          font-size: clamp(40px,6.3vw,72px);
          line-height: 1.05;
          letter-spacing: -.04em;
          font-weight: 800;
          color: #f5f5f5;
        }

        .promo-heading h2 span { color: var(--lime); }

        .promo-intro {
          max-width: 520px;
          margin: 18px auto 0;
          color: #a3a3a3;
          font-size: 15px;
          line-height: 1.8;
        }

        .promo-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(min(100%,340px),1fr));
          gap: 24px;
          align-items: stretch;
        }

        .promo-card {
          overflow: hidden;
          position: relative;
          border-radius: 26px;
          transition: border-color .3s, box-shadow .3s;
        }

        .promo-card::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 3;
          border-radius: inherit;
          pointer-events: none;
          background: none;
        }

        .promo-card:hover {
          border-color: rgba(34,197,94,.35);
          box-shadow: 0 30px 80px -20px rgba(0,0,0,0.40), 0 0 40px -10px rgba(34,197,94,0.11), inset 0 1px 0 rgba(255,255,255,0);
        }

        .promo-media {
          position: relative;
          overflow: hidden;
          aspect-ratio: 16 / 9;
          background: #141414;
        }

        .promo-media::after {
          content: "";
          position: absolute;
          inset: 35% 0 0;
          background: linear-gradient(to bottom,transparent,rgba(0,0,0,.65));
          pointer-events: none;
        }

        .promo-video-wrap {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          background: #141414;
        }

        .promo-video-wrap video {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          border: 0;
        }

        .promo-mute-button {
          position: absolute;
          top: 14px;
          left: 14px;
          z-index: 15;
          display: grid;
          place-items: center;
          width: 38px;
          height: 38px;
          border: 1px solid #262626;
          border-radius: 50%;
          background: rgba(0,0,0,.65);
          color: #f5f5f5;
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          cursor: pointer;
          transition: background .2s, border-color .2s, transform .2s;
        }

        .promo-mute-button:hover {
          background: rgba(34,197,94,.16);
          border-color: #16a34a;
          transform: scale(1.08);
        }

        .promo-mute-button:focus-visible {
          outline: 2px solid var(--lime);
          outline-offset: 3px;
        }

        .promo-media img,
        .promo-media video,
        .promo-media iframe {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          border: 0;
          transition: transform .65s cubic-bezier(.2,.7,.2,1);
        }

        .promo-card:hover .promo-media img { transform: scale(1.05); }

        .promo-media-tag {
          position: absolute;
          z-index: 2;
          right: 14px;
          top: 14px;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 7px 12px;
          border: 1px solid #262626;
          border-radius: 999px;
          background: rgba(0,0,0,.65);
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          color: #f5f5f5;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .12em;
          text-transform: uppercase;
        }

        .promo-media-placeholder {
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: var(--lime);
        }

        .promo-media-placeholder small {
          font-size: 9px;
          font-weight: 700;
          letter-spacing: .22em;
        }

        .promo-card-body { padding: 23px 24px 21px; }

        .promo-brand-row {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 18px;
        }

        .promo-brand-mark {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border-radius: 11px;
          color: var(--ink);
          background: #16a34a;
          box-shadow: 0 6px 18px -6px rgba(34,197,94,0.24);
          font-size: 14px;
          font-weight: 800;
        }

        .promo-brand-name {
          color: var(--lime);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .14em;
          text-transform: uppercase;
        }

        .promo-card-body h3 {
          font-size: clamp(20px,2vw,25px);
          font-weight: 700;
          line-height: 1.3;
          letter-spacing: -.02em;
          color: #f5f5f5;
        }

        .promo-description {
          margin-top: 12px;
          color: #a3a3a3;
          font-size: 13px;
          line-height: 1.8;
          white-space: pre-wrap;
          display: -webkit-box;
          -webkit-line-clamp: 4;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .promo-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 24px;
          padding-top: 17px;
          border-top: 1px solid #222222;
        }

        .promo-type {
          display: inline-flex;
          align-items: center;
          max-width: calc(100% - 46px);
          padding: 7px 12px;
          border: 1px solid #262626;
          border-radius: 999px;
          background: #141414;
          color: #d4d4d4;
          font-size: 11px;
          font-weight: 600;
          text-transform: capitalize;
        }

        .promo-arrow {
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: 1px solid rgba(34,197,94,.35);
          color: var(--lime);
          transition: background .25s, transform .25s, color .25s;
        }

        .promo-card:hover .promo-arrow {
          background: var(--lime);
          color: var(--ink);
          transform: translate(2px,-2px);
        }

        /* Empty state */
        .promo-empty {
          position: relative;
          isolation: isolate;
          display: grid;
          grid-template-columns: minmax(0,1.05fr) minmax(320px,.95fr);
          align-items: center;
          gap: clamp(30px,6vw,88px);
          min-height: 420px;
          overflow: hidden;
          padding: clamp(30px,6vw,76px);
          border-radius: 32px;
        }

        .promo-empty::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          background:
            #141414;
        }

        .promo-empty-copy {
          position: relative;
          z-index: 2;
          max-width: 550px;
          text-align: left;
        }

        .promo-empty-label {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: var(--lime);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .16em;
          text-transform: uppercase;
        }

        .promo-live-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--lime);
          box-shadow: 0 0 14px var(--lime);
          animation: blink 2s ease-in-out infinite;
        }

        .promo-empty h3 {
          max-width: 570px;
          margin-top: 24px;
          color: #f5f5f5;
          font-size: clamp(32px,4.4vw,54px);
          font-weight: 800;
          letter-spacing: -.035em;
          line-height: 1.1;
        }

        .promo-empty h3 em {
          color: var(--lime);
          font-style: normal;
        }

        .promo-empty p {
          max-width: 465px;
          margin: 20px 0 0;
          color: #a3a3a3;
          font-size: 14px;
          line-height: 1.9;
        }

        .promo-empty-bottom {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-top: 34px;
          color: #a3a3a3;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: .14em;
          text-transform: uppercase;
        }

        .promo-empty-rule {
          width: 38px;
          height: 2px;
          border-radius: 2px;
          background: linear-gradient(90deg,var(--lime),var(--teal));
        }

        .promo-empty-art {
          position: relative;
          display: grid;
          place-items: center;
          min-height: 310px;
          overflow: visible;
        }

        .promo-art-glow {
          position: absolute;
          width: min(74%,280px);
          aspect-ratio: 1;
          border-radius: 50%;
          background: none;
          filter: blur(6px);
        }

        .promo-orbit {
          position: absolute;
          left: 50%;
          top: 50%;
          border: 1px solid rgba(34,197,94,.35);
          border-radius: 50%;
          transform: translate(-50%,-50%) rotate(-24deg);
          animation: orbitSpin 30s linear infinite;
        }

        .promo-orbit-one { width: 270px; height: 190px; }

        .promo-orbit-two {
          width: 220px;
          height: 290px;
          transform: translate(-50%,-50%) rotate(36deg);
          border-color: rgba(34,197,94,.35);
          animation-direction: reverse;
          animation-duration: 40s;
        }

        @keyframes orbitSpin {
          to { rotate: 360deg; }
        }

        .promo-art-core {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 120px;
          height: 120px;
          border: 1px solid #262626;
          border-radius: 34px;
          background: #141414;
          box-shadow: 0 0 0 12px rgba(34,197,94,0.02), 0 20px 60px rgba(0,0,0,0.35), inset 0 1px rgba(255,255,255,0);
          color: #f5f5f5;
          animation: coreFloat 5s ease-in-out infinite;
        }

        @keyframes coreFloat {
          0%,100% { transform: rotate(-7deg) translateY(0); }
          50% { transform: rotate(-7deg) translateY(-8px); }
        }

        .promo-art-core small {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .26em;
        }

        .promo-float {
          position: absolute;
          z-index: 3;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 12px 16px;
          border-radius: 16px;
          animation: coreFloat2 6s ease-in-out infinite;
        }

        @keyframes coreFloat2 {
          0%,100% { translate: 0 0; }
          50% { translate: 0 -7px; }
        }

        .promo-float-top { top: 20px; right: -4px; }
        .promo-float-bottom { bottom: 32px; left: -4px; animation-delay: 1.5s; }

        .promo-float-icon {
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border: 1px solid rgba(34,197,94,.35);
          border-radius: 11px;
          background: rgba(34,197,94,.10);
          color: var(--lime);
        }

        .promo-float b,
        .promo-float small { display: block; }

        .promo-float b {
          color: #f5f5f5;
          font-size: 12px;
          font-weight: 700;
        }

        .promo-float small {
          margin-top: 3px;
          color: #a3a3a3;
          font-size: 10px;
        }

        .promo-art-caption {
          position: absolute;
          bottom: -2px;
          color: #737373;
          font-size: 8px;
          font-weight: 700;
          letter-spacing: .22em;
          text-align: center;
        }

        .promo-state {
          min-height: 210px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 18px;
          color: #d4d4d4;
          text-align: center;
          border-radius: 26px;
        }

        .promo-loader {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #141414;
          -webkit-mask: radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));
          mask: radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));
          animation: promoSpin .9s linear infinite;
        }

        @keyframes promoSpin { to { transform: rotate(360deg); } }

        .promo-state-error {
          color: #f87171;
          padding: 24px;
          border-color: rgba(239,68,68,.35);
          background: rgba(239,68,68,.12);
        }

        .promo-state-icon {
          display: grid;
          place-items: center;
          width: 40px;
          height: 40px;
          border: 1px solid rgba(239,68,68,.35);
          border-radius: 50%;
        }

        .promo-footnote {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 18px;
          margin: 42px auto 0;
          color: #a3a3a3;
          font-size: 12px;
          letter-spacing: .06em;
          text-align: center;
        }

        .promo-footnote-line {
          width: min(10vw,100px);
          height: 1px;
          background: #141414;
        }

        .promo-footnote-line:last-child { transform: rotate(180deg); }

        @media (max-width: 760px) {
          .promo-empty {
            grid-template-columns: 1fr;
            gap: 18px;
            padding: 34px 25px;
          }
          .promo-empty-copy { text-align: center; margin: 0 auto; }
          .promo-empty h3 { font-size: clamp(30px,8vw,44px); }
          .promo-empty p { margin-left: auto; margin-right: auto; }
          .promo-empty-bottom { justify-content: center; margin-top: 24px; }
          .promo-empty-art { min-height: 280px; }
          .promo-float-top { right: 0; }
          .promo-float-bottom { left: 0; }
        }

        @media (max-width: 640px) {
          .promo-section { padding: 70px 17px 68px; }
          .promo-heading { margin-bottom: 34px; }
          .promo-grid { gap: 17px; }
          .promo-card-body { padding: 20px; }
          .promo-footnote { gap: 10px; font-size: 11px; }
          .promo-footnote-line { width: 28px; }
        }

        /* DEVELOPER DETAILS */
        .developer-section {
          position: relative;
          z-index: 2;
          padding: 90px 20px;
          display: flex;
          justify-content: center;
        }

        .developer-card {
          position: relative;
          width: 100%;
          max-width: 750px;
          padding: 55px 30px;
          text-align: center;
          border-radius: 30px;
        }

        .developer-card::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          background: none;
        }

        .developer-icon {
          display: grid;
          place-items: center;
          width: 64px;
          height: 64px;
          margin: 0 auto 20px;
          border-radius: 20px;
          color: var(--lime);
          background: #141414;
          border: 1px solid #262626;
          box-shadow: 0 10px 30px -8px rgba(34,197,94,0.20), inset 0 1px 0 rgba(255,255,255,0);
          animation: coreFloat2 5s ease-in-out infinite;
        }

        .developer-photo {
          display: block;
          width: 112px;
          height: 112px;
          margin: 0 auto 14px;
          border-radius: 50%;
          object-fit: cover;
          background: #1a1a1a;
          box-shadow: 0 0 0 4px #0a0a0a, 0 0 0 6px #16a34a, 0 18px 40px -12px rgba(34,197,94,.45);
        }

        .developer-card p.developer-name {
          margin: 0;
          color: #f5f5f5;
          font-size: 20px;
          font-weight: 800;
        }

        .developer-card p.developer-role {
          margin: 4px auto 22px;
          color: #a3a3a3;
          font-size: 14px;
        }

        .developer-label {
          color: var(--lime);
          font-size: 11px;
          letter-spacing: .22em;
          font-weight: 800;
        }

        .developer-card h2 {
          font-size: clamp(32px,5vw,46px);
          font-weight: 800;
          letter-spacing: -.03em;
          color: #f5f5f5;
          margin: 16px 0;
        }

        .developer-card h2 span { color: var(--lime); }

        .developer-card p {
          position: relative;
          max-width: 480px;
          margin: 0 auto;
          color: #a3a3a3;
          font-size: 14px;
          line-height: 1.8;
        }

        .developer-buttons {
          position: relative;
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 14px;
          margin-top: 32px;
        }

        .developer-btn {
          position: relative;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 14px 24px;
          border-radius: 14px;
          text-decoration: none;
          font-size: 14px;
          font-weight: 700;
          transition: transform .3s, box-shadow .3s, background .3s;
        }

        .developer-btn:focus-visible {
          outline: none;
          box-shadow: 0 0 0 4px rgba(34,197,94,0.16);
        }

        .developer-view {
          background: #16a34a;
          color: var(--ink);
          box-shadow: 0 14px 34px -10px rgba(34,197,94,0.24), inset 0 1px 0 rgba(255,255,255,0);
        }

        .developer-download {
          background: #1a1a1a;
          border: 1px solid #262626;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0);
          color: #f5f5f5;
        }

        .developer-download:hover { background: #222222; }

        .developer-btn:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 34px rgba(34,197,94,0.11);
        }

        .developer-footer {
          position: relative;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 42px;
          padding-top: 20px;
          border-top: 1px solid #222222;
          color: #a3a3a3;
          font-size: 12px;
        }

        .developer-footer span {
          display: inline-flex;
          align-items: center;
          gap: 7px;
        }

        .developer-footer svg { color: #f87171; }

        .developer-socials {
          position: relative;
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 16px;
        }

        .developer-socials a {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          border-radius: 12px;
          color: #d4d4d4;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
          background: #141414;
          border: 1px solid #262626;
          transition: border-color .2s, color .2s, transform .2s;
        }

        .developer-socials a svg { color: var(--lime); }
        .developer-socials a:hover { color: #fff; border-color: rgba(34,197,94,.5); transform: translateY(-2px); }

        /* GET IN TOUCH */
        .op-contact {
          position: relative;
          z-index: 2;
          padding: 30px 20px 40px;
        }

        .op-contact-inner {
          width: min(1120px, 100%);
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 28px;
          align-items: center;
          padding: clamp(24px, 4vw, 40px);
          border-radius: 30px;
          background: #111111;
          border: 1px solid #262626;
        }

        .op-contact-info h2 {
          margin: 14px 0 12px;
          font-size: clamp(28px, 4.4vw, 42px);
          line-height: 1.1;
          font-weight: 800;
          letter-spacing: -.03em;
          color: #f5f5f5;
        }

        .op-contact-info h2 span { color: var(--lime); }

        .op-contact-info p {
          margin: 0 0 24px;
          color: #a3a3a3;
          font-size: 15px;
          line-height: 1.75;
        }

        .op-contact-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .op-contact-list li {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 12px 14px;
          border-radius: 16px;
          background: #161616;
          border: 1px solid #232323;
        }

        .op-contact-list small {
          display: block;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .1em;
          text-transform: uppercase;
          color: #737373;
          margin-bottom: 3px;
        }

        .op-contact-list a,
        .op-contact-list li > div > span {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          color: #f5f5f5;
          font-size: 15px;
          font-weight: 700;
          text-decoration: none;
          overflow-wrap: anywhere;
        }

        .op-contact-list a:hover { color: var(--lime); }

        .op-contact-icon {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 40px;
          height: 40px;
          border-radius: 12px;
          color: var(--lime);
          background: rgba(34,197,94,.1);
          border: 1px solid rgba(34,197,94,.28);
        }

        .op-contact-map-fallback {
          height: 420px;
          border-radius: 20px;
          background: #161616;
          border: 1px solid #262626;
        }

        .op-footer {
          width: min(1120px, 100%);
          margin: 28px auto 0;
          padding-top: 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 14px;
          border-top: 1px solid #1f1f1f;
          color: #737373;
          font-size: 13px;
        }

        .op-footer-links { display: inline-flex; gap: 8px; }
        .op-footer-privacy { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
        .op-footer-privacy:hover { color: var(--lime); }

        .op-footer-links a {
          display: grid;
          place-items: center;
          width: 38px;
          height: 38px;
          border-radius: 12px;
          color: #a3a3a3;
          background: #141414;
          border: 1px solid #262626;
          transition: color .2s, border-color .2s;
        }

        .op-footer-links a:hover { color: var(--lime); border-color: rgba(34,197,94,.5); }

        @media (max-width: 900px) {
          .op-contact-inner { grid-template-columns: 1fr; }
        }

        @media (max-width: 500px) {
          .op-footer { justify-content: center; text-align: center; }
          .developer-card { padding: 40px 20px; }
          .developer-buttons { flex-direction: column; }
          .developer-btn { width: 100%; }
          .developer-footer { justify-content: center; }
        }

        @media (prefers-reduced-motion: reduce) {
          .op-root::before,.op-root::after,
          .op-eyebrow,.op-title,.op-subtitle,.op-stats,.op-buttons,
          .op-eyebrow-dot,.op-scroll svg,.op-scroll-line,
          .promo-orbit,.promo-art-core,.promo-float,.promo-live-dot,
          .developer-icon,.promo-loader { animation: none; }
        }
      `}</style>

      {/* PAGE LOADER (same spinner used across the app) */}
      <AnimatePresence>
        {(booting || leaving) && (
          <motion.div
            key="loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ position: "relative", zIndex: 100 }}
          >
            <PageLoader full label={leaving || "Loading DWJD…"} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="op-root">
        {/* SIGNUP-STYLE BACKGROUND */}
        <motion.div
          className="op-orb"
          style={{
            width: 300,
            height: 300,
            top: "45%",
            right: "18%",
            background: "rgba(20,184,166,.12)"
          }}
          {...orb({ x: [0, -60], y: [0, 80] })}
        />
        <div className="op-grain" />

        {/* PULL STRIP */}
        <div className="pull-strip">
          <span
            className="pull-emoji"
            style={{
              transform: isDone
                ? "scale(1.4)"
                : `scale(${0.4 + progress * 0.8}) rotate(${(progress - 0.5) * 25}deg)`,
              transition: isDone
                ? "transform 0.35s cubic-bezier(0.34,1.56,0.64,1)"
                : "none",
              opacity: Math.max(progress * 1.4, isDone ? 1 : 0)
            }}
          >
            {emoji}
          </span>

          <span
            className="pull-hint"
            style={{ opacity: progress * 1.5 }}
          >
            {isDone
              ? "💚 Thank you!"
              : progress >= 1
              ? "↑ Release!"
              : "↓ Pull to refresh"}
          </span>

          <div
            className="pull-track"
            style={{ opacity: progress * 1.5 }}
          >
            <div
              className="pull-fill"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>

        {ripple && <div className="burst-ring" key="ring" />}
        {ripple && <div className="full-ripple" key="ripple" />}

        {/* HERO */}
        <div className="op-page" style={pageStyle}>
          <div className="op-hero">
            <AnimatePresence>
              <motion.img
                key={index}
                src={images[index]}
                className="op-bg"
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.2 }}
              />
            </AnimatePresence>

            <div className="op-overlay" />
            <div className="op-noise" />

            <div className="op-content">
              {/* BRAND */}
              <motion.div className="op-brand" {...rise(0)}>
                <motion.div
                  className="op-logo"
                  animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                >
                  <BrandMark size={48} radius={16} />
                </motion.div>
                <div>
                  <b>DWJD</b>
                  <small>DON'T WASTE · JUST DONATE</small>
                </div>
              </motion.div>

              <div className="op-eyebrow">
                <span className="op-eyebrow-dot" />
                Fighting Food Waste Since Day One
              </div>

              <h1 className="op-title">
                Don't Waste.
                <span className="op-title-accent">
                  Just Donate.
                </span>
              </h1>

              <p className="op-subtitle">
                DWJD connects surplus food and essentials with people
                who truly need them — securely, transparently, and
                with love.
              </p>

              <AnimatePresence mode="wait">
                <motion.p
                  key={captionIndex + language}
                  className="op-caption"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.5 }}
                >
                  {captions[language][captionIndex]}
                </motion.p>
              </AnimatePresence>

              <AnimatePresence mode="wait">
                <motion.p
                  key={quoteIndex}
                  className="op-quote"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6 }}
                >
                  "{quotes[quoteIndex]}"
                </motion.p>
              </AnimatePresence>

              <div className="op-stats">
                {stats.map((stat, i) => (
                  <div key={i} style={{ display: "contents" }}>
                    {i > 0 && <div className="op-stat-div" />}

                    <div className="op-stat">
                      <span className="op-stat-icon">
                        <Icon name={stat.icon} size={20} />
                      </span>

                      <div className="op-stat-val">
                        {stat.value}
                      </div>

                      <div className="op-stat-label">
                        {stat.label}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="op-buttons">
                <motion.button
                  className="op-btn op-btn-outline"
                  onClick={() => goTo("/login", "Opening login…")}
                  {...rise(2)}
                >
                  <Icon name="logIn" /> Login
                </motion.button>

                <motion.button
                  className="op-btn op-btn-primary"
                  onClick={() => goTo("/signup", "Opening sign up…")}
                  {...rise(3)}
                >
                  <Icon name="sparkles" /> Get Started
                </motion.button>

                <motion.button
                  className="op-btn op-btn-outline"
                  onClick={() => {
                    openPage("/become-rider");
                  }}
                  {...rise(4)}
                >
                  <Icon name="bike" /> Become a Rider
                </motion.button>

                <motion.button
                  className="op-btn op-btn-outline"
                  onClick={() => {
                    openPage("/promotion-request");
                  }}
                  {...rise(5)}
                >
                  <Icon name="megaphone" /> Promote Your Brand
                </motion.button>
              </div>

              {androidApp && (
                <motion.div className="op-apk" {...rise(6)}>
                  <span className="op-apk-badge">
                    <span className="op-eyebrow-dot" /> Android app available
                  </span>
                  <div className="op-apk-body">
                    <span className="op-apk-icon">
                      <Icon name="android" size={26} />
                    </span>
                    <div className="op-apk-text">
                      <b>Get DWJD on your Android phone</b>
                      <small>
                        Version {androidApp.version}
                        {androidApp.size ? ` · ${(androidApp.size / 1048576).toFixed(1)} MB` : ""}
                        {" · Free APK"}
                      </small>
                    </div>
                    <a
                      className="op-btn op-btn-primary op-apk-btn"
                      href={androidApp.download_url}
                      rel="noopener noreferrer"
                    >
                      <Icon name="download" /> Download APK
                    </a>
                  </div>
                  <p className="op-apk-note">
                    After downloading, open the file and allow "Install unknown apps" if your phone asks.
                    The app updates itself after that.
                  </p>
                </motion.div>
              )}
            </div>

            <div className="op-dots">
              {images.map((_, i) => (
                <div
                  key={i}
                  className={`op-dot${i === index ? " active" : ""}`}
                />
              ))}
            </div>

            <div className="op-scroll">
              <Icon name="mouse" size={22} />
              <div className="op-scroll-line" />
              <span className="op-scroll-text">Scroll</span>
            </div>
          </div>

          {/* FEATURED PROMOTIONS */}
          <section
            aria-label="Brand promotions"
            className="promo-section"
          >
            <div className="promo-shell">
              <motion.div
                className="promo-heading"
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.65 }}
              >
                <span className="promo-kicker">
                  <Icon name="sparkles" size={14} />
                  DWJD · Brand partners
                </span>

                <p className="promo-overline">
                  Good brands. Greater impact.
                </p>

                <h2>
                  Featured <span>promotions.</span>
                </h2>

                <p className="promo-intro">
                  Meet the partners helping turn everyday choices
                  into meaningful change.
                </p>
              </motion.div>

              {promotionsLoading ? (
                <div className="promo-state" role="status">
                  <span className="promo-loader" />
                  <p>Finding our brand partners…</p>
                </div>
              ) : promotionsError ? (
                <div
                  className="promo-state promo-state-error"
                  role="status"
                >
                  <span className="promo-state-icon">
                    <Icon name="alert" size={20} />
                  </span>
                  <p>{promotionsError}</p>
                </div>
              ) : promotions.length === 0 ? (
                <motion.div
                  className="promo-empty"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7 }}
                >
                  <div className="promo-empty-copy">
                    <span className="promo-empty-label">
                      <span className="promo-live-dot" />
                      A space for purposeful brands
                    </span>

                    <h3>
                      Good things happen when{" "}
                      <em>brands show up.</em>
                    </h3>

                    <p>
                      We’re preparing the next wave of DWJD partner
                      campaigns. Once a promotion is approved, paid,
                      and active, you’ll find its story right here.
                    </p>

                    <div className="promo-empty-bottom">
                      <span className="promo-empty-rule" />
                      <span>Partnerships with purpose</span>
                    </div>
                  </div>

                  <div
                    className="promo-empty-art"
                    aria-hidden="true"
                  >
                    <div className="promo-orbit promo-orbit-one" />
                    <div className="promo-orbit promo-orbit-two" />
                    <div className="promo-art-glow" />

                    <div className="promo-art-core">
                      <Icon name="leaf" size={38} />
                      <small>DWJD</small>
                    </div>

                    <div className="promo-float promo-float-top">
                      <span className="promo-float-icon">
                        <Icon name="arrowUpRight" size={18} />
                      </span>
                      <span>
                        <b>Shared impact</b>
                        <small>Better, together</small>
                      </span>
                    </div>

                    <div className="promo-float promo-float-bottom">
                      <span className="promo-float-icon">
                        <Icon name="heart" size={18} />
                      </span>
                      <span>
                        <b>Purpose first</b>
                        <small>Every partner matters</small>
                      </span>
                    </div>

                    <div className="promo-art-caption">
                      THE NEXT CHAPTER STARTS HERE
                    </div>
                  </div>
                </motion.div>
              ) : (
                <>
                  <div className="promo-grid">
                    {promotions.map((promotion, cardIndex) => {
                      const imageUrl = getPromotionImageUrl(
                        promotion.image_url || ""
                      );

                      const videoUrl = String(
                        promotion.video_url || ""
                      ).trim();

                      const driveVideoId =
                        getDriveFileId(videoUrl);

                      const videoEmbedUrl =
                        getPromotionVideoEmbedUrl(videoUrl);

                      return (
                        <motion.article
                          key={
                            promotion._id ||
                            `${promotion.brand_name}-${promotion.title}`
                          }
                          className="promo-card"
                          initial={{ opacity: 0, y: 24 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{
                            once: true,
                            amount: 0.12
                          }}
                          transition={{
                            duration: 0.5,
                            delay: Math.min(cardIndex * 0.08, 0.32)
                          }}
                          whileHover={{ y: -7 }}
                        >
                          <div className="promo-media">
                            {videoUrl ? (
                              driveVideoId ? (
                                <iframe
                                  title={`${
                                    promotion.title ||
                                    promotion.brand_name ||
                                    "Brand"
                                  } promotion video`}
                                  src={videoEmbedUrl}
                                  loading="lazy"
                                  allow="autoplay; encrypted-media; picture-in-picture"
                                  allowFullScreen
                                />
                              ) : (
                                <PromotionVideo
                                  videoUrl={videoUrl}
                                  imageUrl={imageUrl}
                                />
                              )
                            ) : imageUrl ? (
                              <img
                                src={imageUrl}
                                alt={
                                  promotion.title ||
                                  `${promotion.brand_name || "Brand"} promotion`
                                }
                                loading="lazy"
                                onError={(event) => {
                                  event.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="promo-media-placeholder">
                                <Icon name="leaf" size={44} />
                                <small>DWJD PARTNER</small>
                              </div>
                            )}

                            <span className="promo-media-tag">
                              <span />
                              Featured partner
                            </span>
                          </div>

                          <div className="promo-card-body">
                            <div className="promo-brand-row">
                              <span className="promo-brand-mark">
                                {String(
                                  promotion.brand_name || "D"
                                )
                                  .trim()
                                  .charAt(0)
                                  .toUpperCase()}
                              </span>

                              <span className="promo-brand-name">
                                {promotion.brand_name || "DWJD Partner"}
                              </span>
                            </div>

                            <h3>
                              {promotion.title || "A campaign with purpose"}
                            </h3>

                            {promotion.description && (
                              <p className="promo-description">
                                {promotion.description}
                              </p>
                            )}

                            <div className="promo-card-footer">
                              <span className="promo-type">
                                {promotion.collaboration_type
                                  ? String(
                                      promotion.collaboration_type
                                    ).replace(/_/g, " ")
                                  : "Community impact"}
                              </span>

                              <span
                                className="promo-arrow"
                                aria-hidden="true"
                              >
                                <Icon name="arrowUpRight" size={17} />
                              </span>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>

                  <div className="promo-footnote">
                    <span className="promo-footnote-line" />
                    <span>
                      Every partnership can make a difference.
                    </span>
                    <span className="promo-footnote-line" />
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="op-divider" />

          <section style={{ background: "transparent" }}>
            <Home />

            {/* DEVELOPER DETAILS */}
            <section className="developer-section">
              <motion.div
                className="developer-card"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7 }}
              >
                <img
                  className="developer-photo"
                  src={DEVELOPER.photo}
                  alt={DEVELOPER.name}
                  width="112"
                  height="112"
                  loading="lazy"
                />
                <p className="developer-name">{DEVELOPER.name}</p>
                <p className="developer-role">{DEVELOPER.role}</p>

                <span className="developer-label">
                  BUILT WITH PASSION
                </span>

                <h2>
                  Developer <span>Details</span>
                </h2>

                <p>
                  Interested in knowing more about the developer
                  behind this project? Explore my professional
                  profile and experience.
                </p>

                <div className="developer-buttons">
                  <a
                    href="/NAVEEN%20KOLA.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="developer-btn developer-view"
                  >
                    <Icon name="file" /> View Resume
                  </a>

                  <a
                    href="/NAVEEN%20KOLA.pdf"
                    download="NAVEEN_KOLA.pdf"
                    className="developer-btn developer-download"
                  >
                    <Icon name="download" /> Download Resume
                  </a>
                </div>

                <div className="developer-socials">
                  <a href={DEVELOPER.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile">
                    <Linkedin size={18} /> LinkedIn
                  </a>
                  <a href={DEVELOPER.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub profile">
                    <Github size={18} /> GitHub
                  </a>
                  <a href={`mailto:${CONTACT.email}`} aria-label="Email">
                    <Mail size={18} /> Email
                  </a>
                </div>

                <div className="developer-footer">
                  <span>
                    Designed & Developed with <Icon name="heart" size={14} />
                  </span>
                  <span>DWJD Project</span>
                </div>
              </motion.div>
            </section>

            {/* GET IN TOUCH */}
            <section className="op-contact" id="contact">
              <motion.div
                className="op-contact-inner"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.7 }}
              >
                <div className="op-contact-info">
                  <span className="developer-label">GET IN TOUCH</span>
                  <h2>
                    Let's talk about <span>ending food waste.</span>
                  </h2>
                  <p>
                    Want to donate, partner with us, or ride for DWJD? Reach us any way you like —
                    we usually reply within one working day.
                  </p>

                  <ul className="op-contact-list">
                    <li>
                      <span className="op-contact-icon"><Mail size={18} /></span>
                      <div>
                        <small>Email</small>
                        <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
                      </div>
                    </li>
                    <li>
                      <span className="op-contact-icon"><Phone size={18} /></span>
                      <div>
                        <small>Phone & WhatsApp</small>
                        <a href={CONTACT.phoneHref}>{CONTACT.phone}</a>
                      </div>
                    </li>
                    <li>
                      <span className="op-contact-icon"><MapPin size={18} /></span>
                      <div>
                        <small>Location</small>
                        <a href={CONTACT.mapsHref} target="_blank" rel="noopener noreferrer">
                          {CONTACT.city}, {CONTACT.country} <ArrowUpRight size={14} />
                        </a>
                      </div>
                    </li>
                    <li>
                      <span className="op-contact-icon"><Clock size={18} /></span>
                      <div>
                        <small>Working hours</small>
                        <span>{CONTACT.hours}</span>
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="op-contact-map">
                  <Suspense fallback={<div className="op-contact-map-fallback" />}>
                    <OfficeMap height={420} label="DWJD Headquarters" />
                  </Suspense>
                </div>
              </motion.div>

              <footer className="op-footer">
                <span>
                  © {new Date().getFullYear()} DWJD · Don't Waste, Just Donate ·{" "}
                  <a href="/privacy" className="op-footer-privacy">Privacy Policy</a>
                </span>
                <span className="op-footer-links">
                  <a href={DEVELOPER.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Linkedin size={17} /></a>
                  <a href={DEVELOPER.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Github size={17} /></a>
                  <a href={`mailto:${CONTACT.email}`} aria-label="Email"><Mail size={17} /></a>
                  <a href={CONTACT.phoneHref} aria-label="Phone"><Phone size={17} /></a>
                </span>
              </footer>
            </section>
          </section>
        </div>

        {/* AI BOT */}
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            left: "24px",
            zIndex: 50
          }}
        >
          <AI_Bot />
        </div>
      </div>
    </>
  );
}