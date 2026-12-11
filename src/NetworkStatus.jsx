import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

// A tiny endpoint that answers with an empty 204 when the internet works.
// If you prefer, point this at your own backend (any URL that always responds).
const PING_URL = "https://www.gstatic.com/generate_204";
const POLL_MS = 4000; // how often to re-check while offline
const TIMEOUT_MS = 5000;

const CSS = `
.ns-overlay{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414}
.ns-orb{position:absolute;border-radius:50%;filter:blur(80px);pointer-events:none}
.ns-card{position:relative;width:100%;max-width:440px;text-align:center;border-radius:30px;padding:clamp(28px,6vw,44px);
  background:#141414;-webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.ns-card{background:#141414}}
.ns-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.ns-icon{position:relative;width:132px;height:132px;margin:0 auto 22px;display:grid;place-items:center}
.ns-ring{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(239,68,68,.35)}
.ns-title{margin:0 0 10px;font-size:clamp(24px,5vw,30px);font-weight:800;letter-spacing:-.02em}
.ns-text{margin:0;color:#d4d4d4;font-size:15px;line-height:1.7}
.ns-tips{margin:22px 0 0;padding:14px 16px;border-radius:16px;text-align:left;list-style:none;font-size:13px;line-height:1.9;color:#d4d4d4;
  background:#141414;border:1px solid #222222}
.ns-tips li::before{content:"•";margin-right:10px;color:#4ade80}
.ns-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:24px;
  border:0;border-radius:14px;padding:15px 20px;font-size:15px;font-weight:800;font-family:inherit;cursor:pointer;color:#ffffff;
  background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0);
  transition:transform .15s,box-shadow .3s,opacity .2s}
.ns-btn:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.ns-btn:active:not(:disabled){transform:scale(.98)}
.ns-btn:disabled{cursor:wait;opacity:.8}
.ns-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.16)}
.ns-status{display:flex;align-items:center;justify-content:center;gap:9px;margin-top:16px;font-size:13px;color:#a3a3a3}
.ns-pulse{width:8px;height:8px;border-radius:50%;background:#dc2626}
.ns-toast{position:fixed;left:50%;top:18px;z-index:9999;display:flex;align-items:center;gap:10px;padding:12px 18px;border-radius:999px;
  font-family:'DM Sans',system-ui,Arial,sans-serif;font-size:14px;font-weight:700;color:#4ade80;background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(34,197,94,.35);box-shadow:0 14px 40px -10px rgba(0,0,0,0.40)}
.ns-loader{min-height:60vh;display:grid;place-items:center;align-content:center;gap:18px;color:#d4d4d4;
  font-family:'DM Sans',system-ui,Arial,sans-serif;font-size:14px}
.ns-loader.full{position:fixed;inset:0;min-height:100vh;z-index:50;background:#141414}
.ns-spin{position:relative;width:56px;height:56px;border-radius:50%;
  background:#16a34a;
  -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px));mask:radial-gradient(farthest-side,transparent calc(100% - 5px),#000 calc(100% - 4px))}
`;

