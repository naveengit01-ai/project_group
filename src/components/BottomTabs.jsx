import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bike, ClipboardList, HandHeart, History, Home, MapPinned, Menu, UserRound, X } from "lucide-react";

/** Phone-only bottom navigation (hidden above 820px by CSS). */
const TABS = {
  user: [
    { to: "/afterlogin", label: "Home", Icon: Home, exact: true },
    { to: "/afterlogin/donate", label: "Donate", Icon: HandHeart, match: ["/afterlogin/donate"], not: ["/afterlogin/donate/request", "/afterlogin/donate/track"] },
    { to: "/afterlogin/donate/request", label: "My Donations ❤️", Icon: ClipboardList, match: ["/afterlogin/donate/request", "/afterlogin/donate/track"] },
    { to: "/afterlogin/profile", label: "Profile", Icon: UserRound, match: ["/afterlogin/profile"] },
  ],
  rider: [
    { to: "/afterlogin/pickup/requests", label: "Pickups", Icon: MapPinned, match: ["/afterlogin/pickup/requests"] },
    { to: "/afterlogin/pickup/active", label: "Active", Icon: Bike, match: ["/afterlogin/pickup/active"] },
    { to: "/afterlogin/pickup/my-rides", label: "My rides", Icon: History, match: ["/afterlogin/pickup/my-rides"] },
    { to: "/afterlogin/profile", label: "Profile", Icon: UserRound, match: ["/afterlogin/profile"] },
  ],
};

function isActive(tab, path) {
  if (tab.exact) return path === tab.to;
  if (tab.not?.some((p) => path.startsWith(p))) return false;
  return tab.match.some((p) => path.startsWith(p));
}

/**
 * The fifth "Menu" tab opens a sheet above the bar. Its contents
 * (children) come from the shell so they match the desktop menu.
 */
export default function BottomTabs({ role, menuOpen = false, onMenuToggle, onMenuClose, children }) {
  const { pathname } = useLocation();
  const tabs = TABS[role === "rider" ? "rider" : "user"];

  useEffect(() => {
    if (!menuOpen) return undefined;
    document.body.classList.add("dw-sheet-open");
    const onKey = (e) => { if (e.key === "Escape") onMenuClose?.(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("dw-sheet-open");
    };
  }, [menuOpen, onMenuClose]);

  return (
    <>
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              className="dw-sheet-backdrop"
              onClick={onMenuClose}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />
            <motion.div
              id="dw-menu-sheet"
              className="dw-sheet"
              role="dialog"
              aria-label="Menu"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              {children}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <nav className="dw-tabs" aria-label="Main">
        {tabs.map((tab) => {
          const active = isActive(tab, pathname) && !menuOpen;
          const Icon = tab.Icon;
          return (
            <Link key={tab.to} to={tab.to} className={`dw-tab${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
              <Icon size={22} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={`dw-tab dw-tab-menu${menuOpen ? " active" : ""}`}
          aria-expanded={menuOpen}
          aria-controls="dw-menu-sheet"
          onClick={onMenuToggle}
        >
          {menuOpen
            ? <X size={22} strokeWidth={2.4} aria-hidden="true" />
            : <Menu size={22} strokeWidth={1.9} aria-hidden="true" />}
          <span>{menuOpen ? "Close" : "Menu"}</span>
        </button>
      </nav>
    </>
  );
}
