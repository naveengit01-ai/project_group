import { BASE_URL, authHeaders } from "../api";
import { closeSocket } from "../lib/realtime";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";

import Home from "./Navbar/Home";
import AI_Bot from "./Ai_Bot";
import BottomTabs from "../components/BottomTabs";
import BrandMark from "../components/BrandMark";
import { IS_RIDER_APP } from "../lib/variant";
import { PageLoader } from "../NetworkStatus"; // same import Signup uses; adjust if your path differs

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const API_BASE_URL = BASE_URL;

// --------------------------------------------------
// CONTENT
// --------------------------------------------------

const quotes = [
  "Don't waste food. Someone is praying for it.",
  "Hunger exists not because of scarcity, but because of neglect.",
  "Food should fill stomachs, not landfills.",
  "What is extra for you can be everything for someone else.",
  "A shared meal is dignity restored.",
  "Care begins with sharing.",
];

const images = [
  "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=1920&q=85",
  "https://images.unsplash.com/photo-1593113598332-cd288d649433?w=1920&q=85",
  "https://images.unsplash.com/photo-1509099836639-18ba1795216d?w=1920&q=85",
  "https://images.unsplash.com/photo-1543352634-8730b0d7b5c5?w=1920&q=85",
  "https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=1920&q=85",
  "https://images.unsplash.com/photo-1606787366850-de6330128bfc?w=1920&q=85",
];

const navigation = [
  { label: "Home", path: "/afterlogin" },
  { label: "About", path: "/afterlogin/about" },
  { label: "Contact", path: "/afterlogin/contact" },
];

// "Ultimate features" in the donor menus. Money on DWJD is always given in
// someone's name, so Make a Wish and Donate Money open the same page.
const ultimateFeatures = [
  { icon: "✨", label: "Make a Wish", path: "/afterlogin/donate/money", loading: "Opening Make a Wish…" },
  { icon: "₹", label: "Donate Money", path: "/afterlogin/donate/money", loading: "Opening Donate Money…" },
  { icon: "📣", label: "Promote Your Brand", path: "/promotion-request", loading: "Opening Promote Your Brand…" },
];

const accountLinks = {
  user: [
    {
      icon: "▤",
      label: "My Requests",
      description: "Track your donations",
      path: "/afterlogin/donate/request",
    },
    {
      icon: "♧",
      label: "Donate Food",
      description: "Share a meal",
      path: "/afterlogin/donate",
    },
  ],

  rider: [
    {
      icon: "▣",
      label: "Available Pickups",
      description: "Find pickup requests",
      path: "/afterlogin/pickup/requests",
    },
    {
      icon: "◉",
      label: "Active Ride",
      description: "Navigate, verify and deliver",
      path: "/afterlogin/pickup/active",
    },
    {
      icon: "↗",
      label: "My Deliveries",
      description: "Manage deliveries",
      path: "/afterlogin/pickup/my-rides",
    },
  ],
};

const adminLinks = [
  {
    icon: "◫",
    label: "Overall Statistics",
    description: "Platform metrics and insights",
    path: "/afterlogin/overall",
    color: "#4ade80",
  },
  {
    icon: "✦",
    label: "Promotions",
    description: "Manage campaigns",
    path: "/afterlogin/promotions",
    color: "#38bdf8",
  },
  {
    icon: "▣",
    label: "Add Job",
    description: "Post opportunities",
    path: "/afterlogin/add-job",
    color: "#fbbf24",
  },
  {
    icon: "▶",
    label: "YouTube Content",
    description: "Manage video library",
    path: "/afterlogin/youtube-content",
    color: "#f87171",
  },
  {
    icon: "♧",
    label: "Notifications",
    description: "Send platform updates",
    path: "/afterlogin/notifications",
    color: "#f472b6",
  },
  {
    icon: "✓",
    label: "To-Do List",
    description: "Organize your tasks",
    path: "/afterlogin/todo",
    color: "#a5b4fc",
  },
];

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function Icon({ name, size = 18 }) {
  const paths = {
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
    close: (
      <>
        <path d="m18 6-12 12M6 6l12 12" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    chevron: <path d="m7 10 5 5 5-5" />,
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.user}
    </svg>
  );
}

// --------------------------------------------------
// PROFILE AVATAR
// --------------------------------------------------

