import { BASE_URL } from "../api";
import { isNativeApp, openGoogleSignIn } from "../lib/native";
import { ACCOUNT_TYPE, APP_NAME, APP_TAGLINE, IS_RIDER_APP, WRONG_APP_MESSAGE } from "../lib/variant";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PageLoader } from "../NetworkStatus";
import BrandMark from "../components/BrandMark";



const GOOGLE_ERRORS = {
  cancelled: "Google sign-in was cancelled.",
  invalid_state: "Your Google sign-in session expired. Please try again.",
  verification_failed: "Google account verification failed.",
  account_type_mismatch: WRONG_APP_MESSAGE,
  no_rider_account: "This Google account isn't a DWJD rider yet. Apply to ride first.",
  account_conflict: "This Google account is linked to another account.",
  account_inactive: "Your account is inactive. Please contact support.",
  authentication_failed: "Google sign-in failed. Please try again.",
};

// The side panel on wide screens, in each app's words.
const STORY = IS_RIDER_APP
  ? {
      eyebrow: "PICK UP. DELIVER. FEED SOMEONE.",
      title: "Every ride",
      accent: "feeds someone.",
      text: "Collect surplus food from donors near you and deliver it to people who need it. Your ride turns waste into a meal.",
      points: [
        { icon: "🛵", text: "Find pickups near you" },
        { icon: "🧭", text: "Navigate to every stop" },
        { icon: "📸", text: "Prove each hand-over" },
      ],
    }
  : {
      eyebrow: "GOOD FOOD. GOOD PEOPLE. BETTER PLANET.",
      title: "Small actions.",
      accent: "Big impact.",
      text: "Join a community that connects surplus food with people who need it. Every donation is a step towards a world with less waste.",
      points: [
        { icon: "🍲", text: "Rescue surplus food" },
        { icon: "🤝", text: "Support your community" },
        { icon: "🌍", text: "Make every meal matter" },
      ],
    };

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
.lg-page{position:relative;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:30px 16px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414}
.lg-page *{box-sizing:border-box}
.lg-orb{position:fixed;border-radius:50%;filter:blur(80px);pointer-events:none}
.lg-grain{position:fixed;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}

.lg-layout{position:relative;z-index:2;width:100%;max-width:1040px;display:grid;grid-template-columns:1fr 450px;gap:56px;align-items:center}

.lg-story{padding:20px 0}
.lg-brand{display:flex;align-items:center;gap:12px;margin-bottom:54px}
.lg-logo{width:50px;height:50px;border-radius:16px;display:grid;place-items:center;
  box-shadow:0 10px 30px -8px rgba(0,0,0,0.5)}
