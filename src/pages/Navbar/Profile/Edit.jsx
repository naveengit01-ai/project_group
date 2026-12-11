import { BASE_URL, authHeaders } from "../../../api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Home from "./../Home"; // promotions / partner campaigns (adjust the path if yours differs)


const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const UserIcon = () => (<Icon><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></Icon>);
const MailIcon = () => (<Icon><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3 7 9 6 9-6" /></Icon>);
const PhoneIcon = () => (<Icon><rect x="7" y="2" width="10" height="20" rx="3" /><path d="M11 18h2" /></Icon>);
const LockIcon = () => (<Icon><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Icon>);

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

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Edit() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const storedUser = useMemo(getStoredUser, []);
  const email = storedUser?.email;

  const [form, setForm] = useState({ first_name: "", last_name: "", phone: "" });
  const [initial, setInitial] = useState({ first_name: "", last_name: "", phone: "" });
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [profileImage, setProfileImage] = useState(storedUser?.profile_image || "");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(storedUser?.profile_image || "");
  const [dragging, setDragging] = useState(false);

  /* camera */
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [captured, setCaptured] = useState(null); // { blob, url }
  const [flash, setFlash] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const blobUrlRef = useRef("");
  const redirectRef = useRef(null);
  const fileInputRef = useRef(null);

  /* ---------------- session guard ---------------- */
  useEffect(() => {
    if (!email) navigate("/login");
  }, [email, navigate]);

  /* ---------------- load profile ---------------- */
  useEffect(() => {
    async function fetchUser() {
      try {
        const res = await fetch(`${BASE_URL}/get-user-by-email`, {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (data.status === "success") {
          const next = {
            first_name: data.user.first_name || "",
            last_name: data.user.last_name || "",
            phone: data.user.phone || "",
          };
          setForm(next);
          setInitial(next);
          setProfileImage(data.user.profile_image || "");
          setPhotoPreview(data.user.profile_image || "");
        } else {
          setError(data.message || data.status);
        }
      } catch {
        setError("Failed to load profile");
      } finally {
        setLoading(false);
      }
    }
    if (email) fetchUser();
    else setLoading(false);
  }, [email]);

  /* ---------------- cleanup ---------------- */
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(
    () => () => {
      stopCamera();
      window.clearTimeout(redirectRef.current);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    },
    [stopCamera]
  );

  /* ---------------- form ---------------- */
  const handleChange = (e) => setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  const markTouched = (e) => setTouched((current) => ({ ...current, [e.target.name]: true }));

  const phoneDigits = form.phone.replace(/\D/g, "");
  const errors = {
    first_name: form.first_name.trim() ? "" : "Enter your first name",
    last_name: form.last_name.trim() ? "" : "Enter your last name",
    phone: phoneDigits.length >= 7 && phoneDigits.length <= 15 ? "" : "Enter a valid phone number",
  };
  const formValid = !errors.first_name && !errors.last_name && !errors.phone;

  const fieldsDirty =
    form.first_name !== initial.first_name || form.last_name !== initial.last_name || form.phone !== initial.phone;
  const dirty = fieldsDirty || Boolean(photoFile);

  const resetAll = () => {
    setForm(initial);
    setTouched({});
    setError("");
    removeNewPhoto();
  };

  /* ---------------- photo selection ---------------- */
  const applyFile = useCallback(
    (file) => {
      if (!file) return false;

      if (!file.type.startsWith("image/")) {
        setError("Please choose an image file.");
        return false;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError("Image must be 5 MB or smaller.");
        return false;
      }

      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const url = URL.createObjectURL(file);
      blobUrlRef.current = url;

      setError("");
      setPhotoFile(file);
      setPhotoPreview(url);
      return true;
    },
    []
  );

  const removeNewPhoto = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = "";
    }
    setPhotoFile(null);
    setPhotoPreview(profileImage);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [profileImage]);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!applyFile(file)) event.target.value = "";
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    applyFile(event.dataTransfer.files?.[0]);
  };

  /* ---------------- camera ---------------- */
  const openCamera = () => {
    setCameraError("");
    setCaptured(null);
    setCameraOpen(true);
  };

  const closeCamera = useCallback(() => {
    setCameraOpen(false);
    stopCamera();
    setCaptured((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
  }, [stopCamera]);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      if (!cameraOpen || captured) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Live camera is not available in this browser. Use HTTPS and a supported browser.");
        return;
      }
      try {
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 960 } },
          });
        } catch (firstError) {
          if (firstError.name === "NotAllowedError") throw firstError;
          stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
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
      } catch (err) {
        setCameraError(
          err.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access in your browser settings and try again."
            : "Unable to open the camera. Check that it is connected and not being used by another app."
        );
      }
    }

    start();
    return () => {
      cancelled = true;
    };
  }, [cameraOpen, captured]);

  useEffect(() => {
    if (!cameraOpen) return;
    const onKey = (event) => {
      if (event.key === "Escape") closeCamera();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [cameraOpen, closeCamera]);

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) {
      setCameraError("The camera is still starting. Please try again in a moment.");
      return;
    }

    const maxSide = 960;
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
        setCaptured({ blob, url: URL.createObjectURL(blob) });
        setCameraError("");
        stopCamera();
      },
      "image/jpeg",
      0.88
    );
  };

  const retakePhoto = () => {
    setCaptured((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return null;
    });
    setCameraError("");
  };

  const useCapturedPhoto = () => {
    if (!captured) return;
    const file = new File([captured.blob], `profile-photo-${Date.now()}.jpg`, { type: "image/jpeg" });
    if (applyFile(file)) closeCamera();
  };

  /* ---------------- submit (same API flow as before) ---------------- */
  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");

    if (!formValid) {
      setTouched({ first_name: true, last_name: true, phone: true });
      setError("Please fix the highlighted fields.");
      return;
    }

    setUpdating(true);
    try {
      let updatedProfileImage = profileImage;

      // Upload the selected image first. The backend endpoint uploads it to Drive
      // and returns { status: "photo_uploaded", user: { profile_image: "..." } }.
      if (photoFile) {
        const photoData = new FormData();
        photoData.append("photo", photoFile);
        photoData.append("email", email);

        const photoResponse = await fetch(`${BASE_URL}/upload-profile-photo`, {
          method: "POST",
          headers: authHeaders(),
          body: photoData,
        });
        const photoResult = await photoResponse.json();

        if (!photoResponse.ok || photoResult.status !== "photo_uploaded" || !photoResult.user?.profile_image) {
          throw new Error(photoResult.message || photoResult.status || "Profile photo upload failed.");
        }

        updatedProfileImage = photoResult.user.profile_image;
      }

      const res = await fetch(`${BASE_URL}/update-profile`, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          email,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          phone: form.phone.trim(),
        }),
      });
      const data = await res.json();

      if (data.status === "updated_successfully") {
        const updatedUser = {
          ...storedUser,
          ...data.user,
          profile_image: updatedProfileImage || data.user?.profile_image || "",
        };
        localStorage.setItem("user", JSON.stringify(updatedUser));

        // Let the navbar refresh the avatar / name right away.
        window.dispatchEvent(new Event("dwjd-profile-updated"));

        setProfileImage(updatedUser.profile_image);
        setPhotoPreview(updatedUser.profile_image);
        setPhotoFile(null);
        setSuccess(true);
        redirectRef.current = window.setTimeout(() => navigate("/afterlogin/profile"), 1600);
      } else {
        setError(data.message || data.status || "Update failed");
      }
    } catch (err) {
      setError(err?.message && err.message !== "Failed to fetch" ? err.message : "Update failed");
    } finally {
      setUpdating(false);
    }
  };

  const previewName = [form.first_name, form.last_name].filter(Boolean).join(" ") || "Your name";
  const initials =
    `${form.first_name?.[0] || ""}${form.last_name?.[0] || ""}`.toUpperCase() || "U";

  const orbMotion = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  /* ---------------- loading ---------------- */
  if (loading) {
    return (
      <>
        <style>{CSS}</style>
        <div className="ed-center">
          <div className="ed-glass ed-loadcard" role="status">
            <div className="ed-load-ring">
              <motion.span
                className="ed-load-orbit"
                animate={reduceMotion ? undefined : { rotate: 360 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
              />
              <span style={{ fontSize: 26 }}>✏️</span>
            </div>
            <motion.p
              className="ed-eyebrow"
              style={{ margin: 0 }}
              animate={reduceMotion ? undefined : { opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 1.8, repeat: Infinity }}
            >
              Loading your profile…
            </motion.p>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{CSS}</style>

      <div className="ed-root">
        <div className="ed-wrap">
          {/* HEADER */}
          <header className="ed-header">
            <motion.div
              className="ed-badge"
              animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            >
              ✏️
            </motion.div>
            <motion.p className="ed-eyebrow" {...item(0)}>Your account</motion.p>
            <motion.h1 className="ed-title" {...item(1)}>
              Edit <span>profile</span>
            </motion.h1>
            <motion.p className="ed-sub" {...item(2)}>Keep your details up to date 💚</motion.p>
          </header>

          <div className="ed-layout">
            {/* ---------------- FORM CARD ---------------- */}
            <motion.section
              className="ed-glass ed-card"
              initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {success ? (
                  <motion.div
                    key="success"
                    className="ed-success"
                    role="status"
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
                      <svg viewBox="0 0 96 96" width="96" height="96" aria-hidden>
                        <motion.circle cx="48" cy="48" r="42" fill="#15803d" stroke="#15803d" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7 }} />
                        <motion.path d="M30 49l13 13 24-27" fill="none" stroke="#15803d" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.55 }} />
                      </svg>
                    </div>
                    <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Profile updated!</h2>
                    <p style={{ margin: "10px 0 0", color: "#d4d4d4", fontSize: 14 }}>
                      Taking you back to your profile…
                    </p>
                  </motion.div>
                ) : (
                  <motion.form key="form" onSubmit={handleUpdate} exit={{ opacity: 0 }} noValidate>
                    {/* PHOTO */}
                    <p className="ed-eyebrow">Profile photo</p>
                    <div
                      className={`ed-photo ${dragging ? "drag" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={onDrop}
                    >
                      <div className={`ed-ring ${photoPreview ? "" : "idle"}`}>
                        <div className="in">
                          {photoPreview ? (
                            <img src={photoPreview} alt="Profile preview" />
                          ) : (
                            <span aria-hidden>👤</span>
                          )}
                        </div>
                        {photoFile && <span className="ed-new-tag">NEW</span>}
                      </div>

                      <div className="ed-photo-info">
                        <strong>{photoFile ? "New photo ready" : photoPreview ? "Current photo" : "No photo yet"}</strong>
                        <span>
                          {photoFile
                            ? `${photoFile.name.length > 28 ? photoFile.name.slice(0, 25) + "…" : photoFile.name} · ${formatSize(photoFile.size)}`
                            : dragging
                              ? "Drop your image here"
                              : "Drag an image here, upload one, or use your camera."}
                        </span>

                        <div className="ed-photo-actions">
                          <label className="ed-btn ed-btn-glass ed-btn-sm">
                            📁 Upload
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handlePhotoChange}
                              className="ed-file"
                            />
                          </label>
                          <button type="button" className="ed-btn ed-btn-glass ed-btn-sm" onClick={openCamera}>
                            📸 Use camera
                          </button>
                          {photoFile && (
                            <button type="button" className="ed-btn ed-btn-danger ed-btn-sm" onClick={removeNewPhoto}>
                              Undo
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <p className="ed-hint">JPG, PNG or another image format · Maximum 5 MB</p>

                    {/* ERROR */}
                    <AnimatePresence>
                      {error && (
                        <motion.div
                          key={error}
                          className="ed-msg error"
                          role="alert"
                          initial={{ opacity: 0, y: -6, scale: 0.98 }}
                          animate={reduceMotion ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.35 }}
                        >
                          ⚠️ {error}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* FIELDS */}
                    <div className="ed-grid2" style={{ marginTop: 22 }}>
                      <label className="ed-label">
                        First name <span className="ed-req">*</span>
                        <div className="ed-field">
                          <UserIcon />
                          <input
                            className={`ed-input ${touched.first_name && errors.first_name ? "bad" : ""}`}
                            name="first_name"
                            autoComplete="given-name"
                            value={form.first_name}
                            onChange={handleChange}
                            onBlur={markTouched}
                            maxLength={80}
                            placeholder="John"
                          />
                        </div>
                        {touched.first_name && errors.first_name && <span className="ed-err">{errors.first_name}</span>}
                      </label>

                      <label className="ed-label">
                        Last name <span className="ed-req">*</span>
                        <div className="ed-field">
                          <UserIcon />
                          <input
                            className={`ed-input ${touched.last_name && errors.last_name ? "bad" : ""}`}
                            name="last_name"
                            autoComplete="family-name"
                            value={form.last_name}
                            onChange={handleChange}
                            onBlur={markTouched}
                            maxLength={80}
                            placeholder="Doe"
                          />
                        </div>
                        {touched.last_name && errors.last_name && <span className="ed-err">{errors.last_name}</span>}
                      </label>
                    </div>

                    <label className="ed-label" style={{ display: "block", marginTop: 16 }}>
                      Phone <span className="ed-req">*</span>
                      <div className="ed-field">
                        <PhoneIcon />
                        <input
                          className={`ed-input ${touched.phone && errors.phone ? "bad" : ""}`}
                          name="phone"
                          type="tel"
                          autoComplete="tel"
                          value={form.phone}
                          onChange={handleChange}
                          onBlur={markTouched}
                          maxLength={20}
                          placeholder="+91 9999 999999"
                        />
                      </div>
                      {touched.phone && errors.phone ? (
                        <span className="ed-err">{errors.phone}</span>
                      ) : (
                        <span className="ed-hint2">Include your country code if applicable.</span>
                      )}
                    </label>

                    <label className="ed-label" style={{ display: "block", marginTop: 16 }}>
                      Email <span className="ed-lock">cannot be changed</span>
                      <div className="ed-field">
                        <MailIcon />
                        <input className="ed-input ed-input-disabled" value={email || ""} disabled readOnly />
                        <span className="ed-lock-icon"><LockIcon /></span>
                      </div>
                    </label>

                    {/* ACTIONS */}
                    <div className="ed-submit-row">
                      <motion.button
                        type="submit"
                        className="ed-btn ed-btn-primary"
                        disabled={updating || !dirty}
                        whileHover={!updating && dirty && !reduceMotion ? { y: -2 } : undefined}
                        whileTap={!updating && dirty && !reduceMotion ? { scale: 0.97 } : undefined}
                      >
                        {updating ? (
                          <>
                            <Spinner /> {photoFile ? "Uploading & saving…" : "Saving…"}
                          </>
                        ) : (
                          "Save changes →"
                        )}
                      </motion.button>

                      <AnimatePresence>
                        {dirty && !updating && (
                          <motion.button
                            type="button"
                            className="ed-btn ed-btn-glass"
                            onClick={resetAll}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                          >
                            Reset
                          </motion.button>
                        )}
                      </AnimatePresence>
                    </div>

                    <p className={`ed-status ${dirty ? "on" : ""}`} role="status">
                      <span className="ed-pip" />
                      {dirty ? "You have unsaved changes" : "No changes yet"}
                    </p>

                    <button type="button" className="ed-back" onClick={() => navigate("/afterlogin/profile")}>
                      ← Back to profile
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>
            </motion.section>

            {/* ---------------- LIVE PREVIEW ---------------- */}
            <aside className="ed-side">
              <motion.div className="ed-glass ed-preview" {...item(4)}>
                <p className="ed-eyebrow">Live preview</p>
                <div className={`ed-ring big ${photoPreview ? "" : "idle"}`}>
                  <div className="in">
                    {photoPreview ? <img src={photoPreview} alt="" /> : <span className="ed-initials">{initials}</span>}
                  </div>
                </div>

                <h2 className="ed-preview-name">{previewName}</h2>
                <p className="ed-preview-line">{form.phone || "Phone not added"}</p>
                <p className="ed-preview-line">{email}</p>

                <div className="ed-preview-chips">
                  <span className={`ed-chip ${photoPreview ? "ok" : ""}`}>{photoPreview ? "✓ Photo" : "Add a photo"}</span>
                  <span className={`ed-chip ${formValid ? "ok" : ""}`}>{formValid ? "✓ Details complete" : "Details incomplete"}</span>
                </div>
              </motion.div>

              <motion.div className="ed-glass ed-tips" {...item(5)}>
                <p className="ed-eyebrow">Photo tips</p>
                <ul>
                  <li>Face the light and keep your face centered.</li>
                  <li>A clear photo helps riders and partners recognise you.</li>
                  <li>Use the camera for a quick selfie, or upload one you already like.</li>
                </ul>
              </motion.div>
            </aside>
          </div>

          {/* PROMOTIONS */}
          <div className="ed-divider">
            <div className="ed-divider-line" />
            <span className="ed-divider-label">Sponsorships &amp; Partners</span>
            <div className="ed-divider-line" />
          </div>

          <Home />
        </div>

        {/* ---------------- CAMERA MODAL ---------------- */}
        <AnimatePresence>
          {cameraOpen && (
            <motion.div
              className="ed-overlay"
              role="dialog"
              aria-modal="true"
              aria-label="Capture profile photo"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(event) => {
                if (event.target === event.currentTarget) closeCamera();
              }}
            >
              <motion.section
                className="ed-glass ed-modal"
                initial={reduceMotion ? false : { opacity: 0, y: 30, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.97 }}
                transition={{ type: "spring", damping: 26, stiffness: 320 }}
              >
                <div className="ed-modal-head">
                  <div>
                    <h2>Take a profile photo</h2>
                    <p>Center your face in the frame and use good light.</p>
                  </div>
                  <button type="button" className="ed-x" onClick={closeCamera} aria-label="Close camera">×</button>
                </div>

                <div className="ed-view">
                  {captured ? (
                    <img src={captured.url} alt="Captured preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                  ) : (
                    <>
                      <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      <div className="ed-oval" />
                      <span className="ed-corner tl" /><span className="ed-corner tr" />
                      <span className="ed-corner bl" /><span className="ed-corner br" />
                      {!reduceMotion && (
                        <motion.div
                          className="ed-scan"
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

                {cameraError && <p role="alert" className="ed-msg error" style={{ marginTop: 12 }}>{cameraError}</p>}

                <div className="ed-cam-actions">
                  {!captured ? (
                    <button type="button" className="ed-btn ed-btn-primary" onClick={capturePhoto}>
                      📸 Capture photo
                    </button>
                  ) : (
                    <>
                      <button type="button" className="ed-btn ed-btn-glass" onClick={retakePhoto}>Retake</button>
                      <button type="button" className="ed-btn ed-btn-primary" onClick={useCapturedPhoto}>✓ Use this photo</button>
                    </>
                  )}
                </div>

                <p className="ed-hint" style={{ marginTop: 12 }}>
                  Camera access needs your permission and a secure (HTTPS) connection. Your photo is only saved when you press Save changes.
                </p>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Styles: transparent root so the Afterlogin gradient, orbs and grain */
/* show through the whole page. Content is as wide as the navbar.      */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.ed-root,.ed-center{position:relative;width:100%;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif}
.ed-root{padding:38px 16px 100px}
.ed-center{display:grid;place-items:center;min-height:calc(100vh - 112px);padding:24px 16px}
.ed-root *,.ed-root *::before,.ed-root *::after,.ed-center *,.ed-center *::before,.ed-center *::after{box-sizing:border-box}
.ed-root button,.ed-center button{font-family:inherit}
.ed-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.ed-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.ed-glass{background:#141414}}

.ed-header{text-align:center;margin-bottom:28px}
.ed-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 20px;font-size:26px;
  background:#141414;border:1px solid #262626;
  box-shadow:0 10px 30px -8px rgba(34,197,94,0.20),inset 0 1px 0 rgba(255,255,255,0)}
.ed-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.ed-title{font-size:clamp(32px,5.4vw,52px);line-height:1.1;margin:0 0 10px;font-weight:800;letter-spacing:-.03em}
.ed-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.ed-sub{margin:0;color:#a3a3a3;font-size:15px}

.ed-layout{display:grid;grid-template-columns:1.5fr 1fr;gap:22px;align-items:start}
.ed-card{position:relative;border-radius:28px;padding:clamp(20px,3.6vw,34px)}
.ed-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.ed-card>*{position:relative}

/* Photo */
.ed-photo{display:flex;align-items:center;gap:20px;flex-wrap:wrap;padding:18px;border-radius:22px;background:#141414;border:1px dashed #262626;
  box-shadow:inset 0 1px 0 rgba(255,255,255,0);transition:background .25s,border-color .25s,transform .25s}
.ed-photo.drag{background:rgba(34,197,94,.10);border-color:#16a34a;transform:scale(1.01)}
.ed-ring{position:relative;width:104px;height:104px;flex-shrink:0;border-radius:50%;padding:3px;display:grid;place-items:center;
  background:conic-gradient(from 0deg,#16a34a,#16a34a,#0d9488,#16a34a);box-shadow:0 0 30px -6px rgba(34,197,94,0.22)}
.ed-ring.idle{background:#222222;box-shadow:none}
.ed-ring.big{width:132px;height:132px;margin:6px auto 16px}
.ed-ring .in{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#141414;font-size:34px}
.ed-ring img{width:100%;height:100%;object-fit:cover;display:block}
.ed-initials{font-size:38px;font-weight:800;color:#4ade80}
.ed-new-tag{position:absolute;right:-6px;bottom:2px;padding:4px 8px;border-radius:99px;font-size:9px;font-weight:800;letter-spacing:.1em;color:#ffffff;background:#16a34a;box-shadow:0 6px 16px -6px rgba(34,197,94,0.24)}
.ed-photo-info{flex:1;min-width:210px;display:flex;flex-direction:column;gap:6px}
.ed-photo-info strong{font-size:15px;font-weight:800}
.ed-photo-info>span{color:#a3a3a3;font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.ed-photo-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.ed-file{display:none}
.ed-hint{margin:10px 0 0;color:#737373;font-size:12px}
.ed-hint2{display:block;margin-top:7px;font-size:12px;font-weight:400;color:#a3a3a3}

/* Form */
.ed-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.ed-label{display:block;font-size:13px;font-weight:700;color:#d4d4d4}
.ed-req{color:#f87171;margin-left:2px}
.ed-lock{margin-left:8px;font-size:11px;font-weight:600;color:#737373}
.ed-field{position:relative;margin-top:8px}
.ed-field>svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#737373;transition:color .25s;pointer-events:none}
.ed-field:focus-within>svg{color:#4ade80}
.ed-lock-icon{position:absolute;right:14px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:#737373;display:grid}
.ed-lock-icon svg{width:16px;height:16px}
.ed-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.ed-input::placeholder{color:#737373}
.ed-input:hover{border-color:#262626}
.ed-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.ed-input.bad{border-color:#dc2626;background:rgba(239,68,68,.12)}
.ed-input-disabled{opacity:.55;cursor:not-allowed;padding-right:40px}
.ed-input-disabled:hover,.ed-input-disabled:focus{border-color:#262626;box-shadow:none;background:#141414}
.ed-err{display:block;margin-top:7px;font-size:12px;font-weight:600;color:#f87171}

.ed-msg{margin-top:16px;padding:12px 14px;border-radius:14px;font-size:13px;line-height:1.6;border:1px solid}
.ed-msg.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}

/* Buttons */
.ed-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:14px 18px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.ed-btn:active:not(:disabled){transform:scale(.98)}
.ed-btn:disabled{opacity:.5;cursor:not-allowed}
.ed-btn:focus-visible,.ed-back:focus-visible,.ed-x:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.ed-btn-sm{padding:10px 14px;font-size:12px}
.ed-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.ed-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.ed-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.ed-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}
.ed-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.ed-btn-glass:hover:not(:disabled){background:#222222}
.ed-btn-danger{color:#f87171;background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.35)}
.ed-btn-danger:hover{background:rgba(239,68,68,.2)}
.ed-submit-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}
.ed-submit-row .ed-btn-primary{flex:1;min-width:200px;padding:16px}
.ed-status{display:flex;align-items:center;gap:8px;margin:14px 0 0;font-size:12px;font-weight:600;color:#737373}
.ed-status.on{color:#4ade80}
.ed-pip{width:7px;height:7px;border-radius:50%;background:#222222}
.ed-status.on .ed-pip{background:#16a34a;box-shadow:0 0 10px rgba(34,197,94,0.24);animation:edPulse 2s infinite}
.ed-back{margin-top:14px;border:0;background:none;padding:6px 4px;color:#a3a3a3;font-size:13px;font-weight:700;cursor:pointer;border-radius:8px;transition:color .2s}
.ed-back:hover{color:#4ade80}

/* Success */
.ed-success{text-align:center;padding:40px 10px}

/* Preview side */
.ed-side{display:flex;flex-direction:column;gap:18px;position:sticky;top:118px}
.ed-preview{position:relative;padding:26px;border-radius:28px;text-align:center;overflow:hidden}
.ed-preview::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.ed-preview-name{position:relative;margin:0 0 6px;font-size:22px;font-weight:800;letter-spacing:-.02em;overflow-wrap:anywhere}
.ed-preview-line{position:relative;margin:0 0 4px;color:#a3a3a3;font-size:13px;overflow-wrap:anywhere}
.ed-preview-chips{position:relative;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:16px}
.ed-chip{padding:7px 12px;border-radius:99px;font-size:11px;font-weight:700;color:#a3a3a3;background:#141414;border:1px solid #262626;transition:all .3s}
.ed-chip.ok{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.ed-tips{padding:22px 24px;border-radius:24px}
.ed-tips ul{margin:0;padding-left:18px;display:grid;gap:8px;color:#a3a3a3;font-size:13px;line-height:1.6}

/* Divider */
.ed-divider{display:flex;align-items:center;gap:16px;margin:48px 0 10px}
.ed-divider-line{flex:1;height:1px;background:#141414}
.ed-divider-label{font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;white-space:nowrap}

/* Loading */
.ed-loadcard{display:flex;flex-direction:column;align-items:center;gap:18px;padding:36px 44px;border-radius:28px}
.ed-load-ring{position:relative;width:72px;height:72px;display:grid;place-items:center}
.ed-load-orbit{position:absolute;inset:0;border-radius:50%;border:3px solid transparent;border-top-color:#16a34a;border-right-color:rgba(34,197,94,.35)}

/* Camera modal */
.ed-overlay{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65);-webkit-backdrop-filter:none;backdrop-filter:none}
.ed-modal{width:100%;max-width:520px;max-height:94vh;overflow:auto;border-radius:26px;padding:20px;background:rgba(0,0,0,.65)}
.ed-modal-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}
.ed-modal-head h2{margin:0;font-size:21px;font-weight:800}
.ed-modal-head p{margin:5px 0 0;color:#a3a3a3;font-size:13px}
.ed-x{width:42px;height:42px;flex-shrink:0;border-radius:12px;font-size:22px;color:#f5f5f5;cursor:pointer;background:#1a1a1a;border:1px solid #262626;transition:background .2s}
.ed-x:hover{background:#222222}
.ed-view{position:relative;overflow:hidden;border-radius:18px;background:#141414;aspect-ratio:4/3;display:grid;place-items:center;border:1px solid #262626}
.ed-oval{position:absolute;left:50%;top:50%;width:46%;height:78%;transform:translate(-50%,-50%);border-radius:50%;border:2px dashed #3a3a3a;box-shadow:0 0 0 999px rgba(0,0,0,0.34);pointer-events:none}
.ed-corner{position:absolute;width:26px;height:26px;border:3px solid #16a34a;pointer-events:none;border-radius:4px}
.ed-corner.tl{top:12px;left:12px;border-right:0;border-bottom:0}.ed-corner.tr{top:12px;right:12px;border-left:0;border-bottom:0}
.ed-corner.bl{bottom:12px;left:12px;border-right:0;border-top:0}.ed-corner.br{bottom:12px;right:12px;border-left:0;border-top:0}
.ed-scan{position:absolute;left:12%;right:12%;height:2px;border-radius:2px;pointer-events:none;background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.ed-cam-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.ed-cam-actions .ed-btn{flex:1;min-width:130px}

@keyframes edPulse{0%,100%{opacity:1}50%{opacity:.4}}

@media (max-width:980px){
  .ed-layout{grid-template-columns:1fr}
  .ed-side{position:static;order:-1}
}
@media (max-width:560px){
  .ed-root{padding:26px 11px 80px}
  .ed-grid2{grid-template-columns:1fr}
  .ed-photo{flex-direction:column;align-items:flex-start}
  .ed-divider-label{white-space:normal;text-align:center}
}
@media (prefers-reduced-motion:reduce){
  .ed-root *,.ed-root *::before,.ed-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;