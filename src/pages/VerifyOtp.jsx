import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { verifyOtp, resendOtp } from "../api";
import { PageLoader } from "../NetworkStatus"; // same import Signup uses; adjust if your path differs
import { APP_NAME, APP_TAGLINE, IS_RIDER_APP } from "../lib/variant";
import BrandMark from "../components/BrandMark";

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.vo-root{position:relative;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:34px 16px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414}
.vo-root *{box-sizing:border-box}
.vo-orb{position:fixed;border-radius:50%;filter:blur(80px);pointer-events:none}
.vo-grain{position:fixed;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}

/* CARD */
.vo-card{position:relative;z-index:2;width:100%;max-width:480px;border-radius:30px;padding:clamp(22px,5vw,40px);
  background:#141414;-webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.vo-card{background:#141414}}
.vo-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}

/* BRAND */
.vo-brand{display:flex;align-items:center;gap:12px;margin-bottom:24px}
.vo-logo{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;
  box-shadow:0 10px 30px -8px rgba(0,0,0,0.5)}
.vo-brand b{display:block;font-size:20px;font-weight:800;letter-spacing:-.01em}
.vo-brand small{display:block;margin-top:3px;font-size:10px;letter-spacing:.16em;color:#a3a3a3}

/* HEADER */
.vo-eyebrow{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.16em;color:#4ade80;text-transform:uppercase}
.vo-eyebrow i{width:7px;height:7px;border-radius:50%;background:#16a34a;box-shadow:0 0 10px rgba(34,197,94,0.24);animation:voBlink 2s ease-in-out infinite}
@keyframes voBlink{0%,100%{opacity:1}50%{opacity:.3}}
.vo-title{margin:10px 0 8px;font-size:clamp(28px,5vw,36px);line-height:1.12;font-weight:800;letter-spacing:-.02em}
.vo-title span{color:#4ade80}
.vo-sub{margin:0;font-size:13px;color:#a3a3a3}
.vo-email{margin:4px 0 22px;font-size:14px;font-weight:700;color:#4ade80;word-break:break-all}

/* PROGRESS */
.vo-track{height:4px;border-radius:100px;background:#1a1a1a;overflow:hidden;margin-bottom:20px}
.vo-fill{height:100%;border-radius:100px;background:#16a34a;box-shadow:0 0 10px rgba(34,197,94,0.24)}

/* OTP BOXES */
.vo-otp-row{display:flex;gap:8px;justify-content:center;margin-bottom:20px}
.vo-otp-box{width:52px;height:58px;border-radius:14px;text-align:center;font:600 22px 'DM Sans',system-ui,sans-serif;color:#f5f5f5;outline:none;
  background:#141414;border:1px solid #262626;caret-color:#4ade80;
  transition:border-color .25s,background .25s,box-shadow .25s,transform .15s}
.vo-otp-box:hover{border-color:#262626}
.vo-otp-box:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16);transform:translateY(-2px)}
.vo-otp-box.filled{border-color:rgba(34,197,94,.35);color:#4ade80}

/* ERROR */
.vo-err{display:flex;gap:10px;align-items:flex-start;margin-bottom:16px;padding:13px 15px;border-radius:14px;font-size:13px;line-height:1.6;
  color:#f87171;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35)}
.vo-info{display:flex;gap:10px;align-items:flex-start;margin-bottom:16px;padding:13px 15px;border-radius:14px;font-size:13px;line-height:1.6;
  color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}

/* BUTTON */
.vo-btn{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:0;border-radius:14px;
  padding:16px;font:800 15px 'DM Sans',sans-serif;cursor:pointer;transition:transform .15s,box-shadow .3s,opacity .2s}
.vo-btn:active:not(:disabled){transform:scale(.98)}
.vo-btn:disabled{opacity:.55;cursor:not-allowed}
.vo-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.16)}
.vo-submit{color:#ffffff;background:#16a34a;
  box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.vo-submit:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.vo-submit::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.vo-submit:hover:not(:disabled)::after{transform:translateX(120%)}
.vo-spin{width:16px;height:16px;border:2px solid #262626;border-top-color:#262626;border-radius:50%;animation:voSpin .7s linear infinite}
@keyframes voSpin{to{transform:rotate(360deg)}}

/* RESEND */
.vo-resend{margin-top:20px;text-align:center;font-size:13px;color:#a3a3a3}
.vo-link{margin-left:6px;border:0;background:none;color:#4ade80;font:800 13px 'DM Sans',sans-serif;cursor:pointer}
.vo-link:hover{text-decoration:underline}
.vo-link:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.14);border-radius:6px}
.vo-timer{display:inline-flex;align-items:center;gap:8px;margin-top:10px;padding:7px 14px;border-radius:100px;font-size:12px;font-weight:600;
  color:#d4d4d4;background:#141414;border:1px solid #262626}
.vo-timer i{width:6px;height:6px;border-radius:50%;background:#16a34a;animation:voBlink 1s ease-in-out infinite}
.vo-secure{margin-top:18px;text-align:center;font-size:12px;color:#737373}

/* SUCCESS */
.vo-success{text-align:center;padding:22px 0 10px}
.vo-success-ring{width:92px;height:92px;margin:0 auto 18px;border-radius:50%;padding:3px;background:conic-gradient(from 0deg,#16a34a,#16a34a,#0d9488,#16a34a)}
.vo-success-ring div{width:100%;height:100%;border-radius:50%;display:grid;place-items:center;background:#141414;font-size:40px}
.vo-success-title{font-size:24px;font-weight:800;letter-spacing:-.02em;color:#4ade80;margin-bottom:8px}
.vo-success-sub{font-size:13px;color:#a3a3a3}

@media(max-width:480px){.vo-otp-box{width:44px;height:52px;font-size:20px}.vo-otp-row{gap:6px}}
@media (prefers-reduced-motion: reduce){.vo-eyebrow i,.vo-timer i,.vo-spin{animation:none}}
`;

export default function VerifyOtp({ email: propEmail }) {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [email, setEmail] = useState("");
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [booting, setBooting] = useState(true);
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  // short splash loader on first visit
  useEffect(() => {
    const timer = setTimeout(() => setBooting(false), 700);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const storedEmail = localStorage.getItem("verifyEmail");
    if (propEmail) {
      setEmail(propEmail);
      localStorage.setItem("verifyEmail", propEmail);
    } else if (storedEmail) {
      setEmail(storedEmail);
    } else if (IS_RIDER_APP) {
      // The rider app has no sign-up: riders apply and are approved.
      alert("Email missing. Please sign in again.");
      navigate("/login");
    } else {
      alert("Email missing. Please sign up again.");
      navigate("/signup");
    }
  }, [propEmail, navigate]);

  useEffect(() => {
    if (resendTimer === 0) return;
    const interval = setInterval(() => setResendTimer(t => t - 1), 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  const handleVerify = async () => {
    if (loading) return;
    setInfoMessage("");

    if (otp.length !== 6) {
      setErrorMessage("Enter a valid 6-digit OTP.");
      return;
    }

    setErrorMessage("");
    setLoading(true);

    try {
      const res = await verifyOtp({ email, otp });
      if (res.status === "account_verified" || res.status === "already_verified") {
        setSuccess(true);
        localStorage.removeItem("verifyEmail");
        setTimeout(() => navigate("/login"), 2000);
      } else {
        setErrorMessage(res.message || res.status || "Verification failed.");
      }
    } catch {
      setErrorMessage("Server error. Please try again.");
    }

    setLoading(false);
  };

  const handleResend = async () => {
    if (resendTimer > 0) return;
    setErrorMessage("");
    setInfoMessage("");

    try {
      const res = await resendOtp({ email });
      if (res.status === "otp_resent") {
        setResendTimer(30);
        setInfoMessage("A new code has been sent to your email.");
      } else {
        setErrorMessage(res.message || res.status || "Unable to resend OTP.");
      }
    } catch {
      setErrorMessage("Unable to resend OTP.");
    }
  };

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

  const showLoader = booting || loading;
  const loaderLabel = loading ? "Verifying your email…" : "Loading…";

  return (
    <>
      <style>{CSS}</style>

      {/* Loading screen (same spinner used across the app) */}
      <AnimatePresence>
        {showLoader && (
          <motion.div
            key="loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ position: "relative", zIndex: 100 }}
          >
            <PageLoader full label={loaderLabel} />
          </motion.div>
        )}
      </AnimatePresence>

      <main className="vo-root">
        <motion.div className="vo-orb" style={{ width: 480, height: 480, top: "-10%", left: "-10%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
        <motion.div className="vo-orb" style={{ width: 540, height: 540, bottom: "-18%", right: "-12%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
        <motion.div className="vo-orb" style={{ width: 300, height: 300, top: "45%", right: "18%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
        <div className="vo-grain" />

        <motion.section
          className="vo-card"
          initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div className="vo-brand" {...rise(0)}>
            <motion.div
              className="vo-logo"
              animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              <BrandMark size={48} radius={16} />
            </motion.div>
            <div>
              <b>{APP_NAME}</b>
              <small>{APP_TAGLINE}</small>
            </div>
          </motion.div>

          {success ? (
            <motion.div
              className="vo-success"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", damping: 18, stiffness: 260 }}
            >
              <motion.div
                className="vo-success-ring"
                initial={reduceMotion ? false : { scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", damping: 12, stiffness: 200, delay: 0.1 }}
              >
                <div>✅</div>
              </motion.div>
              <div className="vo-success-title">Email Verified!</div>
              <div className="vo-success-sub">Redirecting you to login 🌱</div>
            </motion.div>
          ) : (
            <>
              {/* HEADER */}
              <motion.div {...rise(1)}>
                <div className="vo-eyebrow">
                  <i />
                  OTP Verification
                </div>
                <h1 className="vo-title">
                  Verify your <span>email.</span>
                </h1>
                <p className="vo-sub">6-digit code sent to</p>
                <div className="vo-email">{email}</div>
              </motion.div>

              {/* PROGRESS */}
              <motion.div className="vo-track" {...rise(2)}>
                <motion.div
                  className="vo-fill"
                  initial={false}
                  animate={{ width: `${(otp.length / 6) * 100}%` }}
                  transition={{ duration: reduceMotion ? 0 : 0.3 }}
                />
              </motion.div>

              {/* OTP BOXES */}
              <motion.div className="vo-otp-row" {...rise(3)}>
                {Array.from({ length: 6 }).map((_, i) => (
                  <input
                    key={i}
                    className={`vo-otp-box ${otp[i] ? "filled" : ""}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    aria-label={`Digit ${i + 1} of 6`}
                    maxLength={1}
                    value={otp[i] || ""}
                    onChange={e => {
                      setErrorMessage("");
                      const val = e.target.value.replace(/\D/g, "");
                      if (!val) {
                        setOtp(prev => prev.slice(0, i) + prev.slice(i + 1));
                        return;
                      }
                      const next = (otp.slice(0, i) + val + otp.slice(i + 1)).slice(0, 6);
                      setOtp(next);
                      // auto-focus next
                      const boxes = document.querySelectorAll(".vo-otp-box");
                      if (i < 5 && val) boxes[i + 1]?.focus();
                    }}
                    onKeyDown={e => {
                      if (e.key === "Backspace" && !otp[i] && i > 0) {
                        document.querySelectorAll(".vo-otp-box")[i - 1]?.focus();
                      }
                      if (e.key === "Enter" && otp.length === 6) handleVerify();
                    }}
                    onPaste={e => {
                      e.preventDefault();
                      setErrorMessage("");
                      const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                      setOtp(pasted);
                    }}
                  />
                ))}
              </motion.div>

              {/* MESSAGES */}
              <AnimatePresence mode="wait">
                {errorMessage && (
                  <motion.div
                    key={errorMessage}
                    className="vo-err"
                    role="alert"
                    initial={{ opacity: 0, y: -8 }}
                    animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, x: [0, -7, 7, -4, 4, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, marginTop: 2 }}>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 8v5M12 16.5v.01" />
                    </svg>
                    <span>{errorMessage}</span>
                  </motion.div>
                )}

                {!errorMessage && infoMessage && (
                  <motion.div
                    key={infoMessage}
                    className="vo-info"
                    role="status"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <span>✓ {infoMessage}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* SUBMIT */}
              <motion.button
                className="vo-btn vo-submit"
                type="button"
                onClick={handleVerify}
                disabled={loading || otp.length !== 6}
                {...rise(4)}
              >
                {loading && <span className="vo-spin" />}
                {loading ? "Verifying…" : "Verify email →"}
              </motion.button>

              {/* RESEND */}
              <motion.div className="vo-resend" {...rise(5)}>
                Didn't receive the code?
                {resendTimer > 0 ? (
                  <div>
                    <div className="vo-timer">
                      <i />
                      Resend in {resendTimer}s
                    </div>
                  </div>
                ) : (
                  <button type="button" className="vo-link" onClick={handleResend}>
                    Resend OTP
                  </button>
                )}
                <div className="vo-secure">🔒 Your information is protected by DWJD.</div>
              </motion.div>
            </>
          )}
        </motion.section>
      </main>
    </>
  );
}