.lg-brand b{display:block;font-size:21px;font-weight:800}
.lg-brand small{display:block;margin-top:3px;font-size:10px;letter-spacing:.16em;color:#a3a3a3}
.lg-eyebrow{font-size:11px;font-weight:800;letter-spacing:.16em;color:#4ade80}
.lg-story h1{max-width:540px;margin:16px 0;font-size:clamp(40px,5vw,62px);line-height:1.05;font-weight:800;letter-spacing:-.03em}
.lg-story h1 span{color:#4ade80}
.lg-story p{max-width:440px;margin:0;color:#a3a3a3;font-size:15px;line-height:1.8}
.lg-points{display:grid;gap:14px;margin-top:34px}
.lg-point{display:flex;align-items:center;gap:13px;font-size:14px;color:#d4d4d4}
.lg-point i{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;font-style:normal;font-size:18px;
  background:#141414;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}

.lg-card,.lg-modal{position:relative;border-radius:30px;background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.lg-card,.lg-modal{background:#141414}}
.lg-card::before,.lg-modal::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.lg-card{padding:clamp(24px,5vw,38px)}

.lg-pill{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.12em;
  text-transform:uppercase;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.lg-pill i{width:7px;height:7px;border-radius:50%;background:#16a34a;box-shadow:0 0 10px rgba(34,197,94,0.24)}
.lg-card h2{margin:18px 0 6px;font-size:30px;font-weight:800;letter-spacing:-.02em}
.lg-muted{margin:0 0 24px;color:#a3a3a3;font-size:13px;line-height:1.7}
.lg-label{display:block;margin:0 0 8px;font-size:13px;font-weight:700;color:#d4d4d4}

/* Logo on the card: phones, where the side panel is hidden */
.lg-card-brand{display:none;align-items:center;gap:11px;margin-bottom:20px}
.lg-card-brand b{display:block;font-size:17px;font-weight:800}
.lg-card-brand small{display:block;margin-top:2px;font-size:9px;letter-spacing:.16em;color:#a3a3a3}

.lg-field{margin-bottom:16px}
.lg-wrap{position:relative}
.lg-input{display:block;width:100%;padding:14px;border-radius:14px;font:14px 'DM Sans',system-ui,sans-serif;color:#f5f5f5;outline:none;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.lg-input::placeholder{color:#737373}
.lg-input:hover{border-color:#262626}
.lg-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.lg-input:-webkit-autofill{-webkit-text-fill-color:#f5f5f5;-webkit-box-shadow:0 0 0 40px rgba(0,0,0,0.40) inset;caret-color:#f5f5f5}
.lg-input.pw{padding-right:66px}
.lg-show{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;border-radius:8px;padding:6px 8px;background:none;color:#4ade80;
  font:800 12px 'DM Sans',sans-serif;cursor:pointer}
.lg-show:hover{background:#141414}
.lg-show:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.14)}
.lg-forgot{display:flex;justify-content:flex-end;margin:-4px 0 18px}
.lg-link{border:0;padding:2px 0;background:none;color:#4ade80;font:800 13px 'DM Sans',sans-serif;cursor:pointer}
.lg-link:hover{text-decoration:underline}
.lg-link:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.14);border-radius:6px}

.lg-btn{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:0;border-radius:14px;
  padding:15px;font:800 15px 'DM Sans',sans-serif;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.lg-btn:active:not(:disabled){transform:scale(.98)}
.lg-btn:disabled{opacity:.55;cursor:not-allowed}
.lg-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.16)}
.lg-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.lg-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.lg-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.lg-primary:hover:not(:disabled)::after{transform:translateX(120%)}
.lg-ghost{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.lg-ghost:hover:not(:disabled){background:#222222}
.lg-google b{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#141414;color:#38bdf8;font:800 14px Arial}

.lg-divider{display:flex;align-items:center;gap:12px;margin:22px 0;font-size:11px;font-weight:700;letter-spacing:.1em;color:#737373}
.lg-divider::before,.lg-divider::after{content:"";flex:1;height:1px;background:#1a1a1a}
.lg-foot{margin:22px 0 0;text-align:center;font-size:13px;color:#a3a3a3}
.lg-foot button{margin-left:6px}

.lg-msg{display:flex;gap:10px;align-items:flex-start;margin-bottom:16px;padding:13px 15px;border-radius:14px;font-size:13px;line-height:1.6;border:1px solid}
.lg-msg svg{flex-shrink:0;margin-top:2px}
.lg-msg.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}
.lg-msg.success{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}

.lg-overlay{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);
  -webkit-backdrop-filter:none;backdrop-filter:none}
.lg-modal{width:100%;max-width:440px;max-height:92vh;overflow-y:auto;padding:28px;border-radius:26px;background:rgba(0,0,0,.65)}
.lg-modal h3{margin:16px 0 8px;font-size:24px;font-weight:800;letter-spacing:-.01em}
.lg-modal .lead{margin:0 0 20px;color:#a3a3a3;font-size:13px;line-height:1.7}
.lg-steps{display:flex;gap:6px;margin-top:18px}
.lg-steps span{flex:1;height:4px;border-radius:4px;background:#1a1a1a;overflow:hidden}
.lg-steps i{display:block;height:100%;border-radius:4px;background:#16a34a}
.lg-actions{display:flex;gap:10px;margin-top:18px}
.lg-actions .lg-btn{flex:1}
.lg-otp{letter-spacing:.5em;text-align:center;font-size:20px;font-weight:800}

@media(max-width:860px){.lg-layout{max-width:470px;grid-template-columns:1fr;gap:20px}.lg-story{display:none}.lg-card-brand{display:flex}}
@media(max-width:480px){.lg-page{padding:18px 12px}}
`;

function Spinner() {
  return (
    <motion.span
      aria-hidden
      animate={{ rotate: 360 }}
      transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
      style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid currentColor", borderTopColor: "transparent", display: "inline-block" }}
    />
  );
}

function Message({ type, children, reduceMotion }) {
  const isError = type === "error";

  return (
    <motion.div
      className={`lg-msg ${type}`}
      role={isError ? "alert" : "status"}
      initial={{ opacity: 0, y: -8 }}
      animate={isError && !reduceMotion ? { opacity: 1, y: 0, x: [0, -7, 7, -4, 4, 0] } : { opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.4 }}
    >
      {isError ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <motion.path d="m8 12.5 3 3 5-6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.15 }} />
        </svg>
      )}
      <span>{children}</span>
    </motion.div>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetLoading, setResetLoading] = useState(false);

  const [resetForm, setResetForm] = useState({
    email: "",
    otp: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (localStorage.getItem("token")) {
      navigate("/afterlogin", { replace: true });
    }
  }, [navigate]);

  // Where to go after signing in: only same-app paths, never external URLs.
  const nextPath = (() => {
    const next = searchParams.get("next") || "";
    return next.startsWith("/afterlogin") ? next : "/afterlogin";
  })();

  useEffect(() => {
    if (searchParams.get("expired")) {
      setError("Your session expired. Please sign in again.");
    }
  }, [searchParams]);

  // Signed out for being in the wrong app (hooks/ProtectedRoute.jsx).
  useEffect(() => {
    if (!searchParams.get("wrong_app")) return;
    setError(WRONG_APP_MESSAGE);
    const updatedParams = new URLSearchParams(searchParams);
    updatedParams.delete("wrong_app");
    setSearchParams(updatedParams, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const googleError = searchParams.get("google_error");

    if (googleError) {
      setError(
        GOOGLE_ERRORS[googleError] ||
          "Unable to sign in with Google. Please try again."
      );

      const updatedParams = new URLSearchParams(searchParams);
      updatedParams.delete("google_error");

      setSearchParams(updatedParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  // NORMAL LOGIN
  const handleLogin = async (event) => {
    event.preventDefault();

    if (loading) return;

    const email = form.email.trim().toLowerCase();

    if (!email || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${BASE_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password: form.password,
          user_type: ACCOUNT_TYPE,
        }),
      });

      const data = await response.json();

      if (data.status === "login_success") {
        if (!data.token || !data.user) {
          throw new Error("The server returned an incomplete login response.");
        }

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        navigate(nextPath, { replace: true });
        return;
      }

      if (data.status === "otp_required") {
        localStorage.setItem("verifyEmail", email);
        navigate("/verify-otp");
        return;
      }

      if (data.status === "account_type_mismatch") {
        setError(WRONG_APP_MESSAGE);
        return;
      }

      setError(
        data.message ||
          (data.status === "account_inactive"
            ? "Your account is inactive."
            : "Invalid email or password.")
      );
    } catch (err) {
      console.error("Login error:", err);
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE LOGIN
  const continueWithGoogle = async () => {
    setError("");
    setSuccess("");
    setGoogleLoading(true);

    const authUrl = `${BASE_URL}/auth/google?user_type=${ACCOUNT_TYPE}`;

    if (!isNativeApp) {
      window.location.assign(authUrl);
      return;
    }

    // Android app: Google sign-in runs in a browser tab (see lib/native.js).
    try {
      await openGoogleSignIn(authUrl, () => setGoogleLoading(false));
    } catch (err) {
      console.error("Google sign-in error:", err);
      setGoogleLoading(false);
      setError("Could not open Google sign-in. Please try again.");
    }
  };

  // OPEN FORGOT PASSWORD
  const openForgotPassword = () => {
    setResetForm({
      email: form.email.trim().toLowerCase(),
      otp: "",
      newPassword: "",
      confirmPassword: "",
    });

    setResetStep(1);
    setError("");
    setSuccess("");
    setForgotOpen(true);
  };

  // REQUEST RESET OTP
  const requestResetOtp = async (event) => {
    event.preventDefault();

    if (resetLoading) return;

    const email = resetForm.email.trim().toLowerCase();

    if (!email) {
      setError("Please enter your registered email.");
      return;
    }

    setResetLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${BASE_URL}/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to request password reset.");
      }

      setResetStep(2);

      setSuccess(
        data.message ||
          "If an eligible account exists, a verification code will be sent."
      );
    } catch (err) {
      console.error("Forgot password error:", err);
      setError(err.message || "Unable to send the verification code.");
    } finally {
      setResetLoading(false);
    }
  };

  // SUBMIT NEW PASSWORD
  const submitNewPassword = async (event) => {
    event.preventDefault();

    if (resetLoading) return;

    if (!/^\d{6}$/.test(resetForm.otp.trim())) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    if (resetForm.newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (resetForm.newPassword.length > 128) {
      setError("Password cannot exceed 128 characters.");
      return;
    }

    if (resetForm.newPassword !== resetForm.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setResetLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${BASE_URL}/reset-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: resetForm.email.trim().toLowerCase(),
          otp: resetForm.otp.trim(),
          newPassword: resetForm.newPassword,
        }),
      });

      const data = await response.json();

      // Your backend returns status: "success".
      if (!response.ok || data.status !== "success") {
        throw new Error(data.message || "Unable to reset your password.");
      }

      setResetStep(3);
      setSuccess("Your password has been updated successfully.");
    } catch (err) {
      console.error("Reset password error:", err);
      setError(err.message || "Unable to reset your password.");
    } finally {
      setResetLoading(false);
    }
  };

  const closeForgotPassword = () => {
    setForgotOpen(false);
    setError("");
    setSuccess("");
  };

  // Close the reset window with the Esc key
  useEffect(() => {
    if (!forgotOpen) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") {
        setForgotOpen(false);
        setError("");
        setSuccess("");
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [forgotOpen]);

  // ------------------------------------------
  // UI helpers
  // ------------------------------------------
  const busy = loading || googleLoading;

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const rise = (i, y = 16) => ({
    initial: reduceMotion ? false : { opacity: 0, y },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, delay: 0.12 + i * 0.08, ease: [0.22, 1, 0.36, 1] },
  });

  const stepSlide = {
    initial: reduceMotion ? false : { opacity: 0, x: 24 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -24 },
    transition: { duration: 0.25 },
  };

  return (
    <>
      <style>{CSS}</style>

      {/* Loading screen (same spinner used across the app) */}
      <AnimatePresence>
        {busy && (
          <motion.div
            key="loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ position: "relative", zIndex: 300 }}
          >
            <PageLoader full label={googleLoading ? "Redirecting to Google…" : "Signing you in…"} />
          </motion.div>
        )}
      </AnimatePresence>

      <main className="lg-page">
        <motion.div className="lg-orb" style={{ width: 480, height: 480, top: "-10%", left: "-10%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
        <motion.div className="lg-orb" style={{ width: 540, height: 540, bottom: "-18%", right: "-12%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
        <motion.div className="lg-orb" style={{ width: 300, height: 300, top: "45%", right: "30%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
        <div className="lg-grain" />

        <div className="lg-layout">
          {/* STORY */}
          <section className="lg-story">
            <motion.div className="lg-brand" {...rise(0)}>
              <motion.div
                className="lg-logo"
                animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              >
                <BrandMark size={50} radius={16} />
              </motion.div>
              <div>
                <b>{APP_NAME}</b>
                <small>{APP_TAGLINE}</small>
              </div>
            </motion.div>

            <motion.div {...rise(1)}>
              <div className="lg-eyebrow">{STORY.eyebrow}</div>
              <h1>
                {STORY.title}
                <br />
                <span>{STORY.accent}</span>
              </h1>
              <p>{STORY.text}</p>
            </motion.div>

            <div className="lg-points">
              {STORY.points.map((point, i) => (
                <motion.div key={point.text} className="lg-point" {...rise(3 + i, 0)} initial={reduceMotion ? false : { opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }}>
                  <i>{point.icon}</i>
                  {point.text}
                </motion.div>
              ))}
            </div>
          </section>

          {/* CARD */}
          <motion.section
            className="lg-card"
            initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="lg-card-brand">
              <BrandMark size={40} radius={12} />
              <div>
                <b>{APP_NAME}</b>
                <small>{APP_TAGLINE}</small>
              </div>
            </div>

            <div className="lg-pill">
              <i /> Welcome back
            </div>

            <h2>Sign in to {APP_NAME}</h2>
            <p className="lg-muted">
              {IS_RIDER_APP
                ? "Ready to ride? Sign in with your approved rider account."
                : "Continue your journey. A little help can make a big difference."}
            </p>

            <AnimatePresence mode="wait">
              {!forgotOpen && error && (
                <Message key={`e-${error}`} type="error" reduceMotion={reduceMotion}>{error}</Message>
              )}
              {!forgotOpen && !error && success && (
                <Message key={`s-${success}`} type="success" reduceMotion={reduceMotion}>{success}</Message>
              )}
            </AnimatePresence>

            <form onSubmit={handleLogin}>
              <div className="lg-field">
                <label className="lg-label" htmlFor="login-email">Email address</label>
                <input
                  id="login-email"
                  className="lg-input"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="lg-field">
                <label className="lg-label" htmlFor="login-password">Password</label>
                <div className="lg-wrap">
                  <input
                    id="login-password"
                    className="lg-input pw"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="lg-show"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div className="lg-forgot">
                <button type="button" className="lg-link" onClick={openForgotPassword}>
                  Forgot password?
                </button>
              </div>

              <button className="lg-btn lg-primary" type="submit" disabled={busy}>
                {loading ? "Signing you in…" : "Sign in →"}
              </button>
            </form>

            <div className="lg-divider">OR CONTINUE WITH</div>

            <button type="button" className="lg-btn lg-ghost lg-google" onClick={continueWithGoogle} disabled={busy}>
              <b>G</b> Continue with Google
            </button>

            {IS_RIDER_APP ? (
              <div className="lg-foot">
                Not a rider yet?
                <button type="button" className="lg-link" onClick={() => navigate("/become-rider")}>
                  Apply to ride
                </button>
              </div>
            ) : (
              <div className="lg-foot">
                Don't have an account?
                <button type="button" className="lg-link" onClick={() => navigate("/signup")}>
                  Create account
                </button>
              </div>
            )}
          </motion.section>
        </div>

        {/* FORGOT PASSWORD */}
        <AnimatePresence>
          {forgotOpen && (
            <motion.div
              className="lg-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeForgotPassword();
              }}
            >
              <motion.section
                className="lg-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="forgot-title"
                initial={reduceMotion ? false : { opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ type: "spring", damping: 26, stiffness: 320 }}
              >
                <div className="lg-pill">
                  <i /> Account recovery
                </div>

                <div className="lg-steps" aria-hidden>
                  {[1, 2, 3].map((step) => (
                    <span key={step}>
                      <motion.i
                        initial={false}
                        animate={{ width: resetStep >= step ? "100%" : "0%" }}
                        transition={{ duration: reduceMotion ? 0 : 0.4 }}
                      />
                    </span>
                  ))}
                </div>

                <h3 id="forgot-title">
                  {resetStep === 3 ? "Password updated!" : "Reset your password"}
                </h3>

                <p className="lead">
                  {resetStep === 1 &&
                    "Enter your registered email. If an eligible account exists, we'll send a verification code."}
                  {resetStep === 2 &&
                    "Enter the code sent to your email and choose a new password."}
                  {resetStep === 3 &&
                    "Your password has been changed. You can now sign in."}
                </p>

                <AnimatePresence mode="wait">
                  {error && (
                    <Message key={`me-${error}`} type="error" reduceMotion={reduceMotion}>{error}</Message>
                  )}
                  {!error && success && (
                    <Message key={`ms-${success}`} type="success" reduceMotion={reduceMotion}>{success}</Message>
                  )}
                </AnimatePresence>

                <AnimatePresence mode="wait" initial={false}>
                  {resetStep === 1 && (
                    <motion.form key="step1" onSubmit={requestResetOtp} {...stepSlide}>
                      <label className="lg-label" htmlFor="reset-email">Registered email</label>
                      <input
                        id="reset-email"
                        className="lg-input"
                        type="email"
                        required
                        value={resetForm.email}
                        onChange={(e) => {
                          setResetForm((p) => ({ ...p, email: e.target.value }));
                          setError("");
                        }}
                        placeholder="you@example.com"
                      />

                      <div className="lg-actions">
                        <button type="button" className="lg-btn lg-ghost" onClick={closeForgotPassword}>
                          Cancel
                        </button>
                        <button className="lg-btn lg-primary" type="submit" disabled={resetLoading}>
                          {resetLoading ? (<><Spinner /> Sending…</>) : "Send code"}
                        </button>
                      </div>
                    </motion.form>
                  )}

                  {resetStep === 2 && (
                    <motion.form key="step2" onSubmit={submitNewPassword} {...stepSlide}>
                      <div className="lg-field">
                        <label className="lg-label" htmlFor="reset-otp">6-digit verification code</label>
                        <input
                          id="reset-otp"
                          className="lg-input lg-otp"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          required
                          value={resetForm.otp}
                          onChange={(e) =>
                            setResetForm((p) => ({ ...p, otp: e.target.value.replace(/\D/g, "") }))
                          }
                          placeholder="······"
                        />
                      </div>

                      <div className="lg-field">
                        <label className="lg-label" htmlFor="new-password">New password</label>
                        <input
                          id="new-password"
                          className="lg-input"
                          type="password"
                          minLength={8}
                          maxLength={128}
                          autoComplete="new-password"
                          required
                          value={resetForm.newPassword}
                          onChange={(e) => setResetForm((p) => ({ ...p, newPassword: e.target.value }))}
                          placeholder="At least 8 characters"
                        />
                      </div>

                      <div className="lg-field">
                        <label className="lg-label" htmlFor="confirm-new-password">Confirm password</label>
                        <input
                          id="confirm-new-password"
                          className="lg-input"
                          type="password"
                          minLength={8}
                          maxLength={128}
                          autoComplete="new-password"
                          required
                          value={resetForm.confirmPassword}
                          onChange={(e) => setResetForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                          placeholder="Re-enter password"
                        />
                      </div>

                      <div className="lg-actions">
                        <button
                          type="button"
                          className="lg-btn lg-ghost"
                          onClick={() => {
                            setResetStep(1);
                            setError("");
                            setSuccess("");
                          }}
                        >
                          Back
                        </button>
                        <button className="lg-btn lg-primary" type="submit" disabled={resetLoading}>
                          {resetLoading ? (<><Spinner /> Updating…</>) : "Update password"}
                        </button>
                      </div>
                    </motion.form>
                  )}

                  {resetStep === 3 && (
                    <motion.div key="step3" {...stepSlide}>
                      <button
                        type="button"
                        className="lg-btn lg-primary"
                        onClick={() => {
                          setForgotOpen(false);
                          setForm((p) => ({ ...p, email: resetForm.email, password: "" }));
                          setError("");
                          setSuccess("");
                        }}
                      >
                        Back to sign in
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}