import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { BASE_URL } from "../api";
import { isNativeApp, UPDATE_REQUIRED_EVENT } from "../lib/native";
import { APP_NAME, APP_VARIANT } from "../lib/variant";

// Android apps only. When a newer version of this app (DWJD or DWJD Rider) is
// published, people are asked to update, and the update downloads and opens
// Android's installer inside the app (android/.../AppUpdaterPlugin.java): no
// browser, no Drive page. They stay signed in.
//
// Each release has a grace period (the server's UPDATE_GRACE_DAYS, 7 days by
// default). Until it ends, "Later" is allowed and the card says how many days
// are left. After it, this version is blocked by "Update required" until it's
// updated, and the server refuses its requests too (HTTP 426).

const AppUpdater = registerPlugin("AppUpdater");
const canUpdateInApp = () => Capacitor.isPluginAvailable("AppUpdater");

const SAVED_KEY = "dwjd_update_release"; // last answer from the server
const LATER_KEY = "dwjd_update_later"; // version put off, this session
const CHECK_EVERY_MS = 30 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const parse = (v) => /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? ""))?.slice(1).map(Number) ?? null;
function isNewer(candidate, current) {
  const a = parse(candidate);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

const readSaved = () => {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || "null");
  } catch {
    return null;
  }
};

async function latestRelease() {
  const saved = readSaved();
  if (saved && Date.now() - saved.at < CHECK_EVERY_MS) return saved.release;

  // Generous timeout: the server can take ~30 s to wake up.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${BASE_URL}/releases/android/latest?app=${APP_VARIANT}`, { signal: controller.signal });
    const data = res.ok ? await res.json() : null;
    const release =
      data?.version && data?.download_url
        ? {
            version: data.version,
            download_url: data.download_url,
            required_version: data.required_version || null,
            required_after: data.required_after || null,
          }
        : null;
    localStorage.setItem(SAVED_KEY, JSON.stringify({ at: Date.now(), release }));
    return release;
  } catch {
    // Offline or the server is asleep: the last answer still counts, so a
    // required update can't be skipped by going offline.
    return saved?.release ?? null;
  } finally {
    clearTimeout(timer);
  }
}

const CSS = `
.up-card{position:fixed;left:50%;bottom:16px;z-index:9998;width:calc(100% - 24px);max-width:440px;padding:18px;border-radius:22px;
  color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414;border:1px solid rgba(34,197,94,.35);
  box-shadow:0 24px 60px -16px rgba(0,0,0,.6)}
.up-block{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:rgba(10,10,10,.97);
  font-family:'DM Sans',system-ui,Arial,sans-serif;color:#f5f5f5}
.up-block .up-card{position:static;transform:none!important;width:100%}
.up-head{display:flex;align-items:center;gap:12px}
.up-icon{display:grid;place-items:center;flex-shrink:0;width:40px;height:40px;border-radius:12px;color:#4ade80;
  background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.up-title{margin:0;font-size:16px;font-weight:800;letter-spacing:-.01em}
.up-version{margin:2px 0 0;font-size:12px;color:#a3a3a3}
.up-text{margin:12px 0 0;font-size:13px;line-height:1.6;color:#d4d4d4}
.up-deadline{margin:10px 0 0;font-size:12px;font-weight:700;color:#fbbf24}
.up-error{margin:10px 0 0;font-size:12px;line-height:1.5;color:#f87171}
.up-bar{margin-top:14px;height:8px;border-radius:99px;background:#262626;overflow:hidden}
.up-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#16a34a,#4ade80);transition:width .2s}
.up-actions{display:flex;gap:10px;margin-top:14px}
.up-btn{flex:1;border:0;border-radius:13px;padding:13px 14px;font:800 14px 'DM Sans',system-ui,sans-serif;cursor:pointer;
  transition:transform .15s,background .2s}
.up-btn:active{transform:scale(.98)}
.up-btn:disabled{opacity:.6;cursor:default}
.up-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,.2)}
.up-primary{color:#fff;background:#16a34a}
.up-ghost{flex:0 0 auto;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626}
`;

function daysLeft(requiredAfter) {
  const at = Date.parse(requiredAfter || "");
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.ceil((at - Date.now()) / DAY_MS));
}

