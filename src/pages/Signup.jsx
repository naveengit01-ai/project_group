import { BASE_URL } from "../api";
import { isNativeApp, openGoogleSignIn } from "../lib/native";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { signup } from "../api";
import { PageLoader } from "../NetworkStatus";



const STRENGTH = [
  { label: "", color: "transparent" },
  { label: "Weak", color: "#f87171" },
  { label: "Fair", color: "#fbbf24" },
  { label: "Good", color: "#4ade80" },
  { label: "Strong", color: "#4ade80" },
];

function getStrength(password) {
  if (!password) return 0;
  if (password.length < 8) return 1;

  const extras = [
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  return Math.min(4, 2 + (extras >= 3 ? 2 : extras >= 1 ? 1 : 0));
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
.sg-page{position:relative;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:34px 16px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414}
.sg-page *{box-sizing:border-box}
.sg-orb{position:fixed;border-radius:50%;filter:blur(80px);pointer-events:none}
.sg-grain{position:fixed;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}

.sg-card{position:relative;z-index:2;width:100%;max-width:780px;border-radius:30px;padding:clamp(22px,5vw,42px);
  background:#141414;-webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.sg-card{background:#141414}}
.sg-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}

.sg-brand{display:flex;align-items:center;gap:12px;margin-bottom:26px}
.sg-logo{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;font-size:23px;
  background:#141414;border:1px solid #262626;
  box-shadow:0 10px 30px -8px rgba(34,197,94,0.20),inset 0 1px 0 rgba(255,255,255,0)}
.sg-brand b{display:block;font-size:20px;font-weight:800;letter-spacing:-.01em}
.sg-brand small{display:block;margin-top:3px;font-size:10px;letter-spacing:.16em;color:#a3a3a3}
.sg-eyebrow{font-size:11px;font-weight:800;letter-spacing:.16em;color:#4ade80}
.sg-h1{margin:10px 0 8px;font-size:clamp(28px,5vw,40px);line-height:1.12;font-weight:800;letter-spacing:-.02em}
.sg-h1 span{color:#4ade80}
.sg-desc{margin:0 0 24px;max-width:560px;color:#d4d4d4;font-size:14px;line-height:1.7}

.sg-photo{position:relative;display:flex;align-items:center;gap:18px;margin-bottom:24px;padding:16px;border-radius:20px;
  background:#141414;border:1.5px dashed #262626;transition:border-color .25s,background .25s}
.sg-photo.over{border-color:#16a34a;background:rgba(34,197,94,.10)}
.sg-drop-hint{position:absolute;inset:0;z-index:2;display:grid;place-items:center;border-radius:inherit;pointer-events:none;
  font-size:15px;font-weight:800;color:#4ade80;background:rgba(0,0,0,.65);-webkit-backdrop-filter:none;backdrop-filter:none}
.sg-photo-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
button.sg-file{font-family:inherit}

.sg-cam-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);
  -webkit-backdrop-filter:none;backdrop-filter:none}
.sg-cam{width:100%;max-width:520px;border-radius:26px;padding:20px;color:#f5f5f5;background:rgba(0,0,0,.65);
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
.sg-cam-x{width:42px;height:42px;flex-shrink:0;border-radius:12px;font-size:22px;color:#f5f5f5;cursor:pointer;
  background:#1a1a1a;border:1px solid #262626;transition:background .2s}
.sg-cam-x:hover{background:#222222}
.sg-view{position:relative;overflow:hidden;border-radius:18px;background:#141414;aspect-ratio:4/3;display:grid;place-items:center;
  border:1px solid #262626}
.sg-oval{position:absolute;left:50%;top:50%;width:46%;height:78%;transform:translate(-50%,-50%);border-radius:50%;
  border:2px dashed #3a3a3a;box-shadow:0 0 0 999px rgba(0,0,0,0.34);pointer-events:none}
.sg-corner{position:absolute;width:26px;height:26px;border:3px solid #16a34a;pointer-events:none;border-radius:4px}
.sg-corner.tl{top:12px;left:12px;border-right:0;border-bottom:0}.sg-corner.tr{top:12px;right:12px;border-left:0;border-bottom:0}
.sg-corner.bl{bottom:12px;left:12px;border-right:0;border-top:0}.sg-corner.br{bottom:12px;right:12px;border-left:0;border-top:0}
.sg-scan{position:absolute;left:12%;right:12%;height:2px;border-radius:2px;pointer-events:none;
  background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.sg-cam-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.sg-cam-actions .sg-btn{flex:1;min-width:130px;width:auto;margin-top:0}
.sg-cam-err{margin:12px 0 0;padding:11px 13px;border-radius:12px;font-size:13px;line-height:1.5;color:#f87171;
  background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35)}
.sg-ring{width:84px;height:84px;flex-shrink:0;border-radius:50%;padding:3px;background:#222222;transition:background .4s}
.sg-ring.has{background:conic-gradient(from 0deg,#16a34a,#16a34a,#0d9488,#16a34a)}
.sg-avatar{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#141414;color:#4ade80;font-size:26px;font-weight:800}
.sg-avatar img{width:100%;height:100%;object-fit:cover}
.sg-photo-t{font-size:14px;font-weight:800;margin-bottom:4px}
.sg-photo-h{font-size:12px;color:#a3a3a3;line-height:1.6;margin-bottom:10px}
.sg-file{display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border-radius:11px;font-size:12px;font-weight:800;cursor:pointer;color:#f5f5f5;
  background:#1a1a1a;border:1px solid #262626;transition:background .2s,transform .15s}
.sg-file:hover{background:#222222}
.sg-file:focus-within{box-shadow:0 0 0 4px rgba(22,163,74,0.075)}
.sg-file input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.sg-remove{margin-left:10px;border:0;background:none;color:#f87171;font:700 12px inherit;font-family:inherit;cursor:pointer}
.sg-remove:hover{text-decoration:underline}

.sg-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.sg-field{min-width:0}.sg-field.full{grid-column:1/-1}
.sg-field label{display:block;margin-bottom:8px;font-size:13px;font-weight:700;color:#d4d4d4}
.sg-wrap{position:relative}
.sg-input{display:block;width:100%;padding:14px;border-radius:14px;font:14px 'DM Sans',system-ui,sans-serif;color:#f5f5f5;outline:none;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.sg-input::placeholder{color:#737373}
.sg-input:hover{border-color:#262626}
.sg-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.sg-input:-webkit-autofill{-webkit-text-fill-color:#f5f5f5;-webkit-box-shadow:0 0 0 40px rgba(0,0,0,0.40) inset;caret-color:#f5f5f5}
.sg-input.pw{padding-right:66px}
.sg-show{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;border-radius:8px;padding:6px 8px;background:none;
  color:#4ade80;font:800 12px 'DM Sans',sans-serif;cursor:pointer}
.sg-show:hover{background:#141414}
.sg-show:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(34,197,94,0.14)}

.sg-meter{display:flex;align-items:center;gap:10px;margin-top:10px}
.sg-bars{display:flex;flex:1;gap:5px}
.sg-bars span{height:5px;flex:1;border-radius:4px;background:#1a1a1a;overflow:hidden}
.sg-bars span i{display:block;height:100%;width:100%;border-radius:4px;transform-origin:left}
.sg-meter em{min-width:46px;font-style:normal;font-size:12px;font-weight:700;text-align:right}
.sg-match{margin-top:9px;font-size:12px;font-weight:600}

.sg-err{display:flex;gap:10px;align-items:flex-start;margin-top:18px;padding:13px 15px;border-radius:14px;font-size:13px;line-height:1.6;
  color:#f87171;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35)}

.sg-btn{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:0;border-radius:14px;
  padding:16px;font:800 15px 'DM Sans',sans-serif;cursor:pointer;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.sg-btn:active:not(:disabled){transform:scale(.98)}
.sg-btn:disabled{opacity:.55;cursor:not-allowed}
.sg-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.16)}
.sg-submit{margin-top:22px;color:#ffffff;background:#16a34a;
  box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.sg-submit:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.sg-submit::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.sg-submit:hover:not(:disabled)::after{transform:translateX(120%)}
.sg-google{color:#f5f5f5;font-size:14px;padding:14px;background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.sg-google:hover:not(:disabled){background:#222222}
.sg-google b{display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#141414;color:#38bdf8;font:800 14px Arial}

.sg-divider{display:flex;align-items:center;gap:12px;margin:22px 0;font-size:11px;font-weight:700;letter-spacing:.1em;color:#737373}
.sg-divider::before,.sg-divider::after{content:"";flex:1;height:1px;background:#1a1a1a}
.sg-foot{margin:22px 0 0;text-align:center;font-size:13px;color:#a3a3a3}
.sg-link{margin-left:6px;border:0;background:none;color:#4ade80;font:800 13px 'DM Sans',sans-serif;cursor:pointer}
.sg-link:hover{text-decoration:underline}
.sg-secure{margin-top:18px;text-align:center;font-size:12px;color:#737373}

@media(max-width:600px){.sg-fields{grid-template-columns:1fr;gap:16px}.sg-field.full{grid-column:auto}.sg-photo{align-items:flex-start}}
`;

export default function Signup({ setEmail }) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    username: "",
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
    password: "",
    confirm_password: "",
  });

  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");

  // DRAG AND DROP + CAMERA
  const [dragOver, setDragOver] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedPhoto, setCapturedPhoto] = useState("");
  const [flash, setFlash] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const capturedBlobRef = useRef(null);

  // PROFILE IMAGE PREVIEW
  useEffect(() => {
    if (!profilePhoto) {
      setPhotoPreview("");
      return undefined;
    }

    const objectUrl = URL.createObjectURL(profilePhoto);
    setPhotoPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [profilePhoto]);

  // INPUT HANDLING
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrorMessage("");
  };

  // PROFILE IMAGE VALIDATION (shared by upload, drag and drop, and camera)
  const validatePhoto = (file) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) return "Choose a JPEG, PNG, or WEBP image.";
    if (file.size > 5 * 1024 * 1024) return "Profile image cannot exceed 5 MB.";

    return "";
  };

  // OPTION 1: UPLOAD
  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const problem = validatePhoto(file);

    if (problem) {
      setErrorMessage(problem);
      event.target.value = "";
      return;
    }

    setProfilePhoto(file);
    setErrorMessage("");
  };

  // OPTION 2: DRAG AND DROP
  const handleDrop = (event) => {
    event.preventDefault();
    setDragOver(false);

    const file = event.dataTransfer.files?.[0];

    if (!file) return;

    const problem = validatePhoto(file);

    if (problem) {
      setErrorMessage(problem);
      return;
    }

    setProfilePhoto(file);
    setErrorMessage("");
  };

  // OPTION 3: LIVE CAMERA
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
    capturedBlobRef.current = null;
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

      const size = { width: { ideal: 1024 }, height: { ideal: 1024 } };

      try {
        // Prefer the front (selfie) camera, then fall back to any camera.
        let stream;

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { exact: "user" }, ...size },
          });
        } catch {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: { facingMode: "user", ...size },
            });
          } catch {
            stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
          }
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

  // Turn the camera off when leaving the page, and close with the Esc key
  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    if (!cameraOpen) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") closeCamera();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cameraOpen]);

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || !video.videoWidth) {
      setCameraError("The camera is still starting. Please try again in a moment.");
      return;
    }

    // Keep the photo well under the 5 MB limit.
    const maxSide = 1024;
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));

    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("Could not capture the photo. Please try again.");
          return;
        }

        capturedBlobRef.current = blob;

        const reader = new FileReader();
        reader.onloadend = () => {
          setCapturedPhoto(reader.result);
          setCameraError("");
          stopCamera();
        };
        reader.readAsDataURL(blob);
      },
      "image/jpeg",
      0.85
    );
  };

  const retakePhoto = () => {
    setCapturedPhoto("");
    capturedBlobRef.current = null;
    setCameraError("");
  };

  // Turn the captured picture into a normal File, exactly like an uploaded one
  const confirmPhoto = () => {
    const blob = capturedBlobRef.current;

    if (!blob) {
      setCameraError("Capture a photo before confirming.");
      return;
    }

    const file = new File([blob], "camera-photo.jpg", { type: "image/jpeg" });
    const problem = validatePhoto(file);

    if (problem) {
      setCameraError(problem);
      return;
    }

    setProfilePhoto(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setErrorMessage("");
    closeCamera();
  };

  // REMOVE PROFILE IMAGE
  const removePhoto = () => {
    setProfilePhoto(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // SIGNUP
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setErrorMessage("");

    const username = form.username.trim();
    const firstName = form.first_name.trim();
    const lastName = form.last_name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim().toLowerCase();

    // REQUIRED FIELD VALIDATION
    if (
      !username ||
      !firstName ||
      !lastName ||
      !phone ||
      !email ||
      !form.password ||
      !form.confirm_password
    ) {
      setErrorMessage("Please fill in all required fields.");
      return;
    }

    // USERNAME VALIDATION
    if (username.length < 6) {
      setErrorMessage("Username must contain at least 6 characters.");
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setErrorMessage("Username can contain only letters, numbers and underscores.");
      return;
    }

    // EMAIL VALIDATION
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    // PHONE VALIDATION
    if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      setErrorMessage("Please enter a valid phone number.");
      return;
    }

    // PASSWORD VALIDATION
    if (form.password.length < 8) {
      setErrorMessage("Password must contain at least 8 characters.");
      return;
    }

    if (form.password.length > 128) {
      setErrorMessage("Password cannot exceed 128 characters.");
      return;
    }

    if (form.password !== form.confirm_password) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    // CREATE FORMDATA
    const formData = new FormData();

    formData.append("username", username);
    formData.append("first_name", firstName);
    formData.append("last_name", lastName);
    formData.append("phone", phone);
    formData.append("email", email);
    formData.append("password", form.password);
    formData.append("confirm_password", form.confirm_password);
    formData.append("user_type", "user");

    if (profilePhoto) {
      formData.append("profile_image", profilePhoto);
    }

    setLoading(true);

    try {
      const response = await signup(formData);

      if (
        response.status === "signup_success_otp_sent" ||
        response.status === "otp_resent"
      ) {
        if (typeof setEmail === "function") {
          setEmail(email);
        }

        localStorage.setItem("verifyEmail", email);

        navigate("/verify-otp");

        return;
      }

      const messages = {
        user_exists: "This email is already registered. Please log in.",
        missing_fields: "Please complete all required fields.",
        password_mismatch: "Passwords do not match.",
        invalid_username: "Username must contain at least 6 characters.",
        weak_password: "Password must contain at least 8 characters.",
        file_too_large: "Profile image cannot exceed 5 MB.",
        otp_email_failed: "Unable to send your verification email.",
        invalid_user_type: "Invalid account type.",
        invalid_email: "Please enter a valid email address.",
        invalid_phone: "Please enter a valid phone number.",
      };

      setErrorMessage(
        messages[response.status] ||
          response.message ||
          response.status ||
          "Unable to create your account."
      );
    } catch (error) {
      console.error("Signup error:", error);

      setErrorMessage(error.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE SIGNUP
  const continueWithGoogle = async () => {
    setErrorMessage("");
    setGoogleLoading(true);

    const authUrl = `${BASE_URL}/auth/google?user_type=user`;

    if (!isNativeApp) {
      window.location.assign(authUrl);
      return;
    }

    // Android app: Google sign-in runs in a browser tab (see lib/native.js).
    try {
      await openGoogleSignIn(authUrl, () => setGoogleLoading(false));
    } catch (err) {
      console.error("Google sign-up error:", err);
      setGoogleLoading(false);
      setErrorMessage("Could not open Google sign-in. Please try again.");
    }
  };

  // ------------------------------------------
  // UI helpers
  // ------------------------------------------
  const strength = getStrength(form.password);
  const showMatch = form.confirm_password.length > 0;
  const matches = form.password === form.confirm_password;

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay: 0.15 + i * 0.07, ease: [0.22, 1, 0.36, 1] },
  });

  const busy = loading || googleLoading;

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
            style={{ position: "relative", zIndex: 100 }}
          >
            <PageLoader
              full
              label={googleLoading ? "Redirecting to Google…" : "Creating your account…"}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <main className="sg-page">
        <motion.div className="sg-orb" style={{ width: 480, height: 480, top: "-10%", left: "-10%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
        <motion.div className="sg-orb" style={{ width: 540, height: 540, bottom: "-18%", right: "-12%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
        <motion.div className="sg-orb" style={{ width: 300, height: 300, top: "45%", right: "18%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
        <div className="sg-grain" />

        <motion.section
          className="sg-card"
          initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div className="sg-brand" {...rise(0)}>
            <motion.div
              className="sg-logo"
              animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              🌱
            </motion.div>
            <div>
              <b>DWJD</b>
              <small>DON'T WASTE · JUST DONATE</small>
            </div>
          </motion.div>

          <motion.div {...rise(1)}>
            <div className="sg-eyebrow">BECOME PART OF THE CHANGE</div>
            <h1 className="sg-h1">
              Create your <span>account.</span>
            </h1>
            <p className="sg-desc">
              Join DWJD and help connect surplus food with the people who need it. Your journey
              towards making a difference starts here.
            </p>
          </motion.div>

          <form onSubmit={handleSubmit} noValidate>
            {/* PROFILE PHOTO */}
            <motion.div
              className={`sg-photo ${dragOver ? "over" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setDragOver(false);
              }}
              onDrop={handleDrop}
              {...rise(2)}
            >
              <div className={`sg-ring ${photoPreview ? "has" : ""}`}>
                <div className="sg-avatar">
                  {photoPreview ? (
                    <img src={photoPreview} alt="Profile preview" />
                  ) : (
                    form.first_name.trim().charAt(0).toUpperCase() || "👤"
                  )}
                </div>
              </div>

              <div>
                <div className="sg-photo-t">Your profile picture</div>
                <div className="sg-photo-h">
                  Drag and drop a photo here, upload one, or take a selfie.
                  <br />
                  JPEG, PNG or WEBP · Maximum 5 MB
                </div>

                <div className="sg-photo-actions">
                  <button type="button" className="sg-file" onClick={openCamera}>
                    📷 Take photo
                  </button>

                  <label className="sg-file">
                    🖼️ {profilePhoto ? "Change photo" : "Upload photo"}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                    />
                  </label>

                  {profilePhoto && (
                    <button type="button" className="sg-remove" onClick={removePhoto}>
                      Remove photo
                    </button>
                  )}
                </div>
              </div>

              <AnimatePresence>
                {dragOver && (
                  <motion.div
                    className="sg-drop-hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    Drop your photo here to use it
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* FIELDS */}
            <motion.div className="sg-fields" {...rise(3)}>
              <div className="sg-field">
                <label htmlFor="signup-username">Username</label>
                <input id="signup-username" className="sg-input" name="username" value={form.username} onChange={handleChange} placeholder="Choose a username" minLength={6} maxLength={30} autoComplete="username" required />
              </div>

              <div className="sg-field">
                <label htmlFor="signup-phone">Phone number</label>
                <input id="signup-phone" className="sg-input" name="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="+91 98765 43210" autoComplete="tel" required />
              </div>

              <div className="sg-field">
                <label htmlFor="signup-first-name">First name</label>
                <input id="signup-first-name" className="sg-input" name="first_name" value={form.first_name} onChange={handleChange} placeholder="Your first name" autoComplete="given-name" required />
              </div>

              <div className="sg-field">
                <label htmlFor="signup-last-name">Last name</label>
                <input id="signup-last-name" className="sg-input" name="last_name" value={form.last_name} onChange={handleChange} placeholder="Your last name" autoComplete="family-name" required />
              </div>

              <div className="sg-field full">
                <label htmlFor="signup-email">Email address</label>
                <input id="signup-email" className="sg-input" name="email" type="email" value={form.email} onChange={handleChange} placeholder="you@example.com" autoComplete="email" required />
              </div>

              <div className="sg-field">
                <label htmlFor="signup-password">Password</label>
                <div className="sg-wrap">
                  <input id="signup-password" className="sg-input pw" name="password" type={showPassword ? "text" : "password"} value={form.password} onChange={handleChange} placeholder="Minimum 8 characters" minLength={8} maxLength={128} autoComplete="new-password" required />
                  <button type="button" className="sg-show" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {form.password && (
                    <motion.div
                      className="sg-meter"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      aria-live="polite"
                    >
                      <div className="sg-bars" aria-hidden>
                        {[1, 2, 3, 4].map((level) => (
                          <span key={level}>
                            <motion.i
                              style={{ background: STRENGTH[strength].color }}
                              initial={false}
                              animate={{ scaleX: strength >= level ? 1 : 0 }}
                              transition={{ duration: reduceMotion ? 0 : 0.3 }}
                            />
                          </span>
                        ))}
                      </div>
                      <em style={{ color: STRENGTH[strength].color }}>{STRENGTH[strength].label}</em>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="sg-field">
                <label htmlFor="signup-confirm-password">Confirm password</label>
                <div className="sg-wrap">
                  <input id="signup-confirm-password" className="sg-input pw" name="confirm_password" type={showConfirmPassword ? "text" : "password"} value={form.confirm_password} onChange={handleChange} placeholder="Re-enter password" minLength={8} maxLength={128} autoComplete="new-password" required />
                  <button type="button" className="sg-show" onClick={() => setShowConfirmPassword((v) => !v)} aria-label={showConfirmPassword ? "Hide password" : "Show password"}>
                    {showConfirmPassword ? "Hide" : "Show"}
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {showMatch && (
                    <motion.div
                      key={matches ? "yes" : "no"}
                      className="sg-match"
                      style={{ color: matches ? "#16a34a" : "#dc2626" }}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      {matches ? "✓ Passwords match" : "Passwords do not match yet"}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            <AnimatePresence mode="wait">
              {errorMessage && (
                <motion.div
                  key={errorMessage}
                  className="sg-err"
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
            </AnimatePresence>

            <motion.button className="sg-btn sg-submit" type="submit" disabled={busy} {...rise(4)}>
              {loading ? "Creating your account…" : "Create my account →"}
            </motion.button>
          </form>

          <motion.div {...rise(5)}>
            <div className="sg-divider">OR SIGN UP WITH</div>

            <button type="button" className="sg-btn sg-google" onClick={continueWithGoogle} disabled={busy}>
              <b>G</b> Continue with Google
            </button>

            <div className="sg-foot">
              Already have an account?
              <button type="button" className="sg-link" onClick={() => navigate("/login")}>
                Sign in
              </button>
            </div>

            <div className="sg-secure">🔒 Your information is protected by DWJD.</div>
          </motion.div>
        </motion.section>

        {/* CAMERA WINDOW */}
        <AnimatePresence>
          {cameraOpen && (
            <motion.div
              className="sg-cam-overlay"
              role="dialog"
              aria-modal="true"
              aria-label="Take a profile photo"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(event) => {
                if (event.target === event.currentTarget) closeCamera();
              }}
            >
              <motion.section
                className="sg-cam"
                initial={reduceMotion ? false : { opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ type: "spring", damping: 26, stiffness: 320 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>Take your photo</h2>
                    <p style={{ margin: "5px 0 0", color: "#a3a3a3", fontSize: 13 }}>
                      Center your face in the frame and use good light.
                    </p>
                  </div>
                  <button type="button" className="sg-cam-x" onClick={closeCamera} aria-label="Close camera">
                    ×
                  </button>
                </div>

                <div className="sg-view">
                  {capturedPhoto ? (
                    <img src={capturedPhoto} alt="Captured photo preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                  ) : (
                    <>
                      <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      <div className="sg-oval" />
                      <span className="sg-corner tl" />
                      <span className="sg-corner tr" />
                      <span className="sg-corner bl" />
                      <span className="sg-corner br" />
                      {!reduceMotion && (
                        <motion.div
                          className="sg-scan"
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
                  <p role="alert" className="sg-cam-err">
                    {cameraError}
                  </p>
                )}

                <div className="sg-cam-actions">
                  {!capturedPhoto ? (
                    <button type="button" className="sg-btn sg-submit" onClick={capturePhoto}>
                      📸 Capture photo
                    </button>
                  ) : (
                    <>
                      <button type="button" className="sg-btn sg-google" onClick={retakePhoto}>
                        Retake
                      </button>
                      <button type="button" className="sg-btn sg-submit" onClick={confirmPhoto}>
                        ✓ Use this photo
                      </button>
                    </>
                  )}
                </div>

                <p style={{ margin: "12px 0 0", color: "#737373", fontSize: 11, lineHeight: 1.5 }}>
                  Camera access needs your permission and a secure HTTPS connection.
                </p>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}