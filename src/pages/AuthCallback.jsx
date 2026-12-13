import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { googleAuthExchange } from "../api";
import { takeGoogleVerifier } from "../lib/native";
import { APP_NAME, APP_TAGLINE, IS_RIDER_APP } from "../lib/variant";
import BrandMark from "../components/BrandMark";

const STEPS = [
  { title: "Checking Google response", hint: "Reading your sign-in details" },
  { title: "Verifying your account", hint: "Talking securely to DWJD" },
  { title: "Saving your session", hint: "Keeping you signed in" },
  { title: "Opening your workspace", hint: "Almost there" },
];

const TIPS = IS_RIDER_APP
  ? [
      "Every pickup you make becomes someone's meal.",
      "Surplus food today is a full plate tomorrow.",
      "Small rides. Big difference.",
      "Food should fill stomachs, not landfills.",
    ]
  : [
      "Every meal you share reaches someone who needs it.",
      "Surplus food today is a full plate tomorrow.",
      "Small donations. Big difference.",
      "Food should fill stomachs, not landfills.",
    ];

const ORBIT = ["🍱", "🥗", "🍛"];

const CONFETTI_COLORS = ["#16a34a", "#22c55e", "#0ea5e9", "#f59e0b", "#86efac"];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.ac-page{position:relative;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:34px 16px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414;transition:background .6s}
.ac-page.error{background:linear-gradient(135deg,#ffffff 0%,#dc2626 45%,#dc2626 100%)}
.ac-page *{box-sizing:border-box}
.ac-orb{position:fixed;border-radius:50%;filter:blur(80px);pointer-events:none}
.ac-grain{position:fixed;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}

.ac-card{position:relative;z-index:2;width:100%;max-width:470px;border-radius:30px;padding:clamp(24px,5vw,40px);text-align:center;
  background:#141414;-webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.ac-card{background:#141414}}
.ac-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}

.ac-brand{display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:6px}
.ac-brand b{font-size:18px;font-weight:800;letter-spacing:-.01em}
.ac-brand small{font-size:9px;letter-spacing:.16em;color:#a3a3a3}

/* HERO ART */
.ac-art{position:relative;display:grid;place-items:center;height:230px;margin:6px 0 4px}
.ac-glow{position:absolute;width:210px;height:210px;border-radius:50%;filter:blur(8px);
  background:none}
.ac-glow.error{background:radial-gradient(circle,#fecaca,#fef2f2 50%,transparent 72%)}
.ac-ring{position:absolute;left:50%;top:50%;border-radius:50%;border:1px solid rgba(34,197,94,.35);transform:translate(-50%,-50%)}
.ac-ring.one{width:190px;height:190px;border-style:dashed}
.ac-ring.two{width:150px;height:150px;border-color:rgba(34,197,94,.35)}
.ac-ring.error{border-color:rgba(239,68,68,.35)}
.ac-orbit{position:absolute;left:50%;top:50%;width:0;height:0}
.ac-orbit-item{position:absolute;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;display:grid;place-items:center;border-radius:12px;font-size:18px;
  background:#1a1a1a;border:1px solid #262626;-webkit-backdrop-filter:none;backdrop-filter:none;
  box-shadow:0 8px 20px -8px rgba(0,0,0,0.40)}
.ac-core{position:relative;z-index:2;width:104px;height:104px;border-radius:32px;display:grid;place-items:center;font-size:44px;
  background:#141414;border:1px solid #3a3a3a;
  box-shadow:0 0 0 12px rgba(34,197,94,0.03),0 20px 60px rgba(0,0,0,0.35),inset 0 1px 0 rgba(255,255,255,0)}
.ac-core.error{background:linear-gradient(145deg,rgba(239,68,68,.2),rgba(239,68,68,.2));box-shadow:0 0 0 12px rgba(220,38,38,0.021),0 20px 60px rgba(0,0,0,0.35),inset 0 1px 0 rgba(255,255,255,0)}
.ac-g{position:absolute;right:-12px;top:-12px;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;
  background:#141414;color:#38bdf8;font:800 17px Arial;box-shadow:0 8px 20px -6px rgba(0,0,0,0.40)}
.ac-confetti{position:absolute;left:50%;top:50%;width:9px;height:9px;border-radius:3px;pointer-events:none;z-index:3}

/* TEXT */
.ac-eyebrow{font-size:11px;font-weight:800;letter-spacing:.16em;color:#4ade80;text-transform:uppercase}
.ac-eyebrow.error{color:#f87171}
.ac-h1{margin:10px 0 8px;font-size:clamp(26px,5vw,34px);line-height:1.14;font-weight:800;letter-spacing:-.02em}
.ac-h1 span{color:#4ade80}
.ac-h1 span.error{color:#f87171}
.ac-msg{margin:0 auto;max-width:360px;font-size:14px;line-height:1.7;color:#d4d4d4}

/* PROGRESS */
.ac-track{height:5px;margin:24px 0 20px;border-radius:100px;background:#1a1a1a;overflow:hidden}
.ac-fill{position:relative;height:100%;border-radius:100px;background:#16a34a;box-shadow:0 0 12px rgba(34,197,94,0.24)}

/* STEPS */
.ac-steps{display:grid;gap:10px;margin:0;padding:0;list-style:none;text-align:left}
.ac-step{display:flex;align-items:center;gap:13px;padding:11px 14px;border-radius:14px;border:1px solid #222222;background:#141414;
  transition:background .3s,border-color .3s,opacity .3s;opacity:.55}
.ac-step.active{opacity:1;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.ac-step.done{opacity:1;border-color:rgba(34,197,94,.35)}
.ac-dot{display:grid;place-items:center;flex-shrink:0;width:26px;height:26px;border-radius:50%;font-size:12px;font-weight:800;
  background:#1a1a1a;border:1px solid #262626;color:#a3a3a3}
.ac-step.done .ac-dot{background:#16a34a;border-color:#16a34a;color:#ffffff}
.ac-step.active .ac-dot{border-color:#16a34a;color:#4ade80}
.ac-spin{width:14px;height:14px;border:2px solid rgba(34,197,94,.35);border-top-color:#16a34a;border-radius:50%;animation:acSpin .7s linear infinite}
@keyframes acSpin{to{transform:rotate(360deg)}}
.ac-step-t{font-size:13px;font-weight:700}
.ac-step-h{margin-top:2px;font-size:11px;color:#a3a3a3}

.ac-tip{margin-top:20px;min-height:36px;font-size:12px;font-style:italic;line-height:1.6;color:#4ade80}

/* ERROR + BUTTONS */
.ac-err{display:flex;gap:10px;align-items:flex-start;margin:22px 0 0;padding:13px 15px;border-radius:14px;font-size:13px;line-height:1.6;text-align:left;
  color:#f87171;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35)}
.ac-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
.ac-btn{position:relative;overflow:hidden;flex:1;min-width:140px;display:flex;align-items:center;justify-content:center;gap:9px;border:0;border-radius:14px;
  padding:15px;font:800 14px 'DM Sans',sans-serif;cursor:pointer;transition:transform .15s,box-shadow .3s,background .3s}
.ac-btn:active{transform:scale(.98)}
.ac-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.16)}
.ac-primary{color:#ffffff;background:#16a34a;
  box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.ac-primary:hover{box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.ac-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.ac-primary:hover::after{transform:translateX(120%)}
.ac-ghost{color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.ac-ghost:hover{background:#222222}
.ac-secure{margin-top:20px;font-size:12px;color:#737373}

@media(max-width:480px){.ac-art{height:210px}.ac-actions{flex-direction:column}}
@media (prefers-reduced-motion: reduce){.ac-spin{animation:none}}
`;

export default function AuthCallback() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const requestStarted = useRef(false);

  const [message, setMessage] = useState(
    "Completing your Google sign-in..."
  );

  const [hasError, setHasError] = useState(false);
  const [success, setSuccess] = useState(false);
  const [step, setStep] = useState(0); // index of the step in progress
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    // Prevent duplicate code exchange requests.
    // This also protects against React StrictMode effect re-runs.
    if (requestStarted.current) return;

    requestStarted.current = true;

    const completeGoogleLogin = async () => {
      try {
        const params = new URLSearchParams(window.location.search);

        const code = params.get("code");
        const googleError = params.get("google_error");

        if (googleError) {
          throw new Error(
            `Google login failed: ${googleError.replaceAll("_", " ")}`
          );
        }

        if (!code) {
          throw new Error("Google authentication code is missing.");
        }

        // Step 1 done, verify the account
        await sleep(450);
        setStep(1);
        setMessage("Verifying your account securely...");

        // In the Android app the code only works with the app's secret.
        const data = await googleAuthExchange(code, takeGoogleVerifier());

        // Match the actual backend response.
        if (
          data.status !== "login_success" ||
          !data.token ||
          !data.user
        ) {
          throw new Error(
            data.message || "Unable to complete Google login."
          );
        }

        // Step 2: save authentication details.
        setStep(2);
        setMessage("Saving your session...");

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        // Remove the temporary code from the browser address bar.
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname
        );

        await sleep(450);

        // Step 3: open the workspace
        setStep(3);
        setMessage("Login successful! Redirecting...");

        await sleep(500);

        setStep(4);
        setSuccess(true);

        await sleep(1300);

        navigate("/afterlogin", { replace: true });

      } catch (error) {
        console.error("Google OAuth callback error:", error);

        setHasError(true);
        setMessage(
          error.message || "Google authentication failed."
        );
      }
    };

    completeGoogleLogin();
  }, [navigate]);

  // rotating tips while loading
  useEffect(() => {
    if (hasError || success) return undefined;

    const timer = setInterval(
      () => setTipIndex((current) => (current + 1) % TIPS.length),
      3200
    );

    return () => clearInterval(timer);
  }, [hasError, success]);

  // ------------------------------------------
  // UI helpers
  // ------------------------------------------
  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay: 0.15 + i * 0.07, ease: [0.22, 1, 0.36, 1] },
  });

  const progress = hasError ? Math.max(step, 1) / STEPS.length : Math.min(step, STEPS.length) / STEPS.length;
  const state = hasError ? "error" : success ? "success" : "loading";

  return (
    <>
      <style>{CSS}</style>

      <main className={`ac-page ${hasError ? "error" : ""}`}>
        <motion.div className="ac-orb" style={{ width: 480, height: 480, top: "-10%", left: "-10%", background: hasError ? "rgba(248,113,113,.22)" : "rgba(163,230,53,.28)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
        <motion.div className="ac-orb" style={{ width: 540, height: 540, bottom: "-18%", right: "-12%", background: hasError ? "rgba(239,68,68,.2)" : "rgba(45,212,191,.28)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
        <motion.div className="ac-orb" style={{ width: 300, height: 300, top: "45%", right: "18%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
        <div className="ac-grain" />

        <motion.section
          className="ac-card"
          initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          aria-live="polite"
        >
          <motion.div className="ac-brand" {...rise(0)}>
            <BrandMark size={34} radius={10} />
            <div style={{ textAlign: "left" }}>
              <b>{APP_NAME}</b>
              <br />
              <small>{APP_TAGLINE}</small>
            </div>
          </motion.div>

          {/* ANIMATED HERO ART */}
          <motion.div className="ac-art" {...rise(1)} aria-hidden="true">
            <div className={`ac-glow ${hasError ? "error" : ""}`} />

            <motion.div
              className={`ac-ring one ${hasError ? "error" : ""}`}
              animate={reduceMotion || hasError || success ? undefined : { rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              style={{ x: "-50%", y: "-50%" }}
            />
            <motion.div
              className={`ac-ring two ${hasError ? "error" : ""}`}
              animate={reduceMotion || hasError ? undefined : { scale: [1, 1.08, 1], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              style={{ x: "-50%", y: "-50%" }}
            />

            {/* orbiting food */}
            {!hasError && (
              <motion.div
                className="ac-orbit"
                animate={reduceMotion || success ? undefined : { rotate: 360 }}
                transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
              >
                {ORBIT.map((emoji, i) => (
                  <span
                    key={emoji}
                    className="ac-orbit-item"
                    style={{ transform: `rotate(${i * 120}deg) translateY(-95px)` }}
                  >
                    <motion.span
                      style={{ display: "block" }}
                      initial={{ rotate: -i * 120 }}
                      animate={reduceMotion || success ? { rotate: -i * 120 } : { rotate: -i * 120 - 360 }}
                      transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
                    >
                      {emoji}
                    </motion.span>
                  </span>
                ))}
              </motion.div>
            )}

            {/* core */}
            <motion.div
              key={state}
              className={`ac-core ${hasError ? "error" : ""}`}
              initial={reduceMotion ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
              animate={
                reduceMotion
                  ? { scale: 1, opacity: 1 }
                  : hasError
                  ? { scale: 1, rotate: 0, opacity: 1, x: [0, -8, 8, -5, 5, 0] }
                  : { scale: 1, rotate: -6, opacity: 1, y: success ? 0 : [0, -7, 0] }
              }
              transition={
                hasError
                  ? { duration: 0.5 }
                  : success
                  ? { type: "spring", damping: 11, stiffness: 220 }
                  : { duration: 4, repeat: Infinity, ease: "easeInOut" }
              }
            >
              {hasError ? "⚠️" : success ? "✅" : "🌱"}

              {!hasError && (
                <motion.span
                  className="ac-g"
                  animate={reduceMotion || success ? undefined : { scale: [1, 1.12, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                >
                  G
                </motion.span>
              )}
            </motion.div>

            {/* confetti burst on success */}
            {success && !reduceMotion &&
              Array.from({ length: 22 }).map((_, i) => {
                const angle = (i / 22) * Math.PI * 2;
                const distance = 95 + (i % 4) * 28;

                return (
                  <motion.span
                    key={i}
                    className="ac-confetti"
                    style={{ background: CONFETTI_COLORS[i % CONFETTI_COLORS.length] }}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
                    animate={{
                      x: Math.cos(angle) * distance,
                      y: Math.sin(angle) * distance + 24,
                      opacity: 0,
                      scale: 0.4,
                      rotate: 240 + i * 20,
                    }}
                    transition={{ duration: 1.1 + (i % 3) * 0.15, ease: "easeOut" }}
                  />
                );
              })}
          </motion.div>

          {/* HEADLINE */}
          <motion.div {...rise(2)}>
            <div className={`ac-eyebrow ${hasError ? "error" : ""}`}>
              {hasError ? "SOMETHING WENT WRONG" : success ? "YOU ARE IN" : "SECURE GOOGLE SIGN-IN"}
            </div>

            <h1 className="ac-h1">
              {hasError ? (
                <>
                  Google login <span className="error">failed.</span>
                </>
              ) : success ? (
                <>
                  Welcome to <span>DWJD.</span>
                </>
              ) : (
                <>
                  Signing you <span>in.</span>
                </>
              )}
            </h1>

            <AnimatePresence mode="wait">
              <motion.p
                key={message}
                className="ac-msg"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                {hasError ? "We could not finish signing you in with Google." : message}
              </motion.p>
            </AnimatePresence>
          </motion.div>

          {!hasError ? (
            <>
              {/* PROGRESS */}
              <motion.div className="ac-track" {...rise(3)}>
                <motion.div
                  className="ac-fill"
                  initial={false}
                  animate={{ width: `${Math.max(progress, 0.08) * 100}%` }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeOut" }}
                />
              </motion.div>

              {/* STEP CHECKLIST */}
              <motion.ol className="ac-steps" {...rise(4)}>
                {STEPS.map((item, index) => {
                  const done = step > index;
                  const active = step === index && !success;

                  return (
                    <li
                      key={item.title}
                      className={`ac-step ${done ? "done" : ""} ${active ? "active" : ""}`}
                    >
                      <span className="ac-dot">
                        {done ? (
                          <motion.svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden
                          >
                            <motion.path
                              d="m5 12 5 5 9-10"
                              initial={reduceMotion ? false : { pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.35 }}
                            />
                          </motion.svg>
                        ) : active ? (
                          <span className="ac-spin" />
                        ) : (
                          index + 1
                        )}
                      </span>

                      <span>
                        <div className="ac-step-t">{item.title}</div>
                        <div className="ac-step-h">{item.hint}</div>
                      </span>
                    </li>
                  );
                })}
              </motion.ol>

              {/* ROTATING TIP */}
              <div className="ac-tip">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={success ? "done" : tipIndex}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.4 }}
                  >
                    {success
                      ? "Thank you for helping us turn surplus into smiles. 💚"
                      : `“${TIPS[tipIndex]}”`}
                  </motion.div>
                </AnimatePresence>
              </div>
            </>
          ) : (
            <>
              <motion.div
                className="ac-err"
                role="alert"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, marginTop: 2 }}>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v5M12 16.5v.01" />
                </svg>
                <span>{message}</span>
              </motion.div>

              <motion.div className="ac-actions" {...rise(0)}>
                <button
                  type="button"
                  className="ac-btn ac-primary"
                  onClick={() => navigate("/login", { replace: true })}
                >
                  ← Back to Login
                </button>

                {IS_RIDER_APP ? (
                  <button
                    type="button"
                    className="ac-btn ac-ghost"
                    onClick={() => navigate("/become-rider", { replace: true })}
                  >
                    Apply to ride
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ac-btn ac-ghost"
                    onClick={() => navigate("/signup", { replace: true })}
                  >
                    Create account
                  </button>
                )}
              </motion.div>
            </>
          )}

          <div className="ac-secure">🔒 Your information is protected by DWJD.</div>
        </motion.section>
      </main>
    </>
  );
}