// ==========================================
// CONNECTIVITY CHECK
// navigator.onLine only knows if you are connected to Wi-Fi / mobile data,
// not whether the internet actually works, so we also try a real request.
// ==========================================
async function hasInternet() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    await fetch(`${PING_URL}?t=${Date.now()}`, {
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function StyleOnce() {
  return <style>{CSS}</style>;
}

// ==========================================
// NO INTERNET SCREEN + BACK ONLINE TOAST
// Render <NetworkStatus /> ONCE at the root of your app.
// ==========================================
export default function NetworkStatus() {
  const reduceMotion = useReducedMotion();

  const [online, setOnline] = useState(true);
  const [checking, setChecking] = useState(false);
  const [recovered, setRecovered] = useState(false);
  const [failedTries, setFailedTries] = useState(0);
  const wasOffline = useRef(false);

  const apply = useCallback((isOnline) => {
    setOnline(isOnline);

    if (!isOnline) {
      wasOffline.current = true;
      return;
    }

    if (wasOffline.current) {
      wasOffline.current = false;
      setRecovered(true);
      setFailedTries(0);
    }
  }, []);

  const verify = useCallback(async () => {
    apply(await hasInternet());
  }, [apply]);

  // Initial check, browser events, and re-check when the tab becomes visible again
  useEffect(() => {
    verify();

    const goOffline = () => apply(false);
    const onVisible = () => document.visibilityState === "visible" && verify();

    window.addEventListener("online", verify);
    window.addEventListener("offline", goOffline);
    window.addEventListener("focus", verify);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.removeEventListener("online", verify);
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("focus", verify);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [verify, apply]);

  // While offline, keep checking quietly so the screen closes by itself
  useEffect(() => {
    if (online) return undefined;
    const timer = setInterval(verify, POLL_MS);
    return () => clearInterval(timer);
  }, [online, verify]);

  // Hide the "back online" toast after a moment
  useEffect(() => {
    if (!recovered) return undefined;
    const timer = setTimeout(() => setRecovered(false), 3200);
    return () => clearTimeout(timer);
  }, [recovered]);

  // Stop the page behind from scrolling while the offline screen is open
  useEffect(() => {
    if (online) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [online]);

  const retry = async () => {
    setChecking(true);
    const ok = await hasInternet();
    setChecking(false);

    if (ok) apply(true);
    else setFailedTries((count) => count + 1);
  };

  const arc = (delay) =>
    reduceMotion
      ? { opacity: 0.55 }
      : {
          animate: { opacity: [0.15, 1, 0.15] },
          transition: { duration: 2.2, repeat: Infinity, delay, ease: "easeInOut" },
        };

  return (
    <>
      <StyleOnce />

      <AnimatePresence>
        {!online && (
          <motion.div
            key="offline"
            className="ns-overlay"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ns-title"
            aria-describedby="ns-text"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <motion.div className="ns-orb" style={{ width: 420, height: 420, top: "-10%", left: "-10%", background: "rgba(34,197,94,.10)" }}
              animate={reduceMotion ? undefined : { x: [0, 80], y: [0, 50] }} transition={{ duration: 14, repeat: Infinity, repeatType: "mirror" }} />
            <motion.div className="ns-orb" style={{ width: 460, height: 460, bottom: "-15%", right: "-10%", background: "rgba(34,197,94,.10)" }}
              animate={reduceMotion ? undefined : { x: [0, -70], y: [0, -60] }} transition={{ duration: 16, repeat: Infinity, repeatType: "mirror" }} />

            <motion.div
              className="ns-card"
              initial={reduceMotion ? false : { opacity: 0, y: 26, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", damping: 24, stiffness: 260 }}
            >
              {/* Wi-Fi icon with a slash */}
              <div className="ns-icon" aria-hidden>
                {!reduceMotion &&
                  [0, 0.8].map((delay) => (
                    <motion.span
                      key={delay}
                      className="ns-ring"
                      initial={{ scale: 0.55, opacity: 0.7 }}
                      animate={{ scale: 1.15, opacity: 0 }}
                      transition={{ duration: 2.4, repeat: Infinity, delay, ease: "easeOut" }}
                    />
                  ))}

                <svg viewBox="0 0 64 64" width="96" height="96" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <motion.path d="M6 24c14-13 38-13 52 0" stroke="#b91c1c" strokeWidth="5" {...arc(0.4)} />
                  <motion.path d="M15 33c9-8 25-8 34 0" stroke="#b91c1c" strokeWidth="5" {...arc(0.2)} />
                  <motion.path d="M24 42c5-4 11-4 16 0" stroke="#b91c1c" strokeWidth="5" {...arc(0)} />
                  <circle cx="32" cy="50" r="3.5" fill="#b91c1c" />
                  <motion.path
                    d="M10 8 54 56"
                    stroke="#0f172a" strokeWidth="5"
                    initial={reduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.6, delay: 0.3 }}
                  />
                </svg>
              </div>

              <h2 id="ns-title" className="ns-title">Oops! No internet connection</h2>
              <p id="ns-text" className="ns-text">
                We can’t reach the internet right now. Your entered details are safe and will still be here when you’re back online.
              </p>

              <ul className="ns-tips">
                <li>Check that Wi-Fi or mobile data is turned on</li>
                <li>Turn Airplane mode off</li>
                <li>Move closer to your router or get better signal</li>
              </ul>

              <motion.div
                key={failedTries}
                animate={failedTries > 0 && !reduceMotion ? { x: [0, -8, 8, -5, 5, 0] } : undefined}
                transition={{ duration: 0.4 }}
              >
                <button type="button" className="ns-btn" onClick={retry} disabled={checking}>
                  {checking ? (
                    <>
                      <motion.span
                        aria-hidden
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                        style={{ width: 17, height: 17, borderRadius: "50%", border: "2.5px solid currentColor", borderTopColor: "transparent", display: "inline-block" }}
                      />
                      Checking connection…
                    </>
                  ) : (
                    "Try again"
                  )}
                </button>
              </motion.div>

              <div className="ns-status" role="status" aria-live="polite">
                <motion.span
                  className="ns-pulse"
                  animate={reduceMotion ? undefined : { opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                />
                {failedTries > 0 && !checking ? "Still offline. We’ll keep trying automatically." : "Reconnecting automatically…"}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {recovered && online && (
          <motion.div
            key="back"
            className="ns-toast"
            role="status"
            initial={{ opacity: 0, y: -24, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: -24, x: "-50%" }}
            transition={{ type: "spring", damping: 22, stiffness: 300 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <motion.path d="m5 12 5 5 9-10" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.15 }} />
            </svg>
            You’re back online
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ==========================================
// PAGE LOADER (loading symbol)
// Use as a Suspense fallback, or while a page fetches its first data:
//   <Suspense fallback={<PageLoader />}> ... </Suspense>
//   {loading && <PageLoader label="Loading donations…" />}
// Pass `full` to cover the whole screen.
// ==========================================
export function PageLoader({ label = "Loading…", full = false }) {
  const reduceMotion = useReducedMotion();

  return (
    <div className={`ns-loader ${full ? "full" : ""}`} role="status" aria-live="polite">
      <StyleOnce />
      <motion.div
        className="ns-spin"
        aria-hidden
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
      />
      <span>{label}</span>
    </div>
  );
}
