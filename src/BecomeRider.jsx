import { BASE_URL } from "./api";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import BrandMark from "./components/BrandMark";
import { IS_RIDER_APP } from "./lib/variant";

const API_BASE_URL = BASE_URL;

// ==========================================
// STYLES (self-contained, no Tailwind needed)
// ==========================================
const CSS = `
.br-page{position:relative;min-height:100vh;padding:32px 16px;display:grid;place-items:center;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;
  background:#141414}
.br-orb{position:absolute;border-radius:50%;filter:blur(70px);pointer-events:none}
.br-grain{position:absolute;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}

.br-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0),inset 0 0 0 1px rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.br-glass{background:#141414}}

.br-card{position:relative;z-index:2;width:100%;max-width:560px;border-radius:28px;padding:clamp(24px,5vw,42px)}
.br-card::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;
  background:#141414}

.br-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin-bottom:22px;
  box-shadow:0 10px 30px -8px rgba(0,0,0,0.5)}
.br-back{display:inline-flex;align-items:center;gap:6px;margin:0 0 18px;padding:6px 2px;border:0;background:none;color:#a3a3a3;
  font:700 13px 'DM Sans',system-ui,sans-serif;cursor:pointer}
.br-back:hover{color:#f5f5f5}
.br-back:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.14);border-radius:6px}
.br-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.br-title{font-size:clamp(28px,5vw,38px);line-height:1.12;margin:0 0 12px;font-weight:800;letter-spacing:-.02em}
.br-sub{color:#a3a3a3;font-size:14px;line-height:1.7;margin:0 0 26px}

.br-steps{display:flex;align-items:flex-start;margin:0 0 26px;padding:0;list-style:none}
.br-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.br-step:not(:last-child)::after{content:"";position:absolute;top:13px;left:calc(50% + 17px);right:calc(-50% + 17px);height:2px;border-radius:2px;
  background:#1a1a1a}
.br-step.done:not(:last-child)::after{background:#16a34a}
.br-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;
  background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.br-step.done .br-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.br-step span.l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.br-step.done span.l{color:#f5f5f5}

.br-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}
.br-label{display:block;font-size:13px;font-weight:700;color:#d4d4d4}
.br-field{position:relative;margin-top:8px}
.br-field svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#737373;transition:color .25s;pointer-events:none}
.br-field:focus-within svg{color:#4ade80}
.br-input{width:100%;box-sizing:border-box;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s;font-family:inherit}
.br-input::placeholder{color:#737373}
.br-input:hover{border-color:#262626}
.br-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.br-input:-webkit-autofill{-webkit-text-fill-color:#f5f5f5;-webkit-box-shadow:0 0 0 40px rgba(0,0,0,0.40) inset;caret-color:#f5f5f5}
.br-hint{display:block;font-size:12px;font-weight:400;color:#a3a3a3;margin-top:7px}

.br-photo{margin-top:20px;padding:16px;border-radius:20px;background:#141414;border:1px solid #262626;
  box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.br-photo-row{display:flex;align-items:center;gap:16px}
.br-ring{position:relative;width:84px;height:84px;flex-shrink:0;border-radius:50%;padding:3px;display:grid;place-items:center;
  background:conic-gradient(from 0deg,#16a34a,#16a34a,#0d9488,#16a34a)}
.br-ring.idle{background:#222222}
.br-ring .in{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#141414;font-size:28px}
.br-ring img{width:100%;height:100%;object-fit:cover;display:block}

.br-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:13px 16px;font-size:14px;font-weight:800;font-family:inherit;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.br-btn:active:not(:disabled){transform:scale(.98)}
.br-btn:disabled{cursor:not-allowed;opacity:.55}
.br-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.br-btn-primary{width:100%;padding:16px;color:#ffffff;background:#16a34a;
  box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.br-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.br-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);
  background:none;transition:transform .8s}
.br-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}
.br-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.br-btn-glass:hover:not(:disabled){background:#222222}
.br-btn-glass.ok{color:#4ade80;border-color:rgba(34,197,94,.35);background:rgba(34,197,94,.10)}
.br-btn-sm{padding:10px 14px;font-size:13px;margin-top:10px}

.br-msg{margin-top:16px;padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.6;border:1px solid;
  -webkit-backdrop-filter:none;backdrop-filter:none}
.br-msg.success{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.br-msg.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}
.br-msg.info{color:#2dd4bf;background:rgba(20,184,166,.12);border-color:rgba(20,184,166,.35)}
.br-legal{margin:22px 0 0;color:#737373;font-size:12px;text-align:center;line-height:1.6}

.br-success{text-align:center;padding:10px 0 4px}
.br-success svg{display:block;margin:0 auto 18px}

.br-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);
  -webkit-backdrop-filter:none;backdrop-filter:none}
.br-modal{width:100%;max-width:520px;border-radius:26px;padding:20px;background:rgba(0,0,0,.65)}
.br-x{width:42px;height:42px;flex-shrink:0;border-radius:12px;font-size:22px;color:#f5f5f5;cursor:pointer;
  background:#1a1a1a;border:1px solid #262626;transition:background .2s}
.br-x:hover:not(:disabled){background:#222222}
.br-view{position:relative;overflow:hidden;border-radius:18px;background:#141414;aspect-ratio:4/3;display:grid;place-items:center;
  border:1px solid #262626}
.br-oval{position:absolute;left:50%;top:50%;width:46%;height:78%;transform:translate(-50%,-50%);border-radius:50%;
  border:2px dashed #3a3a3a;box-shadow:0 0 0 999px rgba(0,0,0,0.34);pointer-events:none}
.br-corner{position:absolute;width:26px;height:26px;border:3px solid #16a34a;pointer-events:none;border-radius:4px}
.br-corner.tl{top:12px;left:12px;border-right:0;border-bottom:0}.br-corner.tr{top:12px;right:12px;border-left:0;border-bottom:0}
.br-corner.bl{bottom:12px;left:12px;border-right:0;border-top:0}.br-corner.br{bottom:12px;right:12px;border-left:0;border-top:0}
.br-scan{position:absolute;left:12%;right:12%;height:2px;border-radius:2px;pointer-events:none;
  background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.br-cam-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.br-cam-actions .br-btn{flex:1;min-width:130px}
.br-err{margin:12px 0 0;color:#f87171;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35);border-radius:12px;padding:11px;font-size:13px;line-height:1.5}
`;