function Avatar({ user, size = "normal" }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [user?.profile_image]);

  const image = user?.profile_image;

  const letter = (
    user?.first_name?.charAt(0) ||
    user?.email?.charAt(0) ||
    "U"
  ).toUpperCase();

  return (
    <span
      className={`al-avatar ${size} ${
        user?.user_type === "rider" ? "rider" : ""
      } ${image && !imageFailed ? "has" : ""}`}
    >
      {image && !imageFailed ? (
        <img
          src={image}
          alt={`${user?.first_name || "Member"} profile`}
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        letter
      )}

      <span className="al-avatar-status" />
    </span>
  );
}

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function Afterlogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  const menuRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);

  // On phones (and the Android app) the bottom tab bar already holds the
  // account links, so the profile photo is just a photo there. Same
  // breakpoint as .dw-tabs in index.css.
  const [hasTabBar, setHasTabBar] = useState(
    () => window.matchMedia("(max-width: 820px)").matches
  );
  useEffect(() => {
    const query = window.matchMedia("(max-width: 820px)");
    const update = () => {
      setHasTabBar(query.matches);
      if (query.matches) setMenuOpen(false);
    };
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [user, setUser] = useState(getSavedUser);

  const [profileLoading, setProfileLoading] = useState(false);

  // PAGE LOADER: short splash on first visit + loader while navigating
  const [booting, setBooting] = useState(true);
  const [leaving, setLeaving] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setBooting(false), 800);
    return () => clearTimeout(timer);
  }, []);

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
            ease: "easeInOut",
          },
        };

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.5,
      delay: 0.15 + i * 0.07,
      ease: [0.22, 1, 0.36, 1],
    },
  });

  // ------------------------------------------------
  // REFRESH PROFILE FROM EXISTING BACKEND API
  // ------------------------------------------------

  const refreshProfile = useCallback(async () => {
    const savedUser = getSavedUser();

    if (!savedUser) {
      setUser(null);
      return;
    }

    // Admin accounts use a different MongoDB collection.
    if (savedUser.user_type === "admin") {
      setUser(savedUser);
      return;
    }

    if (!savedUser.email) {
      setUser(savedUser);
      return;
    }

    setUser(savedUser);
    setProfileLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/get-user-by-email`,
        {
          method: "POST",
          headers: authHeaders({
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            email: savedUser.email,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Profile request failed: ${response.status}`
        );
      }

      const data = await response.json();

      if (data.status !== "success" || !data.user) {
        throw new Error(
          data.message || "Unable to retrieve profile."
        );
      }

      // Preserve any client-side properties not returned by API.
      const updatedUser = {
        ...savedUser,
        ...data.user,
      };

      setUser(updatedUser);

      localStorage.setItem(
        "user",
        JSON.stringify(updatedUser)
      );
    } catch (error) {
      console.error("Profile refresh failed:", error);

      // Keep the previously saved profile if API fails.
      setUser(savedUser);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  // Listen for profile updates from other components.
  useEffect(() => {
    const handleProfileUpdate = () => {
      refreshProfile();
    };

    window.addEventListener(
      "dwjd-profile-updated",
      handleProfileUpdate
    );

    window.addEventListener(
      "storage",
      handleProfileUpdate
    );

    return () => {
      window.removeEventListener(
        "dwjd-profile-updated",
        handleProfileUpdate
      );

      window.removeEventListener(
        "storage",
        handleProfileUpdate
      );
    };
  }, [refreshProfile]);

  // ------------------------------------------------
  // AUTHENTICATION
  // ------------------------------------------------

  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
    }
  }, [user, navigate]);

  const logout = () => {
    setMenuOpen(false);
    setMobileOpen(false);
    setSheetOpen(false);
    setLeaving("Signing you out…");

    setTimeout(() => {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      closeSocket();

      setUser(null);

      navigate("/", {
        replace: true,
      });
    }, 450);
  };

  // ------------------------------------------------
  // DROPDOWN HANDLING
  // ------------------------------------------------

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    document.addEventListener(
      "touchstart",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener(
        "touchstart",
        handleOutsideClick
      );
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
    setSheetOpen(false);
  }, [location.pathname]);

  // Navigate with the page loader shown briefly
  const goTo = (path, label = "Loading…") => {
    setMenuOpen(false);
    setMobileOpen(false);
    setSheetOpen(false);

    if (path === location.pathname) return;

    setLeaving(label);

    setTimeout(() => {
      navigate(path);
      setLeaving("");
    }, 450);
  };

  if (!user) return null;

  // The rider app's home is the pickup list (the donor home asks to donate).
  if (IS_RIDER_APP && location.pathname === "/afterlogin") {
    return <Navigate to="/afterlogin/pickup/requests" replace />;
  }

  // ------------------------------------------------
  // USER INFORMATION
  // ------------------------------------------------

  const role = user.user_type;

  const isAdmin = role === "admin";
  const isRider = role === "rider";

  const isHome =
    location.pathname === "/afterlogin";

  const email = user.email || "";

  const fullName =
    [user.first_name, user.last_name]
      .filter(Boolean)
      .join(" ") ||
    user.username ||
    email ||
    "DWJD Member";

  const firstName =
    user.first_name || "Welcome";

  const dropdownMotion = {
    initial: reduceMotion
      ? false
      : { opacity: 0, y: -9, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -6, scale: 0.98 },
    transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

        .al-root {
          --lime: #16a34a;
          --lime-soft: rgba(34,197,94,.16);
          --teal: #15803d;
          --ink: #ffffff;
          --glass: #141414;
          --line: #262626;
          --muted: #a3a3a3;
          --white: #f5f5f5;

          min-height: 100vh;
          position: relative;
          overflow-x: clip;
          background: var(--dw-bg);
          color: var(--white);
          font-family: 'DM Sans', system-ui, Arial, sans-serif;
          isolation: isolate;
        }

        .al-root *,
        .al-root *::before,
        .al-root *::after {
          box-sizing: border-box;
        }

        .al-root button {
          font-family: inherit;
        }

        .al-root button:focus-visible,
        .al-root [role="button"]:focus-visible {
          outline: none;
          box-shadow: 0 0 0 4px rgba(34,197,94,0.16);
        }

        /* Signup-style drifting lights + grain */
        .al-orb,
        .al-grid-bg {
          display: none !important;
        }

        .al-orb {
          position: fixed;
          z-index: -1;
          border-radius: 50%;
          filter: blur(80px);
          pointer-events: none;
        }

        .al-grid-bg {
          position: fixed;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          opacity: .5;
          background-image: none;
          background-size: 24px 24px;
          -webkit-mask-image: radial-gradient(ellipse at center,#000 25%,transparent 75%);
          mask-image: radial-gradient(ellipse at center,#000 25%,transparent 75%);
        }

        /* shared glass surface */
        .al-nav,
        .al-dropdown,
        .al-mobile-panel,
        .al-admin-tile,
        .al-admin-user {
          background: var(--glass);
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
          border: 1px solid var(--line);
          box-shadow: 0 30px 80px -20px rgba(0,0,0,0.40), inset 0 1px 0 rgba(255,255,255,0);
        }

        @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
          .al-nav,
          .al-dropdown,
          .al-mobile-panel,
          .al-admin-tile,
          .al-admin-user {
            background: #141414;
          }
        }

        /* NAVBAR */

        .al-nav {
          position: fixed;
          z-index: 1000;
          top: 14px;
          left: 50%;
          transform: translateX(-50%);
          width: min(1240px,calc(100% - 32px));
          min-height: 70px;
          padding: 10px 22px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          border-radius: 22px;
          animation: alNavEnter .65s cubic-bezier(.22,1,.36,1) both;
        }

        @keyframes alNavEnter {
          from {
            opacity: 0;
            transform: translate(-50%,-18px);
          }
          to {
            opacity: 1;
            transform: translate(-50%,0);
          }
        }

        .al-logo {
          display: inline-flex;
          align-items: center;
          gap: 1px;
          color: #f5f5f5;
          font-size: 25px;
          font-weight: 800;
          letter-spacing: -1.5px;
          cursor: pointer;
          user-select: none;
          transition: .25s;
        }

        .al-logo:hover {
          transform: translateY(-2px);
        }

        .al-logo span {
          color: var(--lime);
        }

        .al-logo-rider {
          margin-left: 8px;
          padding: 3px 8px;
          border-radius: 999px;
          font-size: 12px;
          font-style: normal;
          font-weight: 800;
          letter-spacing: .04em;
          color: #7dd3fc;
          background: rgba(14,165,233,.14);
          border: 1px solid rgba(14,165,233,.35);
        }

        .al-logo-mark {
          width: 8px;
          height: 8px;
          margin-left: 8px;
          border-radius: 50%;
          background: var(--lime);
          box-shadow: 0 0 16px rgba(34,197,94,0.24);
          animation: alPulse 2s infinite;
        }

        @keyframes alPulse {
          0%,100% { box-shadow: 0 0 5px rgba(34,197,94,0.22); }
          50% { box-shadow: 0 0 17px rgba(34,197,94,0.24); }
        }

        .al-nav-links {
          display: flex;
          align-items: center;
          gap: 5px;
          margin: 0 auto;
        }

        .al-nav-btn {
          position: relative;
          min-height: 43px;
          padding: 0 18px;
          border: 0;
          border-radius: 12px;
          background: transparent;
          color: #d4d4d4;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: .25s;
        }

        .al-nav-btn:hover,
        .al-nav-btn.active {
          background: rgba(34,197,94,.10);
          color: var(--lime);
        }

        .al-nav-btn.active::after {
          content: "";
          position: absolute;
          bottom: -10px;
          left: 50%;
          width: 18px;
          height: 3px;
          transform: translateX(-50%);
          border-radius: 10px;
          background: var(--lime);
          box-shadow: 0 0 10px rgba(34,197,94,0.24);
        }

        .al-nav-right {
          position: relative;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        /* PROFILE */

        .al-profile-trigger {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 5px 9px 5px 5px;
          border: 1px solid transparent;
          border-radius: 14px;
          background: transparent;
          color: #f5f5f5;
          cursor: pointer;
          transition: .25s;
        }

        .al-profile-trigger:hover,
        .al-profile-trigger.open {
          border-color: var(--line);
          background: #141414;
        }

        .al-avatar {
          position: relative;
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          overflow: visible;
          flex-shrink: 0;
          border: 1px solid #262626;
          border-radius: 50%;
          background: #141414;
          color: var(--lime);
          font-size: 15px;
          font-weight: 800;
          box-shadow: 0 0 18px rgba(34,197,94,0.05);
        }

        .al-avatar.has {
          border: 0;
          padding: 2px;
          background: conic-gradient(from 0deg,#16a34a,#16a34a,#0d9488,#16a34a);
        }

        .al-avatar img {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
        }

        .al-avatar.rider {
          border-color: rgba(14,165,233,.35);
          background: #0284c7;
          color: #38bdf8;
        }

        .al-avatar.small {
          width: 35px;
          height: 35px;
        }

        .al-avatar-status {
          position: absolute;
          right: 0;
          bottom: 1px;
          width: 10px;
          height: 10px;
          border: 2px solid #262626;
          border-radius: 50%;
          background: var(--lime);
        }

        .al-profile-text {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 4px;
          max-width: 150px;
        }

        .al-profile-name {
          max-width: 150px;
          overflow: hidden;
          color: #f5f5f5;
          font-size: 12px;
          font-weight: 800;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .al-profile-role {
          color: #a3a3a3;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: .8px;
          text-transform: uppercase;
        }

        .al-chevron {
          color: #a3a3a3;
          transition: transform .25s;
        }

        .al-profile-trigger.open .al-chevron {
          transform: rotate(180deg);
        }

        .al-profile-loading {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--lime);
          animation: alPulse 1s infinite;
        }

        .al-menu-btn {
          display: none;
          place-items: center;
          width: 41px;
          height: 41px;
          border: 1px solid var(--line);
          border-radius: 12px;
          background: #141414;
          color: #f5f5f5;
          cursor: pointer;
          transition: .2s;
        }

        .al-menu-btn:hover {
          color: var(--lime);
          border-color: rgba(34,197,94,.35);
        }

        /* ACCOUNT DROPDOWN */

        .al-dropdown {
          position: absolute;
          top: calc(100% + 14px);
          right: 0;
          width: 290px;
          padding: 11px;
          border-radius: 20px;
          background: rgba(0,0,0,.65);
        }

        .al-dropdown-user {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 13px;
          margin-bottom: 9px;
          border: 1px solid #222222;
          border-radius: 14px;
          background: #141414;
        }

        .al-dropdown-user-info {
          min-width: 0;
        }

        .al-dropdown-name {
          overflow: hidden;
          color: #f5f5f5;
          font-size: 12px;
          font-weight: 800;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .al-dropdown-email {
          overflow: hidden;
          margin-top: 5px;
          color: #a3a3a3;
          font-size: 10px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .al-menu-section {
          padding: 11px 10px 7px;
          color: #737373;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .al-menu-item {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          min-height: 44px;
          padding: 0 11px;
          border: 0;
          border-radius: 10px;
          background: transparent;
          color: #d4d4d4;
          font-size: 11px;
          font-weight: 700;
          text-align: left;
          cursor: pointer;
          transition: .2s;
        }

        .al-menu-item:hover {
          transform: translateX(3px);
          background: rgba(34,197,94,.10);
          color: var(--lime);
        }

        .al-menu-icon {
          display: grid;
          place-items: center;
          width: 28px;
          height: 28px;
          border-radius: 9px;
          background: #141414;
          font-size: 15px;
        }

        .al-menu-hr {
          height: 1px;
          margin: 9px 5px;
          background: #1a1a1a;
        }

        .al-menu-item.danger {
          color: #f87171;
        }

        .al-menu-item.danger:hover {
          background: rgba(239,68,68,.12);
          color: #f87171;
        }

        /* MOBILE NAVIGATION */

        .al-mobile-panel {
          display: none;
        }

        /* ADMIN DASHBOARD */

        .al-admin-root {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          padding: 115px 25px 60px;
        }

        .al-admin-wrap {
          width: 100%;
          max-width: 1120px;
        }

        .al-admin-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 30px;
        }

        .al-admin-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 15px;
          padding: 8px 14px;
          border: 1px solid rgba(34,197,94,.35);
          border-radius: 30px;
          background: rgba(34,197,94,.10);
          color: var(--lime);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .16em;
          text-transform: uppercase;
        }

        .al-admin-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--lime);
          box-shadow: 0 0 10px var(--lime);
          animation: alPulse 2s infinite;
        }

        .al-admin-title {
          margin: 0;
          font-size: clamp(36px,5vw,59px);
          font-weight: 800;
          letter-spacing: -.02em;
          line-height: 1.12;
        }

        .al-admin-title span {
          color: #4ade80;
        }

        .al-admin-sub {
          max-width: 560px;
          margin-top: 12px;
          color: #d4d4d4;
          font-size: 14px;
          line-height: 1.7;
        }

        .al-admin-user {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 15px;
          border-radius: 16px;
        }

        .al-admin-user-label {
          color: #a3a3a3;
          font-size: 9px;
          letter-spacing: .8px;
          text-transform: uppercase;
        }

        .al-admin-user-name {
          margin-top: 5px;
          color: #f5f5f5;
          font-size: 11px;
          font-weight: 800;
        }

        .al-admin-grid {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 16px;
        }

        .al-admin-tile {
          position: relative;
          display: flex;
          flex-direction: column;
          min-height: 190px;
          padding: 24px;
          overflow: hidden;
          border-radius: 24px;
          color: inherit;
          text-align: left;
          cursor: pointer;
          transition: border-color .3s, box-shadow .3s;
        }

        .al-admin-tile::after {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
          background: none;
        }

        .al-admin-tile::before {
          content: "";
          position: absolute;
          width: 160px;
          height: 160px;
          right: -65px;
          bottom: -85px;
          border-radius: 50%;
          background: var(--tile-color);
          opacity: .1;
          filter: blur(20px);
          transition: .3s;
        }

        .al-admin-tile:hover {
          border-color: var(--tile-color);
          box-shadow: 0 30px 80px -20px rgba(0,0,0,0.40), 0 0 40px -10px var(--tile-color), inset 0 1px 0 rgba(255,255,255,0);
        }

        .al-admin-tile:hover::before {
          opacity: .24;
          transform: scale(1.3);
        }

        .al-tile-icon {
          display: grid;
          place-items: center;
          width: 46px;
          height: 46px;
          margin-bottom: 25px;
          border: 1px solid var(--tile-border);
          border-radius: 14px;
          background: var(--tile-bg);
          color: var(--tile-color);
          font-size: 21px;
          transition: transform .3s;
        }

        .al-admin-tile:hover .al-tile-icon {
          transform: rotate(-7deg) scale(1.08);
        }

        .al-tile-label {
          color: #f5f5f5;
          font-size: 14px;
          font-weight: 800;
        }

        .al-tile-desc {
          margin-top: 8px;
          color: #a3a3a3;
          font-size: 10px;
        }

        .al-tile-arrow {
          position: absolute;
          top: 25px;
          right: 23px;
          color: #a3a3a3;
          transition: .25s;
        }

        .al-admin-tile:hover .al-tile-arrow {
          transform: translateX(5px);
          color: var(--tile-color);
        }

        .al-admin-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-top: 25px;
          padding-top: 22px;
          border-top: 1px solid #222222;
        }

        .al-admin-footnote {
          color: #a3a3a3;
          font-size: 11px;
        }

        .al-logout-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 15px;
          border: 1px solid rgba(239,68,68,.35);
          border-radius: 12px;
          background: rgba(239,68,68,.12);
          color: #f87171;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
          transition: .2s;
        }

        .al-logout-btn:hover {
          transform: translateY(-2px);
          background: rgba(239,68,68,.2);
        }

        /* HERO */

        .al-hero {
          position: relative;
          display: grid;
          place-items: center;
          width: 100%;
          min-height: 100svh;
          overflow: hidden;
          background: #141414;
        }

        .al-hero-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0;
          transform: scale(1.06);
          transition: opacity 1s ease,transform 7s ease;
        }

        .al-hero-img.active {
          opacity: 1;
          transform: scale(1);
        }

        .al-hero-overlay {
          position: absolute;
          inset: 0;
          background:
            linear-gradient(90deg,rgba(2,6,23,.78) 0%,rgba(2,6,23,.5) 55%,rgba(2,6,23,.25) 100%),
            linear-gradient(0deg,rgba(2,6,23,.55) 0%,transparent 40%);
        }

        .al-hero-content {
          position: relative;
          z-index: 2;
          width: min(1120px,100%);
          padding: 140px 35px 155px;
        }

        .al-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          padding: 9px 16px;
          border: 1px solid rgba(255,255,255,.28);
          border-radius: 50px;
          background: rgba(255,255,255,.12);
          color: #fff;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: .14em;
          text-transform: uppercase;
          -webkit-backdrop-filter: none;
          backdrop-filter: none;
        }

        .al-hero-badge-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #4ade80;
          animation: alPulse 2s infinite;
        }

        .al-hero-title {
          max-width: 900px;
          margin: 28px 0 0;
          color: #fff;
          font-size: clamp(49px,8vw,95px);
          font-weight: 800;
          letter-spacing: -.035em;
          line-height: 1.04;
        }

        .al-hero-title span {
          display: inline-block;
          color: #4ade80;
        }

        .al-hero-quote {
          max-width: 570px;
          min-height: 55px;
          margin: 25px 0 0;
          color: rgba(255,255,255,.85);
          font-size: clamp(13px,1.5vw,16px);
          font-style: italic;
          line-height: 1.9;
          transition: opacity .35s;
        }

        .al-hero-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 13px;
          margin-top: 32px;
        }

        .al-hero-cta,
        .al-hero-secondary {
          position: relative;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          min-height: 51px;
          padding: 0 24px;
          border-radius: 14px;
          font-size: 13px;
          font-weight: 800;
          cursor: pointer;
          transition: box-shadow .3s, background .3s, border-color .3s;
        }

        .al-hero-cta {
          border: 0;
          background: #16a34a;
          color: #fff;
        }

        .al-hero-cta:hover {
          background: #15803d;
        }

        .al-hero-cta svg {
          transition: transform .2s;
        }

        .al-hero-cta:hover svg {
          transform: translateX(4px);
        }

        .al-hero-secondary {
          border: 0;
          background: #141414;
          color: #f5f5f5;
        }

        .al-hero-secondary:hover {
          background: #222222;
        }

        .al-hero-bottom {
          position: absolute;
          right: max(35px,calc((100% - 1120px)/2));
          bottom: 42px;
          left: max(35px,calc((100% - 1120px)/2));
          z-index: 3;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }

        .al-hero-dots {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .al-hero-dot {
          width: 7px;
          height: 7px;
          padding: 0;
          border: 0;
          border-radius: 10px;
          background: rgba(255,255,255,.45);
          cursor: pointer;
          transition: .25s;
        }

        .al-hero-dot.active {
          width: 29px;
          background: #141414;
        }

        .al-hero-counter {
          color: rgba(255,255,255,.75);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .al-hero-scroll {
          display: flex;
          align-items: center;
          gap: 10px;
          color: rgba(255,255,255,.75);
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .al-hero-scroll-line {
          width: 40px;
          height: 1px;
          background: rgba(255,255,255,.6);
        }

        /* NESTED ROUTES */

        .al-outlet {
          position: relative;
          z-index: 1;
          min-height: 100vh;
          padding-top: 112px;
        }

        .al-user-home-content {
          position: relative;
          z-index: 1;
        }

        /* RESPONSIVE */

        @media (max-width: 760px) {
          .al-nav {
            top: 10px;
            width: calc(100% - 22px);
            min-height: 60px;
            padding: 8px 12px 8px 15px;
            border-radius: 18px;
          }

          .al-nav-links {
            display: none;
          }

          .al-menu-btn {
            display: grid;
          }

          .al-profile-text,
          .al-profile-trigger > .al-chevron {
            display: none;
          }

          .al-mobile-panel {
            position: absolute;
            display: block;
            top: calc(100% + 10px);
            left: auto;
            right: 0;
            width: min(290px,calc(100vw - 22px));
            padding: 10px;
            border-radius: 18px;
            background: rgba(0,0,0,.65);
          }

          .al-admin-root {
            padding: 105px 17px 45px;
          }

          .al-admin-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .al-admin-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .al-hero-content {
            padding: 125px 24px 150px;
          }

          .al-hero-title {
            letter-spacing: -2px;
          }

          .al-hero-bottom {
            right: 24px;
            left: 24px;
          }

          .al-outlet {
            padding-top: 90px;
          }
        }

        @media (max-width: 480px) {
          .al-logo {
            font-size: 22px;
          }

          .al-avatar {
            width: 37px;
            height: 37px;
          }

          .al-menu-btn {
            width: 37px;
            height: 37px;
          }

          .al-dropdown {
            position: fixed;
            top: 73px;
            right: 11px;
            width: min(290px,calc(100vw - 22px));
          }

          .al-admin-title {
            font-size: 39px;
          }

          .al-admin-grid {
            gap: 10px;
          }

          .al-admin-tile {
            min-height: 160px;
            padding: 17px;
          }

          .al-tile-icon {
            margin-bottom: 18px;
          }

          .al-tile-label {
            font-size: 12px;
          }

          .al-tile-desc {
            font-size: 9px;
          }

          .al-admin-bottom {
            align-items: flex-start;
            flex-direction: column;
          }

          .al-hero-content {
            padding: 115px 20px 140px;
          }

          .al-hero-title {
            font-size: clamp(43px,12vw,59px);
          }

          .al-hero-quote {
            font-size: 13px;
          }

          .al-hero-actions {
            flex-direction: column;
            align-items: flex-start;
          }

          .al-hero-cta,
          .al-hero-secondary {
            width: 100%;
            max-width: 270px;
          }

          .al-hero-bottom {
            right: 20px;
            left: 20px;
          }

          .al-hero-scroll {
            display: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .al-root *,
          .al-root *::before,
          .al-root *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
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
            style={{ position: "relative", zIndex: 2000 }}
          >
            <PageLoader full label={leaving || "Loading your workspace…"} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="al-root">
        {/* SIGNUP-STYLE BACKGROUND */}
        <motion.div
          className="al-orb"
          style={{ width: 480, height: 480, top: "-10%", left: "-10%", background: "rgba(34,197,94,.16)" }}
          {...orb({ x: [0, 90], y: [0, 60] })}
        />
        <motion.div
          className="al-orb"
          style={{ width: 540, height: 540, bottom: "-18%", right: "-12%", background: "rgba(34,197,94,.16)" }}
          {...orb({ x: [0, -80], y: [0, -70] })}
        />
        <motion.div
          className="al-orb"
          style={{ width: 300, height: 300, top: "45%", right: "18%", background: "rgba(20,184,166,.12)" }}
          {...orb({ x: [0, -60], y: [0, 80] })}
        />
        <div className="al-grid-bg" />

        {/* ----------------------------------------
            ADMIN DASHBOARD
        ---------------------------------------- */}

        {isAdmin && isHome && (
          <main className="al-admin-root">
            <div className="al-admin-wrap">

              <div className="al-admin-header">
                <motion.div {...rise(0)}>
                  <div className="al-admin-badge">
                    <span className="al-admin-dot" />
                    Administration workspace
                  </div>

                  <h1 className="al-admin-title">
                    Control <span>Center.</span>
                  </h1>

                  <p className="al-admin-sub">
                    Welcome back, {firstName}. Manage your
                    DWJD platform from one central workspace.
                  </p>
                </motion.div>

                <motion.div className="al-admin-user" {...rise(1)}>
                  <Avatar user={user} />

                  <div>
                    <div className="al-admin-user-label">
                      Signed in as
                    </div>

                    <div className="al-admin-user-name">
                      {fullName}
                    </div>
                  </div>
                </motion.div>
              </div>

              <div className="al-admin-grid">
                {adminLinks.map((tile, index) => (
                  <motion.button
                    type="button"
                    key={tile.path}
                    className="al-admin-tile"
                    style={{
                      "--tile-color": tile.color,
                      "--tile-bg": `${tile.color}1f`,
                      "--tile-border": `${tile.color}55`,
                    }}
                    onClick={() => goTo(tile.path, `Opening ${tile.label}…`)}
                    whileHover={reduceMotion ? undefined : { y: -7 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                    {...rise(index + 2)}
                  >
                    <span className="al-tile-icon">
                      {tile.icon}
                    </span>

                    <span className="al-tile-label">
                      {tile.label}
                    </span>

                    <span className="al-tile-desc">
                      {tile.description}
                    </span>

                    <span className="al-tile-arrow">
                      <Icon name="arrow" size={17} />
                    </span>
                  </motion.button>
                ))}
              </div>

              <motion.div className="al-admin-bottom" {...rise(9)}>
                <span className="al-admin-footnote">
                  DWJD · Administration workspace
                </span>

                <button
                  type="button"
                  className="al-logout-btn"
                  onClick={logout}
                >
                  <Icon name="logout" size={14} />
                  Sign out
                </button>
              </motion.div>

            </div>
          </main>
        )}

        {/* ----------------------------------------
            USER / RIDER NAVBAR
        ---------------------------------------- */}

        {!isAdmin && (
          <nav
            className="al-nav"
            aria-label="Main navigation"
          >
            <div
              className="al-logo"
              onClick={() => goTo("/afterlogin", "Going home…")}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  goTo("/afterlogin", "Going home…");
                }
              }}
            >
              <BrandMark size={30} radius={9} style={{ marginRight: 9 }} />
              DW<span>JD</span>
              {IS_RIDER_APP && <em className="al-logo-rider">Rider</em>}
              <span className="al-logo-mark" />
            </div>

            <div className="al-nav-links">
              {navigation.map((item) => {
                const active =
                  item.path === "/afterlogin"
                    ? isHome
                    : location.pathname === item.path;

                return (
                  <button
                    type="button"
                    key={item.path}
                    className={`al-nav-btn ${
                      active ? "active" : ""
                    }`}
                    onClick={() => goTo(item.path, `Opening ${item.label}…`)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div
              className="al-nav-right"
              ref={menuRef}
            >
              {/* PROFILE */}

              {hasTabBar ? (
                <span className="al-profile-trigger" style={{ cursor: "default" }}>
                  <Avatar user={user} />
                </span>
              ) : (
              <button
                type="button"
                className={`al-profile-trigger ${
                  menuOpen ? "open" : ""
                }`}
                onClick={() => {
                  setMenuOpen((previous) => !previous);
                  setMobileOpen(false);
                }}
                aria-expanded={menuOpen}
                aria-label="Open account menu"
              >
                <Avatar user={user} />

                <span className="al-profile-text">
                  <span className="al-profile-name">
                    {fullName}
                  </span>

                  <span className="al-profile-role">
                    {isRider
                      ? "Rider account"
                      : "Member account"}
                  </span>
                </span>

                {profileLoading ? (
                  <span className="al-profile-loading" />
                ) : (
                  <span className="al-chevron">
                    <Icon name="chevron" size={15} />
                  </span>
                )}
              </button>
              )}

              {/* MOBILE MENU BUTTON */}

              <button
                type="button"
                className="al-menu-btn"
                aria-label={
                  mobileOpen ? "Close menu" : "Open menu"
                }
                aria-expanded={mobileOpen}
                onClick={() => {
                  setMobileOpen((previous) => !previous);
                  setMenuOpen(false);
                }}
              >
                <Icon
                  name={mobileOpen ? "close" : "menu"}
                  size={19}
                />
              </button>

              {/* MOBILE NAVIGATION */}

              <AnimatePresence>
                {mobileOpen && (
                  <motion.div className="al-mobile-panel" {...dropdownMotion}>
                    <div className="al-menu-section">
                      Main navigation
                    </div>

                    {navigation.map((item) => (
                      <button
                        type="button"
                        key={item.path}
                        className="al-menu-item"
                        onClick={() => goTo(item.path, `Opening ${item.label}…`)}
                      >
                        <span className="al-menu-icon">
                          {item.label === "Home"
                            ? "⌂"
                            : item.label === "About"
                              ? "◎"
                              : "✉"}
                        </span>

                        {item.label}
                      </button>
                    ))}

                    {!isRider && <div className="al-menu-hr" />}
                    {!isRider && (
                      <>
                        <div className="al-menu-section">Ultimate features</div>
                        {ultimateFeatures.map((item) => (
                          <button
                            type="button"
                            key={item.label}
                            className="al-menu-item"
                            onClick={() => goTo(item.path, item.loading)}
                          >
                            <span className="al-menu-icon">{item.icon}</span>
                            {item.label}
                          </button>
                        ))}
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ACCOUNT DROPDOWN */}

              <AnimatePresence>
                {menuOpen && (
                  <motion.div className="al-dropdown" {...dropdownMotion}>

                    <div className="al-dropdown-user">
                      <Avatar user={user} />

                      <div className="al-dropdown-user-info">
                        <div className="al-dropdown-name">
                          {fullName}
                        </div>

                        <div className="al-dropdown-email">
                          {email}
                        </div>
                      </div>
                    </div>

                    <div className="al-menu-section">
                      Main navigation
                    </div>

                    {navigation.map((item) => (
                      <button
                        type="button"
                        key={item.path}
                        className="al-menu-item"
                        onClick={() => goTo(item.path, `Opening ${item.label}…`)}
                      >
                        <span className="al-menu-icon">
                          {item.label === "Home"
                            ? "⌂"
                            : item.label === "About"
                              ? "◎"
                              : "✉"}
                        </span>

                        {item.label}
                      </button>
                    ))}

                    <div className="al-menu-hr" />

                    {!isRider && (
                      <>
                        <div className="al-menu-section">Ultimate features</div>
                        {ultimateFeatures.map((item) => (
                          <button
                            type="button"
                            key={item.label}
                            className="al-menu-item"
                            onClick={() => goTo(item.path, item.loading)}
                          >
                            <span className="al-menu-icon">{item.icon}</span>
                            {item.label}
                          </button>
                        ))}
                        <div className="al-menu-hr" />
                      </>
                    )}

                    <div className="al-menu-section">
                      {isRider
                        ? "Rider workspace"
                        : "My account"}
                    </div>

                    {(accountLinks[
                      isRider ? "rider" : "user"
                    ] || []).map((item) => (
                      <button
                        type="button"
                        key={item.path}
                        className="al-menu-item"
                        onClick={() => goTo(item.path, `Opening ${item.label}…`)}
                      >
                        <span className="al-menu-icon">
                          {item.icon}
                        </span>

                        {item.label}
                      </button>
                    ))}

                    <button
                      type="button"
                      className="al-menu-item"
                      onClick={() =>
                        goTo("/afterlogin/profile", "Opening your profile…")
                      }
                    >
                      <span className="al-menu-icon">
                        <Icon name="user" size={15} />
                      </span>

                      My Profile
                    </button>

                    <div className="al-menu-hr" />

                    <button
                      type="button"
                      className="al-menu-item danger"
                      onClick={logout}
                    >
                      <span className="al-menu-icon">
                        <Icon name="logout" size={15} />
                      </span>

                      Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>
        )}

        {/* ----------------------------------------
            USER / RIDER HOME
        ---------------------------------------- */}

        {!isAdmin && isHome && (
          <>
            <HomeHero
              onDonate={() =>
                goTo("/afterlogin/donate", "Opening donations…")
              }
              onAbout={() =>
                goTo("/afterlogin/about", "Opening About…")
              }
            />

            <div className="al-user-home-content">
              <Home />
            </div>
          </>
        )}

        {/* ----------------------------------------
            NESTED ROUTES
        ---------------------------------------- */}

        {!isHome && (
          <motion.div
            key={location.pathname}
            className="al-outlet"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <Suspense fallback={<PageLoader label="Loading…" />}>
              <Outlet />
            </Suspense>
          </motion.div>
        )}

        {/* ----------------------------------------
            AI CHATBOT
        ---------------------------------------- */}

        {!isAdmin && <AI_Bot />}

        {!isAdmin && (
          <BottomTabs
            role={role}
            menuOpen={sheetOpen}
            onMenuToggle={() => setSheetOpen((open) => !open)}
            onMenuClose={() => setSheetOpen(false)}
          >
            {/* Top-menu items minus the account links, in reverse order: the
                sheet grows up from the bar, so Home and the user card
                sit nearest the thumb. */}
            <button
              type="button"
              className="al-menu-item danger"
              onClick={logout}
            >
              <span className="al-menu-icon">
                <Icon name="logout" size={15} />
              </span>
              Sign out
            </button>

            {/* Account links (profile, donations, rides) are already
                tabs in the bar, so the sheet doesn't repeat them. */}
            <div className="al-menu-hr" />

            {!isRider && (
              <>
                <div className="al-menu-section">Ultimate features</div>
                {[...ultimateFeatures].reverse().map((item) => (
                  <button
                    type="button"
                    key={item.label}
                    className="al-menu-item"
                    onClick={() => goTo(item.path, item.loading)}
                  >
                    <span className="al-menu-icon">{item.icon}</span>
                    {item.label}
                  </button>
                ))}
                <div className="al-menu-hr" />
              </>
            )}

            <div className="al-menu-section">Main navigation</div>

            {[...navigation].reverse().map((item) => (
              <button
                type="button"
                key={item.path}
                className="al-menu-item"
                onClick={() => goTo(item.path, `Opening ${item.label}…`)}
              >
                <span className="al-menu-icon">
                  {item.label === "Home" ? "⌂" : item.label === "About" ? "◎" : "✉"}
                </span>
                {item.label}
              </button>
            ))}

            <div className="al-dropdown-user dw-sheet-user">
              <Avatar user={user} />
              <div className="al-dropdown-user-info">
                <div className="al-dropdown-name">{fullName}</div>
                <div className="al-dropdown-email">{email}</div>
              </div>
            </div>
          </BottomTabs>
        )}
      </div>
    </>
  );
}

// --------------------------------------------------
// HOME HERO CAROUSEL
// --------------------------------------------------

function HomeHero({ onDonate, onAbout }) {
  const reduceMotion = useReducedMotion();

  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  const timeoutRef = useRef(null);

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.5,
      delay: 0.15 + i * 0.07,
      ease: [0.22, 1, 0.36, 1],
    },
  });

  const selectImage = useCallback((nextIndex) => {
    setVisible(false);

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      setIndex(nextIndex);
      setVisible(true);
    }, 350);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false);

      timeoutRef.current = setTimeout(() => {
        setIndex((current) =>
          (current + 1) % images.length
        );

        setVisible(true);
      }, 450);
    }, 5500);

    return () => {
      clearInterval(interval);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return (
    <section className="al-hero">

      {images.map((src, imageIndex) => (
        <img
          key={src}
          src={src}
          alt=""
          loading={imageIndex === 0 ? "eager" : "lazy"}
          className={`al-hero-img ${
            imageIndex === index && visible
              ? "active"
              : ""
          }`}
        />
      ))}

      <div className="al-hero-overlay" />

      <div className="al-hero-content">

        <motion.div className="al-hero-badge" {...rise(0)}>
          <span className="al-hero-badge-dot" />
          Community food platform
        </motion.div>

        <motion.h1 className="al-hero-title" {...rise(1)}>
          Don't Waste.
          <br />
          <span>Just Donate.</span>
        </motion.h1>

        <motion.p
          className="al-hero-quote"
          style={{
            opacity: visible ? 1 : 0,
          }}
          {...rise(2)}
        >
          "{quotes[index]}"
        </motion.p>

        <div className="al-hero-actions">
          <motion.button
            type="button"
            className="al-hero-cta"
            onClick={onDonate}
            whileHover={reduceMotion ? undefined : { y: -3 }}
            whileTap={reduceMotion ? undefined : { scale: 0.97 }}
            {...rise(3)}
          >
            Make a donation
            <Icon name="arrow" size={16} />
          </motion.button>

          <motion.button
            type="button"
            className="al-hero-secondary"
            onClick={onAbout}
            whileHover={reduceMotion ? undefined : { y: -3 }}
            whileTap={reduceMotion ? undefined : { scale: 0.97 }}
            {...rise(4)}
          >
            Discover DWJD
          </motion.button>
        </div>
      </div>

      <div className="al-hero-bottom">

        <div className="al-hero-dots">
          {images.map((_, dotIndex) => (
            <button
              type="button"
              key={dotIndex}
              aria-label={`Show slide ${dotIndex + 1}`}
              aria-pressed={dotIndex === index}
              className={`al-hero-dot ${
                dotIndex === index ? "active" : ""
              }`}
              onClick={() => selectImage(dotIndex)}
            />
          ))}
        </div>

        <span className="al-hero-counter">
          {String(index + 1).padStart(2, "0")}
          {" / "}
          {String(images.length).padStart(2, "0")}
        </span>

        <div className="al-hero-scroll">
          <span className="al-hero-scroll-line" />
          SCROLL TO EXPLORE
        </div>

      </div>
    </section>
  );
}