export default function UpdatePrompt() {
  const reduceMotion = useReducedMotion();
  const [release, setRelease] = useState(null);
  const [current, setCurrent] = useState("");
  const [required, setRequired] = useState(false);
  const [hidden, setHidden] = useState(false);
  // idle | permission | downloading | installing | error
  const [phase, setPhase] = useState("idle");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState("");
  const waitingForPermission = useRef(false);

  useEffect(() => {
    if (!isNativeApp) return undefined;
    let cancelled = false;
    let checking = false;

    const check = async () => {
      if (checking) return;
      checking = true;
      try {
        const [{ version }, latest] = await Promise.all([App.getInfo(), latestRelease()]);
        if (cancelled) return;
        setCurrent(version);
        if (!latest || !isNewer(latest.version, version)) {
          setRelease(null);
          setRequired(false);
          return;
        }
        const mustUpdate = Boolean(latest.required_version && isNewer(latest.required_version, version));
        setRelease(latest);
        setRequired(mustUpdate);
        setHidden(!mustUpdate && sessionStorage.getItem(LATER_KEY) === latest.version);
      } catch {
        // No update check this time; the next one tries again.
      } finally {
        checking = false;
      }
    };

    // The server refused a request: this version is too old.
    const onRequired = (event) => {
      const data = event.detail || {};
      localStorage.removeItem(SAVED_KEY);
      if (data.version && data.download_url) {
        setRelease({ version: data.version, download_url: data.download_url, required_version: data.required_version });
      }
      setRequired(true);
      setHidden(false);
      check();
    };
    window.addEventListener(UPDATE_REQUIRED_EVENT, onRequired);

    // Wait a moment so the check never competes with the first screen.
    const timer = setTimeout(check, 2500);
    // Phones keep apps open in the background for days, so check again each
    // time the person comes back to the app (the saved answer keeps it cheap).
    const resume = App.addListener("resume", () => {
      check();
      // Back from the "Install unknown apps" setting: carry on with the update.
      if (waitingForPermission.current) {
        waitingForPermission.current = false;
        window.dispatchEvent(new Event("dwjd:update-permission-back"));
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener(UPDATE_REQUIRED_EVENT, onRequired);
      resume.then((handle) => handle.remove()).catch(() => {});
    };
  }, []);

  const openInBrowser = useCallback(async () => {
    if (!release) return;
    try {
      await Browser.open({ url: release.download_url });
    } catch {
      window.location.href = release.download_url;
    }
  }, [release]);

  const update = useCallback(async () => {
    if (!release) return;
    setError("");

    // Builds from before in-app updates: fall back to the browser.
    if (!canUpdateInApp()) {
      openInBrowser();
      return;
    }

    try {
      const { allowed } = await AppUpdater.canInstall();
      if (!allowed) {
        setPhase("permission");
        return;
      }

      setPhase("downloading");
      setPercent(0);
      const progress = await AppUpdater.addListener("progress", ({ percent: p }) => setPercent(p));
      try {
        await AppUpdater.downloadAndInstall({ url: release.download_url });
      } finally {
        progress.remove();
      }
      // Android's installer is open now; after "Update" the app restarts.
      setPhase("installing");
    } catch (e) {
      setPhase("error");
      setError(e?.message || "The update could not be downloaded. Check your internet and try again.");
    }
  }, [release, openInBrowser]);

  // After the person allows installs in Settings and comes back, continue.
  useEffect(() => {
    const onBack = () => update();
    window.addEventListener("dwjd:update-permission-back", onBack);
    return () => window.removeEventListener("dwjd:update-permission-back", onBack);
  }, [update]);

  const allowInstalls = async () => {
    waitingForPermission.current = true;
    try {
      await AppUpdater.openInstallSettings();
    } catch {
      waitingForPermission.current = false;
    }
  };

  const later = () => {
    sessionStorage.setItem(LATER_KEY, release.version);
    setHidden(true);
  };

  const left = release && !required ? daysLeft(release.required_after) : null;
  const busy = phase === "downloading";

  const card = release && (
    <motion.section
      className="up-card"
      role={required ? "alertdialog" : "dialog"}
      aria-modal={required ? "true" : undefined}
      aria-labelledby="up-title"
      initial={reduceMotion ? { opacity: 0, x: required ? 0 : "-50%" } : { opacity: 0, x: required ? 0 : "-50%", y: 40 }}
      animate={{ opacity: 1, x: required ? 0 : "-50%", y: 0 }}
      exit={{ opacity: 0, x: required ? 0 : "-50%", y: reduceMotion ? 0 : 40 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="up-head">
        <span className="up-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          </svg>
        </span>
        <div>
          <h2 id="up-title" className="up-title">{required ? "Update required" : "Update available"}</h2>
          <p className="up-version">
            {APP_NAME} {release.version}
            {current ? ` · you have ${current}` : ""}
          </p>
        </div>
      </div>

      <p className="up-text">
        {phase === "permission"
          ? `Android needs your OK once: tap "Allow", switch on "Allow from this source" for ${APP_NAME}, then come back. The update continues by itself.`
          : phase === "downloading"
            ? `Downloading the update… ${percent}%`
            : phase === "installing"
              ? 'Tap "Update" in the window Android opened. The app restarts on the new version and you stay signed in.'
              : required
                ? `This version of ${APP_NAME} is no longer supported. Update to keep using the app. It takes a minute and you stay signed in.`
                : "A new version with new features is ready. It installs over this one and you stay signed in."}
      </p>

      {!required && left !== null && phase === "idle" && (
        <p className="up-deadline">
          {left === 0 ? "Update today: this version stops working soon." : `Update within ${left} day${left === 1 ? "" : "s"}. After that this version stops working.`}
        </p>
      )}

      {busy && (
        <div className="up-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <i style={{ width: `${percent}%` }} />
        </div>
      )}

      {error && <p className="up-error">{error}</p>}

      <div className="up-actions">
        {phase === "permission" ? (
          <button type="button" className="up-btn up-primary" onClick={allowInstalls}>
            Allow
          </button>
        ) : (
          <button type="button" className="up-btn up-primary" onClick={update} disabled={busy}>
            {busy ? "Downloading…" : phase === "installing" ? "Open installer again" : phase === "error" ? "Try again" : "Update now"}
          </button>
        )}
        {phase === "error" ? (
          <button type="button" className="up-btn up-ghost" onClick={openInBrowser}>
            Use browser
          </button>
        ) : (
          !required &&
          !busy && (
            <button type="button" className="up-btn up-ghost" onClick={later}>
              Later
            </button>
          )
        )}
      </div>
    </motion.section>
  );

  if (!release || (hidden && !required)) return null;

  return (
    <>
      <style>{CSS}</style>
      <AnimatePresence>
        {required ? (
          <div className="up-block" key="block">
            {card}
          </div>
        ) : (
          card
        )}
      </AnimatePresence>
    </>
  );
}
