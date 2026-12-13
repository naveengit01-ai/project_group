import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { BASE_URL } from "../api";
import { isNativeApp } from "../lib/native";
import { APP_NAME, APP_VARIANT } from "../lib/variant";

// Android apps only: when a newer version of this app (DWJD or DWJD Rider)
// has been published (see scripts/build-apk.ps1 -Publish), offer to download
// it. The new APK installs over this one and keeps the person signed in.

const CHECK_KEY = "dwjd_update_check"; // last answer, reused for a while
const LATER_KEY = "dwjd_update_later"; // version the person put off, this session
const CHECK_EVERY_MS = 30 * 60 * 1000;

const parse = (v) => /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? ""))?.slice(1).map(Number) ?? null;
function isNewer(candidate, current) {
  const a = parse(candidate);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

async function latestRelease() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHECK_KEY) || "null");
    if (saved && Date.now() - saved.at < CHECK_EVERY_MS) return saved.release;
  } catch {
    // ignore a damaged entry
  }

  // Generous timeout: the server can take ~30 s to wake up.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  let res;
  try {
    res = await fetch(`${BASE_URL}/releases/android/latest?app=${APP_VARIANT}`, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
  const data = res.ok ? await res.json() : null;
  const release = data?.version && data?.download_url ? { version: data.version, download_url: data.download_url } : null;
  sessionStorage.setItem(CHECK_KEY, JSON.stringify({ at: Date.now(), release }));
  return release;
}

const CSS = `
.up-card{position:fixed;left:50%;bottom:16px;z-index:9998;width:calc(100% - 24px);max-width:440px;padding:18px;border-radius:22px;
  color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414;border:1px solid rgba(34,197,94,.35);
  box-shadow:0 24px 60px -16px rgba(0,0,0,.6)}
.up-head{display:flex;align-items:center;gap:12px}
.up-icon{display:grid;place-items:center;flex-shrink:0;width:40px;height:40px;border-radius:12px;color:#4ade80;
  background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.up-title{margin:0;font-size:16px;font-weight:800;letter-spacing:-.01em}
.up-version{margin:2px 0 0;font-size:12px;color:#a3a3a3}
.up-text{margin:12px 0 0;font-size:13px;line-height:1.6;color:#d4d4d4}
.up-actions{display:flex;gap:10px;margin-top:14px}
.up-btn{flex:1;border:0;border-radius:13px;padding:13px 14px;font:800 14px 'DM Sans',system-ui,sans-serif;cursor:pointer;
  transition:transform .15s,background .2s}
.up-btn:active{transform:scale(.98)}
.up-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,.2)}
.up-primary{color:#fff;background:#16a34a}
.up-ghost{flex:0 0 auto;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626}
`;

export default function UpdatePrompt() {
  const reduceMotion = useReducedMotion();
  const [release, setRelease] = useState(null);
  const [current, setCurrent] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!isNativeApp) return undefined;
    let cancelled = false;
    let checking = false;

    const check = async () => {
      if (checking) return;
      checking = true;
      try {
        const [{ version }, latest] = await Promise.all([App.getInfo(), latestRelease()]);
        if (cancelled || !latest || !isNewer(latest.version, version)) return;
        if (sessionStorage.getItem(LATER_KEY) === latest.version) return;
        setCurrent(version);
        setRelease(latest);
      } catch {
        // No update check this time (offline, server asleep...); the next one tries again.
      } finally {
        checking = false;
      }
    };

    // Wait a moment so the check never competes with the first screen.
    const timer = setTimeout(check, 2500);
    // Phones keep apps open in the background for days, so check again each
    // time the person comes back to the app (the saved answer keeps it cheap).
    const resume = App.addListener("resume", check);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      resume.then((handle) => handle.remove()).catch(() => {});
    };
  }, []);

  const later = () => {
    sessionStorage.setItem(LATER_KEY, release.version);
    setRelease(null);
  };

  const download = async () => {
    setDownloading(true);
    try {
      await Browser.open({ url: release.download_url });
    } catch {
      window.location.href = release.download_url;
    }
  };

  return (
    <AnimatePresence>
      {release && (
        <motion.section
          className="up-card"
          role="dialog"
          aria-labelledby="up-title"
          initial={reduceMotion ? { opacity: 0, x: "-50%" } : { opacity: 0, x: "-50%", y: 40 }}
          animate={{ opacity: 1, x: "-50%", y: 0 }}
          exit={{ opacity: 0, x: "-50%", y: reduceMotion ? 0 : 40 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <style>{CSS}</style>
          <div className="up-head">
            <span className="up-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              </svg>
            </span>
            <div>
              <h2 id="up-title" className="up-title">Update available</h2>
              <p className="up-version">{APP_NAME} {release.version} · you have {current}</p>
            </div>
          </div>

          <p className="up-text">
            {downloading
              ? "When the download finishes, tap the file and then Update. You stay signed in."
              : "Download the new version and install it over this one. You stay signed in."}
          </p>

          <div className="up-actions">
            <button type="button" className="up-btn up-primary" onClick={download}>
              {downloading ? "Download again" : "Download update"}
            </button>
            <button type="button" className="up-btn up-ghost" onClick={later}>
              {downloading ? "Close" : "Later"}
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