// ==========================================
// ICONS
// ==========================================
const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const UserIcon = () => (<Icon><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></Icon>);
const MailIcon = () => (<Icon><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3 7 9 6 9-6" /></Icon>);
const PhoneIcon = () => (<Icon><rect x="7" y="2" width="10" height="20" rx="3" /><path d="M11 18h2" /></Icon>);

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

// ==========================================
// PAGE
// ==========================================
export default function BecomeRider() {
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
  });
  const [emailEligible, setEmailEligible] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [success, setSuccess] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedPhoto, setCapturedPhoto] = useState("");
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [flash, setFlash] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const photoBlobRef = useRef(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = IS_RIDER_APP ? "Become a Rider | DWJD Rider" : "Become a Rider | DWJD";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));

    if (name === "email") {
      setEmailEligible(false);
      setMessage("");
    }
  };

  const verifyEmail = async (event) => {
    event.preventDefault();
    setMessage("");

    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()) {
      setMessageType("error");
      setMessage("Enter your first name, last name, and email first.");
      return;
    }

    setCheckingEmail(true);
    try {
      const response = await fetch(`${API_BASE_URL}/rider/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email.trim() }),
      });
      const data = await response.json();

      if (!response.ok || data.status !== "email_eligible") {
        setEmailEligible(false);
        setMessageType("error");
        setMessage(data.message || "This email cannot be used for a rider request.");
        return;
      }

      setEmailEligible(true);
      setMessageType("success");
      setMessage("Email is eligible. Enter your mobile number to continue.");
    } catch (error) {
      setMessageType("error");
      setMessage("We couldn't check your email. Please try again.");
    } finally {
      setCheckingEmail(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const openCamera = () => {
    setCameraError("");
    setCapturedPhoto("");
    photoBlobRef.current = null;
    setCameraOpen(true);
  };

  const closeCamera = () => {
    setCameraOpen(false);
    stopCamera();
  };

  useEffect(() => {
    let cancelled = false;
    const startCamera = async () => {
      if (!cameraOpen || capturedPhoto) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Live camera is not available in this browser. Use HTTPS and a supported browser.");
        return;
      }
      try {
        // Prefer the FRONT/selfie camera on mobile devices.
        // Use a modest resolution to keep the JSON/Base64 request small.
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { exact: "user" },
              width: { ideal: 640, max: 640 },
              height: { ideal: 640, max: 640 },
            },
          });
        } catch (frontCameraError) {
          // Some browsers don't support exact facingMode; retry with a preference.
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: "user",
              width: { ideal: 640, max: 640 },
              height: { ideal: 640, max: 640 },
            },
          });
        }
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (error) {
        setCameraError(
          error.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in your browser settings and try again."
            : "Unable to open the camera. Check that your camera is connected and not being used by another app."
        );
      }
    };
    startCamera();
    return () => {
      cancelled = true;
    };
  }, [cameraOpen, capturedPhoto]);

  useEffect(() => () => stopCamera(), []);

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) {
      setCameraError("The camera is still starting. Please try again in a moment.");
      return;
    }
    // Keep the captured image small enough for a Base64 JSON API payload.
    const maxSide = 640;
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Could not capture the photo. Please try again.");
          return;
        }

        photoBlobRef.current = blob;

        const reader = new FileReader();
        reader.onloadend = () => {
          setCapturedPhoto(reader.result);
          setCameraError("");
          stopCamera();
        };
        reader.readAsDataURL(blob);
      },
      "image/jpeg",
      0.55
    );
  };

  const retakePhoto = async () => {
    setCapturedPhoto("");
    setProfileImageUrl("");
    photoBlobRef.current = null;
    setCameraError("");
  };

  // Confirm the camera photo locally. The photo is sent together with the
  // rider's details when the existing /rider/request-account endpoint is called.
  const confirmPhoto = async () => {
    if (!photoBlobRef.current || !capturedPhoto) {
      setCameraError("Capture a photo before confirming.");
      return;
    }

    setUploadingPhoto(true);
    setCameraError("");
    try {
      setProfileImageUrl(capturedPhoto);
      setCameraOpen(false);
      stopCamera();
      setMessageType("success");
      setMessage("Photo confirmed. Submit your rider request to save it.");
    } catch (error) {
      setCameraError(error.message || "Could not confirm this photo. Please try again.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const submitRequest = async (event) => {
    event.preventDefault();
    setMessage("");

    if (!emailEligible) {
      setMessageType("error");
      setMessage("Please verify your email eligibility first.");
      return;
    }

    if (!profileImageUrl) {
      setMessageType("error");
      setMessage("Please open the camera, capture your profile photo, and confirm it before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/rider/request-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          // Captured JPEG data URL; backend uploads it to Google Drive.
          profile_image_data: profileImageUrl,
        }),
      });
      const responseText = await response.text();
      let data = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        data = {};
      }

      if (!response.ok || data.status !== "request_submitted") {
        setMessageType("error");
        if (response.status === 413 || /Payload Too Large/i.test(responseText)) {
          setMessage("The photo request is still too large. The backend JSON limit must be increased and the backend redeployed.");
        } else {
          setMessage(data.message || "We couldn't submit your request. Please try again.");
        }
        return;
      }

      setSuccess(true);
      setMessageType("success");
      setMessage(
        "Your request was submitted successfully. Our Customer Support team will review it within 24 hours."
      );
    } catch (error) {
      setMessageType("error");
      setMessage("A network error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ------------------------------------------
  // Progress steps
  // ------------------------------------------
  const steps = [
    { label: "Details", done: Boolean(form.first_name.trim() && form.last_name.trim()) },
    { label: "Email", done: emailEligible },
    { label: "Photo", done: Boolean(profileImageUrl) },
    { label: "Phone", done: emailEligible && Boolean(form.phone.trim()) },
  ];

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.12 + i * 0.07 },
  });

  return (
    <main className="br-page">
      <style>{CSS}</style>

      {/* Ambient background */}
      <motion.div className="br-orb" style={{ width: 460, height: 460, top: "-12%", left: "-10%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
      <motion.div className="br-orb" style={{ width: 520, height: 520, bottom: "-18%", right: "-12%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
      <motion.div className="br-orb" style={{ width: 300, height: 300, top: "40%", right: "20%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
      <div className="br-grain" />

      <motion.section
        className="br-glass br-card"
        initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <button type="button" className="br-back" onClick={() => navigate(IS_RIDER_APP ? "/login" : "/")}>
          {IS_RIDER_APP ? "← Back to sign in" : "← Back to home"}
        </button>

        <motion.div
          className="br-badge"
          animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        >
          <BrandMark size={56} radius={18} />
        </motion.div>

        <p className="br-eyebrow">DWJD Rider Community</p>
        <h1 className="br-title">Become a Rider</h1>
        <p className="br-sub">
          Share your details to request a rider account. Our Customer Support team will review your
          request within 24 hours.
        </p>

        <AnimatePresence mode="wait">
          {success ? (
            <motion.div
              key="success"
              role="status"
              className="br-success"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
            >
              <div style={{ position: "relative", width: 96, height: 96, margin: "0 auto 18px" }}>
                {!reduceMotion && (
                  <motion.span
                    aria-hidden
                    style={{ position: "absolute", inset: 0, borderRadius: "50%", border: "2px solid #16a34a" }}
                    initial={{ scale: 0.8, opacity: 0.8 }}
                    animate={{ scale: 1.7, opacity: 0 }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                  />
                )}
                <svg viewBox="0 0 96 96" width="96" height="96" style={{ margin: 0 }} aria-hidden>
                  <motion.circle
                    cx="48" cy="48" r="42" fill="#15803d" stroke="#15803d" strokeWidth="3"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7 }}
                  />
                  <motion.path
                    d="M30 49l13 13 24-27" fill="none" stroke="#15803d" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.55 }}
                  />
                </svg>
              </div>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Request submitted</h2>
              <p style={{ margin: "10px 0 0", color: "#d4d4d4", lineHeight: 1.7, fontSize: 14 }}>{message}</p>
              <p style={{ margin: "12px 0 0", color: "#a3a3a3", fontSize: 13, lineHeight: 1.6 }}>
                {IS_RIDER_APP
                  ? "When you're approved we'll email you how to sign in. Then sign in here."
                  : "When you're approved we'll email you a link to install the DWJD Rider app and your sign-in details."}
              </p>
              <button
                type="button"
                className="br-btn br-btn-primary"
                style={{ marginTop: 20 }}
                onClick={() => navigate(IS_RIDER_APP ? "/login" : "/", { replace: true })}
              >
                {IS_RIDER_APP ? "Back to sign in" : "Back to home"}
              </button>
            </motion.div>
          ) : (
            <motion.form key="form" onSubmit={submitRequest} exit={{ opacity: 0 }}>
              {/* Progress */}
              <motion.ol className="br-steps" aria-label="Progress" {...item(0)}>
                {steps.map((step, i) => (
                  <li key={step.label} className={`br-step ${step.done ? "done" : ""}`}>
                    <span className="br-dot">
                      {step.done ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="l">{step.label}</span>
                  </li>
                ))}
              </motion.ol>

              <motion.div className="br-grid" {...item(1)}>
                <label className="br-label">
                  First name
                  <div className="br-field">
                    <UserIcon />
                    <input className="br-input" name="first_name" autoComplete="given-name" value={form.first_name} onChange={updateField} required maxLength={80} placeholder="Enter first name" />
                  </div>
                </label>
                <label className="br-label">
                  Last name
                  <div className="br-field">
                    <UserIcon />
                    <input className="br-input" name="last_name" autoComplete="family-name" value={form.last_name} onChange={updateField} required maxLength={80} placeholder="Enter last name" />
                  </div>
                </label>
              </motion.div>

              <motion.label className="br-label" style={{ display: "block", marginTop: 18 }} {...item(2)}>
                Email address
                <div className="br-field">
                  <MailIcon />
                  <input className="br-input" name="email" type="email" autoComplete="email" value={form.email} onChange={updateField} required maxLength={254} placeholder="you@example.com" />
                </div>
              </motion.label>

              <motion.section className="br-photo" {...item(3)}>
                <div className="br-photo-row">
                  <div className={`br-ring ${profileImageUrl ? "" : "idle"}`}>
                    {profileImageUrl && !reduceMotion && (
                      <motion.span
                        aria-hidden
                        style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "inherit" }}
                        animate={{ rotate: 360 }}
                        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
                      />
                    )}
                    <div className="in" style={{ position: "relative" }}>
                      {profileImageUrl ? (
                        <img src={profileImageUrl} alt="Confirmed rider profile" />
                      ) : capturedPhoto ? (
                        <img src={capturedPhoto} alt="Captured rider profile preview" />
                      ) : (
                        <span aria-hidden>📷</span>
                      )}
                    </div>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: "block", fontSize: 14 }}>Rider profile photo *</strong>
                    <span style={{ display: "block", color: "#a3a3a3", fontSize: 12, lineHeight: 1.5, marginTop: 4 }}>
                      {profileImageUrl
                        ? "Photo confirmed. It will be uploaded when you submit the request."
                        : "Use your live camera. Gallery uploads are not available."}
                    </span>
                    <button type="button" onClick={openCamera} className="br-btn br-btn-glass br-btn-sm">
                      {profileImageUrl ? "Retake photo" : "Open camera"}
                    </button>
                  </div>
                </div>
              </motion.section>

              <motion.div {...item(4)}>
                <button
                  type="button"
                  onClick={verifyEmail}
                  disabled={checkingEmail}
                  className={`br-btn br-btn-glass ${emailEligible ? "ok" : ""}`}
                  style={{ width: "100%", marginTop: 14 }}
                >
                  {checkingEmail ? (
                    <>
                      <Spinner /> Checking email…
                    </>
                  ) : emailEligible ? (
                    "Email eligible ✓"
                  ) : (
                    "Verify email"
                  )}
                </button>
              </motion.div>

              <AnimatePresence initial={false}>
                {emailEligible && (
                  <motion.div
                    key="phone"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.35 }}
                    style={{ overflow: "hidden" }}
                  >
                    <label className="br-label" style={{ display: "block", marginTop: 18 }}>
                      Mobile number
                      <div className="br-field">
                        <PhoneIcon />
                        <input className="br-input" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={updateField} required maxLength={20} placeholder="e.g. +91 98765 43210" />
                      </div>
                      <span className="br-hint">Include your country code if applicable.</span>
                    </label>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {message && (
                  <motion.div
                    key={message}
                    role={messageType === "error" ? "alert" : "status"}
                    className={`br-msg ${messageType}`}
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={
                      reduceMotion || messageType !== "error"
                        ? { opacity: 1, y: 0, scale: 1 }
                        : { opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] }
                    }
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                  >
                    {message}
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {emailEligible && (
                  <motion.div
                    key="submit"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{ marginTop: 22 }}
                  >
                    <button type="submit" disabled={submitting} className="br-btn br-btn-primary">
                      {submitting ? (
                        <>
                          <Spinner /> Submitting request…
                        </>
                      ) : (
                        "Request rider account →"
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.form>
          )}
        </AnimatePresence>

        <p className="br-legal">
          By submitting, you agree that DWJD Customer Support may contact you about this request.
        </p>
      </motion.section>

      {/* CAMERA MODAL */}
      <AnimatePresence>
        {cameraOpen && (
          <motion.div
            className="br-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Capture rider profile photo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(event) => {
              if (event.target === event.currentTarget && !uploadingPhoto) closeCamera();
            }}
          >
            <motion.section
              className="br-glass br-modal"
              initial={reduceMotion ? false : { opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>Rider profile photo</h2>
                  <p style={{ margin: "5px 0 0", color: "#a3a3a3", fontSize: 13 }}>
                    Center your face in the frame and use good light.
                  </p>
                </div>
                <button type="button" className="br-x" disabled={uploadingPhoto} onClick={closeCamera} aria-label="Close camera">
                  ×
                </button>
              </div>

              <div className="br-view">
                {capturedPhoto ? (
                  <img src={capturedPhoto} alt="Captured photo preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                ) : (
                  <>
                    <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    <div className="br-oval" />
                    <span className="br-corner tl" /><span className="br-corner tr" />
                    <span className="br-corner bl" /><span className="br-corner br" />
                    {!reduceMotion && (
                      <motion.div
                        className="br-scan"
                        animate={{ top: ["14%", "86%"] }}
                        transition={{ duration: 2.2, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
                      />
                    )}
                  </>
                )}

                <AnimatePresence>
                  {flash && (
                    <motion.div
                      initial={{ opacity: 0.9 }}
                      animate={{ opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      style={{ position: "absolute", inset: 0, background: "#141414", pointerEvents: "none" }}
                    />
                  )}
                </AnimatePresence>
              </div>

              <canvas ref={canvasRef} style={{ display: "none" }} />

              {cameraError && (
                <p role="alert" className="br-err">
                  {cameraError}
                </p>
              )}

              <div className="br-cam-actions">
                {!capturedPhoto ? (
                  <button type="button" onClick={capturePhoto} className="br-btn br-btn-primary" style={{ width: "auto" }}>
                    📸 Capture photo
                  </button>
                ) : (
                  <>
                    <button type="button" disabled={uploadingPhoto} onClick={retakePhoto} className="br-btn br-btn-glass">
                      Retake
                    </button>
                    <button type="button" disabled={uploadingPhoto} onClick={confirmPhoto} className="br-btn br-btn-primary" style={{ width: "auto" }}>
                      {uploadingPhoto ? "Confirming photo…" : "✓ Confirm photo"}
                    </button>
                  </>
                )}
              </div>

              <p style={{ margin: "12px 0 0", color: "#737373", fontSize: 11, lineHeight: 1.5 }}>
                Camera access requires permission and a secure HTTPS connection. No gallery picker is provided.
              </p>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}