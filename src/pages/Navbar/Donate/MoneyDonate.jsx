import { BASE_URL } from "../../../api";
import { isNativeApp } from "../../../lib/native";
import {
  WISH_MUSIC_OPTIONS,
  MAX_SONG_SIZE,
  createSongPlayer,
  createWishMusic,
  defaultMoodFor,
  normalizeSongFile,
} from "../../../lib/wishMusic";
import { registerPlugin } from "@capacitor/core";

// Native Razorpay checkout in the Android app (android/.../RazorpayPlugin.java).
const NativeRazorpay = registerPlugin("Razorpay");
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Film,
  Gift,
  Heart,
  IndianRupee,
  LoaderCircle,
  Mail,
  PartyPopper,
  Phone,
  Search,
  ShieldCheck,
  Music,
  Sparkles,
  Trash2,
  Upload,
  User,
  Wallet,
  X,
} from "lucide-react";

const API_BASE = BASE_URL;

const INITIAL_FORM = {
  occasionType: "Birthday",
  occasionTitle: "",
  occasionDate: "",
  scheduledWishTime: "09:00",
  recipientName: "",
  recipientEmail: "",
  recipientPhone: "",
  dedicationName: "",
  amount: "",
  donorMessage: "",
  wishMusic: "auto",
  recipientContactConsent: false,
  termsAccepted: false,
};

const OCCASIONS = [
  { name: "Birthday", emoji: "🎂" },
  { name: "Wedding", emoji: "💍" },
  { name: "Wedding Anniversary", emoji: "❤️" },
  { name: "Engagement", emoji: "💐" },
  { name: "Graduation", emoji: "🎓" },
  { name: "New Job", emoji: "💼" },
  { name: "Promotion", emoji: "🚀" },
  { name: "Baby Shower", emoji: "👶" },
  { name: "Newborn / Naming Ceremony", emoji: "🍼" },
  { name: "Housewarming", emoji: "🏡" },
  { name: "Retirement", emoji: "🌟" },
  { name: "Festival", emoji: "🎉" },
  { name: "Memorial / In Loving Memory", emoji: "🕊️" },
  { name: "Get Well Soon", emoji: "🌻" },
  { name: "Thank You", emoji: "🙏" },
  { name: "Just Because", emoji: "💚" },
  { name: "Other", emoji: "✨" },
];

const AMOUNTS = [101, 251, 501, 1001, 2001];

const TIME_CHIPS = [
  { label: "Morning", value: "09:00" },
  { label: "Noon", value: "12:00" },
  { label: "Evening", value: "18:00" },
  { label: "Midnight", value: "00:00" },
];

const DATE_CHIPS = [
  { label: "Tomorrow", days: 1 },
  { label: "In a week", days: 7 },
  { label: "In a month", days: 30 },
];

const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const MAX_FILES = 5;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const MAX_TOTAL_SIZE = 100 * 1024 * 1024; // 100 MB

const NEXT_STEPS = [
  "You complete the payment",
  "DWJD verifies it",
  "Your media is stored safely",
  "DWJD reviews the request",
  "The approved greeting is scheduled",
  "The recipient receives it",
];

/* ------------------------------------------------------------------ */
/* Small presentational components                                     */
/* ------------------------------------------------------------------ */

function SectionHeading({ number, title, subtitle, done, optional }) {
  return (
    <div className="md-heading">
      <div className={`md-num ${done ? "done" : ""}`}>
        {done ? <Check size={19} strokeWidth={3} /> : number}
      </div>
      <div className="md-heading-text">
        <div className="md-heading-row">
          <h2 className="md-h2">{title}</h2>
          {optional && <span className="md-tag">Optional</span>}
        </div>
        <p className="md-sub">{subtitle}</p>
      </div>
    </div>
  );
}

function FormField({ label, required, hint, children }) {
  return (
    <label className="md-label">
      <span className="md-label-row">
        <span>
          {label}
          {required && <span className="md-req">*</span>}
        </span>
        {hint && <span className="md-hint-inline">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function IconInput({ icon: Icon, children }) {
  return (
    <div className="md-field">
      <Icon size={17} />
      {children}
    </div>
  );
}

function Panel({ children, className = "", delay = 0, reduceMotion }) {
  return (
    <motion.section
      className={`md-glass md-panel ${className}`}
      initial={reduceMotion ? false : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.section>
  );
}

function Checkbox({ checked, children, ...props }) {
  return (
    <label className={`md-check ${checked ? "on" : ""}`}>
      <input type="checkbox" checked={checked} {...props} />
      <span className="md-box" aria-hidden="true">
        {checked && <Check size={13} strokeWidth={3.5} />}
      </span>
      <span>{children}</span>
    </label>
  );
}

function Banner({ tone, icon: Icon, children, onClose, reduceMotion }) {
  return (
    <motion.div
      role={tone === "error" ? "alert" : "status"}
      className={`md-banner ${tone}`}
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={
        tone === "error" && !reduceMotion
          ? { opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] }
          : { opacity: 1, y: 0, scale: 1 }
      }
      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.35 }}
    >
      <Icon size={20} className="md-banner-icon" />
      <div className="md-banner-body">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="md-banner-x">
          <X size={16} />
        </button>
      )}
    </motion.div>
  );
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

async function readResponse(response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      `The server returned an unexpected response (${response.status}).`
    );
  }
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const data = await readResponse(response);

  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status}).`);
  }

  return data;
}

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const scriptUrl = "https://checkout.razorpay.com/v1/checkout.js";
    const existingScript = document.querySelector(`script[src="${scriptUrl}"]`);

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(true), {
        once: true,
      });
      existingScript.addEventListener("error", () => resolve(false), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = scriptUrl;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function getTodayString() {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date());
  } catch {
    const today = new Date();
    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");
  }
}

function addDaysString(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

function getMinimumScheduleDateTime() {
  return new Date(Date.now() + 5 * 60 * 1000);
}

function getScheduledISTTimestamp(dateStr, timeStr) {
  if (!dateStr || !timeStr) return NaN;
  const iso = `${dateStr}T${timeStr}:00+05:30`;
  const parsed = new Date(iso);
  return parsed.getTime();
}

function prettyDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function buildMessageIdeas(form) {
  const name = form.recipientName.trim() || "you";
  const occasion = form.occasionType.toLowerCase();
  return [
    `${name}, this donation is made in your honour, for ${occasion}. May it bring a little kindness to someone who needs it.`,
    `Thinking of you, ${name}. I'm sharing a gift of kindness in your name today.`,
    `${name}, you inspire me to give. This gift is made with love, in your name.`,
  ];
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function MoneyDonate() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();

  const fileInputRef = useRef(null);
  const previewUrlsRef = useRef([]);
  const checkoutRef = useRef(null);
  const paymentHandlerStartedRef = useRef(false);

  // Tracks the exact form parameters used to create a pending donation record.
  // If the user alters the amount or any detail, we invalidate the pending donation.
  const pendingDonationSnapshotRef = useRef(null);

  const [form, setForm] = useState(INITIAL_FORM);

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  // The donor's own song for the wishes page (uploaded after payment).
  const [songFile, setSongFile] = useState(null);
  const songInputRef = useRef(null);
  const songUrl = useMemo(() => (songFile ? URL.createObjectURL(songFile) : ""), [songFile]);
  useEffect(() => () => songUrl && URL.revokeObjectURL(songUrl), [songUrl]);
  const [dragging, setDragging] = useState(false);

  const [razorpayKey, setRazorpayKey] = useState("");
  // "test" = Razorpay demo mode: no real money moves, only test credentials work.
  const [paymentMode, setPaymentMode] = useState("");
  const [keyLoading, setKeyLoading] = useState(true);

  const [busy, setBusy] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Donation created in MongoDB but payment not completed.
  const [pendingDonationId, setPendingDonationId] = useState(null);

  // Payment verified successfully, but media may still need uploading.
  const [paidDonationId, setPaidDonationId] = useState(null);

  // UI-only state
  const [occasionQuery, setOccasionQuery] = useState("");
  const [celebrate, setCelebrate] = useState(false);

  const today = getTodayString();

  // --------------------------------------------------
  // LOAD PUBLIC RAZORPAY KEY FROM BACKEND
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const fetchRazorpayKey = async () => {
      try {
        setKeyLoading(true);

        const data = await apiRequest("/razorpay/public-key");

        if (!data.key) {
          throw new Error("Razorpay public Key ID was not returned.");
        }

        if (!cancelled) {
          setRazorpayKey(data.key);
          setPaymentMode(
            data.mode === "test" || String(data.key).startsWith("rzp_test_")
              ? "test"
              : data.mode || ""
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load Razorpay configuration.");
        }
      } finally {
        if (!cancelled) {
          setKeyLoading(false);
        }
      }
    };

    fetchRazorpayKey();

    return () => {
      cancelled = true;
    };
  }, []);

  // --------------------------------------------------
  // CLEAN UP IMAGE AND VIDEO PREVIEWS
  // --------------------------------------------------

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, []);

  // Short celebration when a payment completes
  useEffect(() => {
    if (!success) return;
    setCelebrate(true);
    const timer = setTimeout(() => setCelebrate(false), 2800);
    return () => clearTimeout(timer);
  }, [success]);

  const refreshPreviews = (selectedFiles) => {
    previewUrlsRef.current.forEach((url) => {
      URL.revokeObjectURL(url);
    });

    const nextPreviews = selectedFiles.map((file) => ({
      name: file.name,
      type: file.type,
      size: file.size,
      url: URL.createObjectURL(file),
    }));

    previewUrlsRef.current = nextPreviews.map((item) => item.url);

    setPreviews(nextPreviews);
  };

  // --------------------------------------------------
  // FORM FIELD UPDATES
  // If the user modifies any field, reset the pending donation
  // so payment order is always generated for the current amount & details.
  // --------------------------------------------------

  // --------------------------------------------------
  // WISH MUSIC: pick a tune for the wishes page, with a short preview
  // --------------------------------------------------

  const musicPreviewRef = useRef(null);
  const [previewingMusic, setPreviewingMusic] = useState(null);

  const stopMusicPreview = useCallback(() => {
    const preview = musicPreviewRef.current;
    if (preview) {
      clearTimeout(preview.timer);
      preview.music.pause();
      setTimeout(() => preview.music.destroy(), 500);
      musicPreviewRef.current = null;
    }
    setPreviewingMusic(null);
  }, []);

  useEffect(() => stopMusicPreview, [stopMusicPreview]);

  const previewMusic = (id, music, seconds = 8) => {
    if (!music) return;
    music.start();
    musicPreviewRef.current = { music, timer: setTimeout(stopMusicPreview, seconds * 1000) };
    setPreviewingMusic(id);
  };

  const chooseWishMusic = (id) => {
    if (id === "custom") {
      // Re-selecting the uploaded song previews it.
      stopMusicPreview();
      if (songUrl) previewMusic("custom", createSongPlayer(songUrl, defaultMoodFor(form.occasionType)), 15);
      if (form.wishMusic !== "custom") setFieldValue("wishMusic", "custom");
      return;
    }

    if (form.wishMusic !== id) setFieldValue("wishMusic", id);
    stopMusicPreview();
    if (id === "none") return;
    previewMusic(id, createWishMusic(id === "auto" ? defaultMoodFor(form.occasionType) : id));
  };

  const handleSongFile = (event) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked || paidDonationId || busy || uploadingMedia) return;

    const song = normalizeSongFile(picked);
    if (!song) {
      setError(`${picked.name} isn't a supported song. Choose an MP3, M4A, AAC, OGG, WAV or WEBM file.`);
      return;
    }
    if (song.size > MAX_SONG_SIZE) {
      setError(`${picked.name} is larger than 15 MB. Please choose a shorter or smaller song.`);
      return;
    }

    setError("");
    stopMusicPreview();
    setSongFile(song);
    setFieldValue("wishMusic", "custom");
  };

  const removeSong = () => {
    if (paidDonationId || busy || uploadingMedia) return;
    stopMusicPreview();
    setSongFile(null);
    if (form.wishMusic === "custom") setFieldValue("wishMusic", "auto");
  };

  // Only upload the song if it's still the chosen music.
  const songToUpload = form.wishMusic === "custom" ? songFile : null;

  const setFieldValue = (name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    // Invalidate unpaid donation request whenever form details change
    if (pendingDonationId) {
      setPendingDonationId(null);
      pendingDonationSnapshotRef.current = null;
    }
  };

  const updateField = (event) => {
    const { name, value, checked, type } = event.target;
    setFieldValue(name, type === "checkbox" ? checked : value);
  };

  const handleOccasionSelect = (name) => {
    setForm((old) => ({
      ...old,
      occasionType: name,
    }));

    if (
      pendingDonationId &&
      pendingDonationSnapshotRef.current?.occasionType !== name
    ) {
      setPendingDonationId(null);
      pendingDonationSnapshotRef.current = null;
    }
  };

  const handleAmountSelect = (selectedAmount) => {
    setForm((old) => ({
      ...old,
      amount: String(selectedAmount),
    }));

    // If user previously attempted payment with a different amount,
    // clear the pending donation so a new order is created for this amount.
    if (
      pendingDonationId &&
      pendingDonationSnapshotRef.current?.amount !== String(selectedAmount)
    ) {
      setPendingDonationId(null);
      pendingDonationSnapshotRef.current = null;
    }
  };

  // --------------------------------------------------
  // FILE UPLOAD HANDLING
  // Files stay in browser until payment is verified.
  // --------------------------------------------------

  const processFiles = (selected) => {
    if (paidDonationId || busy || uploadingMedia) return;
    if (!selected.length) return;

    setError("");
    setSuccess("");

    const combined = [...files, ...selected];

    if (combined.length > MAX_FILES) {
      setError(`You can upload a maximum of ${MAX_FILES} files.`);
      return;
    }

    const invalid = combined.find(
      (file) => !ALLOWED_FILE_TYPES.includes(file.type)
    );

    if (invalid) {
      setError(
        `${invalid.name} is not a supported file. Upload JPG, PNG, WEBP, MP4, WEBM, or MOV files.`
      );
      return;
    }

    const oversized = combined.find((file) => file.size > MAX_FILE_SIZE);

    if (oversized) {
      setError(`${oversized.name} exceeds the 50 MB per-file limit.`);
      return;
    }

    const totalSize = combined.reduce((total, file) => total + file.size, 0);

    if (totalSize > MAX_TOTAL_SIZE) {
      setError("The total media size cannot exceed 100 MB.");
      return;
    }

    setFiles(combined);
    refreshPreviews(combined);
  };

  const handleFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    processFiles(selected);
    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    processFiles(Array.from(event.dataTransfer.files || []));
  };

  const removeFile = (index) => {
    if (paidDonationId || busy || uploadingMedia) return;

    const updated = files.filter((_, fileIndex) => fileIndex !== index);
    setFiles(updated);
    refreshPreviews(updated);
    setError("");
  };

  // --------------------------------------------------
  // FORM VALIDATION
  // --------------------------------------------------

  const validateForm = () => {
    const token = localStorage.getItem("token");

    if (!token) {
      return "Your login session has expired. Please log in again.";
    }

    if (!form.occasionType) {
      return "Please select an occasion.";
    }

    if (!form.occasionTitle.trim()) {
      return "Please enter a title for the occasion.";
    }

    if (!form.recipientName.trim()) {
      return "Please enter the recipient's name.";
    }

    if (!form.recipientEmail.trim() && !form.recipientPhone.trim()) {
      return "Please provide at least one recipient contact detail.";
    }

    if (
      form.recipientEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.recipientEmail.trim())
    ) {
      return "Please enter a valid recipient email address.";
    }

    if (!form.occasionDate) {
      return "Please select the occasion date.";
    }

    if (!form.scheduledWishTime) {
      return "Please select the greeting delivery time.";
    }

    const scheduledTimestamp = getScheduledISTTimestamp(
      form.occasionDate,
      form.scheduledWishTime
    );

    if (
      !Number.isFinite(scheduledTimestamp) ||
      scheduledTimestamp < getMinimumScheduleDateTime().getTime()
    ) {
      return "Please schedule the greeting at least 5 minutes in advance (IST).";
    }

    const amount = Number(form.amount);

    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) {
      return "Enter a valid donation amount between ₹1 and ₹10,00,000.";
    }

    if (!form.recipientContactConsent) {
      return "Please confirm that you have permission to share recipient contact details.";
    }

    if (!form.termsAccepted) {
      return "Please accept the donation terms before continuing.";
    }

    if (!razorpayKey) {
      return "Razorpay is not ready. Please refresh the page and try again.";
    }

    return "";
  };

  // --------------------------------------------------
  // API 1: CREATE DONATION REQUEST
  //
  // IMPORTANT:
  // Send JSON only. Do not send media files here.
  // Backend must save media: [].
  // --------------------------------------------------

  const createDonationRequest = async (token) => {
    const data = await apiRequest("/api/occasion-donations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(form),
    });

    const donationId = data.donation?.id || data.donation?._id || data.id;

    if (!donationId) {
      throw new Error("The server did not return a donation ID.");
    }

    setPendingDonationId(donationId);

    // Save snapshot of the parameters this donation was created with
    pendingDonationSnapshotRef.current = {
      id: donationId,
      amount: String(form.amount).trim(),
      occasionType: form.occasionType,
      recipientName: form.recipientName,
      occasionDate: form.occasionDate,
      scheduledWishTime: form.scheduledWishTime,
    };

    return donationId;
  };

  // --------------------------------------------------
  // API 2: CREATE RAZORPAY ORDER
  // --------------------------------------------------

  const createPaymentOrder = async (donationId, token) => {
    const data = await apiRequest(
      `/api/occasion-donations/${donationId}/create-order`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      }
    );

    if (!data.order?.id || !data.order?.amount) {
      throw new Error("Invalid payment order received from server.");
    }

    return data;
  };

  // --------------------------------------------------
  // API 3: VERIFY PAYMENT
  // --------------------------------------------------

  const verifyPayment = async (donationId, paymentResponse, token) => {
    const data = await apiRequest(
      `/api/occasion-donations/${donationId}/verify-payment`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(paymentResponse),
      }
    );

    return data;
  };

  // --------------------------------------------------
  // API 4: UPLOAD MEDIA AFTER PAYMENT VERIFICATION
  // --------------------------------------------------

  const uploadPaidMedia = async (donationId, token) => {
    if (!files.length && !songToUpload) {
      setSuccess(
        "Payment successful! Your donation request is saved and awaiting review."
      );
      resetForm();
      return;
    }

    setUploadingMedia(true);
    setError("");

    try {
      const payload = new FormData();
      files.forEach((file) => {
        payload.append("media", file);
      });
      if (songToUpload) payload.append("music", songToUpload);

      const data = await apiRequest(
        `/api/occasion-donations/${donationId}/upload-media`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          body: payload,
        }
      );

      setSuccess(
        data.message ||
          "Payment successful! Your media has been uploaded and your occasion donation is complete."
      );

      resetForm();

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      console.error("Paid donation media upload error:", err);
      setError(
        `Payment succeeded, but media upload failed: ${err.message}. Your payment is safe. Use the retry button below to upload without paying again.`
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  // --------------------------------------------------
  // RETRY MEDIA UPLOAD
  // Payment is already successful. Do not create a new order.
  // --------------------------------------------------

  const retryMediaUpload = async () => {
    if (!paidDonationId) {
      setError("No paid donation is available for media upload.");
      return;
    }

    if (!files.length && !songToUpload) {
      setError("Please select the media files before retrying.");
      return;
    }

    if (uploadingMedia || busy) return;

    const token = localStorage.getItem("token");

    if (!token) {
      setError("Please log in again before retrying media upload.");
      return;
    }

    await uploadPaidMedia(paidDonationId, token);
  };

  // --------------------------------------------------
  // RESET FORM AFTER COMPLETION
  // --------------------------------------------------

  const resetForm = () => {
    stopMusicPreview();
    setForm(INITIAL_FORM);
    setFiles([]);
    setSongFile(null);
    refreshPreviews([]);

    setPendingDonationId(null);
    setPaidDonationId(null);
    pendingDonationSnapshotRef.current = null;

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // --------------------------------------------------
  // MAIN DONATION + PAYMENT FLOW
  // --------------------------------------------------

  const submitDonation = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (paidDonationId) {
      setError(
        "Your payment has already been verified. Please retry media upload instead of paying again."
      );
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (busy || keyLoading) return;

    setBusy(true);
    paymentHandlerStartedRef.current = false;

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Please log in again to continue.");
      }

      // Reusing is ONLY allowed if the form amount and key details still match
      // the snapshot from when that pending donation was created.
      const currentAmount = String(form.amount).trim();
      const snapshot = pendingDonationSnapshotRef.current;

      const canReusePending =
        pendingDonationId &&
        snapshot &&
        snapshot.id === pendingDonationId &&
        snapshot.amount === currentAmount &&
        snapshot.occasionType === form.occasionType &&
        snapshot.recipientName === form.recipientName &&
        snapshot.occasionDate === form.occasionDate &&
        snapshot.scheduledWishTime === form.scheduledWishTime;

      let donationId = canReusePending ? pendingDonationId : null;

      // If amount or details changed, create a fresh donation record
      if (!donationId) {
        donationId = await createDonationRequest(token);
      }

      const orderData = await createPaymentOrder(donationId, token);

      const onPaid = async (paymentResponse) => {
        if (paymentHandlerStartedRef.current) return;
        paymentHandlerStartedRef.current = true;
        setBusy(true);
        setError("");
        setSuccess("");

        try {
          const verified = await verifyPayment(
            donationId,
            paymentResponse,
            token
          );

          const isVerifiedPaid =
            verified.paymentStatus === "paid" ||
            verified.donation?.paymentStatus === "paid" ||
            verified.success === true;

          if (!isVerifiedPaid) {
            throw new Error(
              verified.message ||
                "The backend has not confirmed successful payment."
            );
          }

          setPaidDonationId(donationId);
          setPendingDonationId(null);
          pendingDonationSnapshotRef.current = null;

          if (files.length > 0) {
            setSuccess(
              "Payment verified successfully. Uploading your selected media..."
            );
            await uploadPaidMedia(donationId, token);
          } else {
            setSuccess(
              "Payment successful! Your occasion donation is complete and saved."
            );
            resetForm();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        } catch (verificationError) {
          console.error("Payment verification error:", verificationError);
          setError(
            `Payment verification could not be confirmed: ${verificationError.message}. Do not pay again yet. Check your donation history or contact DWJD support.`
          );
        } finally {
          checkoutRef.current = null;
          setBusy(false);
        }
      };

      const testHint =
        paymentMode === "test"
          ? isNativeApp
            ? " Payments are in TEST mode: choose Netbanking, any bank, then tap Success (or test card 4386 2894 0766 0153)."
            : " Payments are in TEST mode, so real UPI apps and cards will not work. Use UPI ID success@razorpay or test card 4386 2894 0766 0153."
          : "";

      const options = {
        key: razorpayKey,
        amount: orderData.order.amount,
        currency: orderData.order.currency || "INR",
        name: "DWJD",
        description: `Donation for ${form.occasionType}`,
        order_id: orderData.order.id,
        prefill: orderData.prefill || {
          name: form.recipientName,
          email: form.recipientEmail,
          contact: form.recipientPhone,
        },
        theme: {
          color: "#4ade80",
        },
      };

      // Android app: Razorpay's native checkout. The web checkout hides UPI
      // inside the app's WebView and its bank pages need pop-ups.
      if (isNativeApp) {
        const result = await NativeRazorpay.open(options);
        if (result?.razorpay_payment_id) {
          await onPaid(result);
        } else {
          setBusy(false);
          setError(
            result?.cancelled
              ? "Payment was cancelled. You can change details or retry payment."
              : `${result?.description || "Payment failed. Your donation request remains saved. You can try again."}${testHint}`
          );
        }
        return;
      }

      const razorpayLoaded = await loadRazorpay();
      if (!razorpayLoaded || !window.Razorpay) {
        throw new Error(
          "Unable to load Razorpay checkout. Check your internet connection and try again."
        );
      }

      const checkout = new window.Razorpay({
        ...options,
        modal: {
          ondismiss: () => {
            checkoutRef.current = null;
            setBusy(false);
            if (!paymentHandlerStartedRef.current) {
              setError(
                "Payment was cancelled. You can change details or retry payment."
              );
            }
          },
        },
        handler: onPaid,
      });

      checkoutRef.current = checkout;

      checkout.on("payment.failed", (response) => {
        const reason =
          response.error?.description ||
          "Payment failed. Your donation request remains saved. You can try again.";
        setError(`${reason}${testHint}`);
        checkoutRef.current = null;
        setBusy(false);
      });

      checkout.open();
    } catch (requestError) {
      console.error("Donation submission error:", requestError);
      setError(
        requestError.message || "Something went wrong. Please try again."
      );
      checkoutRef.current = null;
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // --------------------------------------------------
  // DERIVED UI STATE
  // --------------------------------------------------

  const selectedOccasion = OCCASIONS.find(
    (item) => item.name === form.occasionType
  );

  const visibleOccasions = useMemo(() => {
    const q = occasionQuery.trim().toLowerCase();
    if (!q) return OCCASIONS;
    return OCCASIONS.filter((item) => item.name.toLowerCase().includes(q));
  }, [occasionQuery]);

  const messageIdeas = useMemo(
    () => buildMessageIdeas(form),
    [form.recipientName, form.occasionType] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const formattedAmount = Number(form.amount || 0).toLocaleString("en-IN");
  const isPaid = Boolean(paidDonationId);
  const locked = busy || isPaid;

  const amountNumber = Number(form.amount);
  const amountValid =
    Number.isSafeInteger(amountNumber) &&
    amountNumber >= 1 &&
    amountNumber <= 1000000;

  const stepsDone = useMemo(() => {
    const occasion = Boolean(
      form.occasionType &&
        form.occasionTitle.trim() &&
        form.occasionDate &&
        form.scheduledWishTime
    );
    const recipient = Boolean(
      form.recipientName.trim() &&
        (form.recipientEmail.trim() || form.recipientPhone.trim()) &&
        form.recipientContactConsent
    );
    const donation = amountValid;
    const confirm = form.termsAccepted;
    return { occasion, recipient, donation, confirm };
  }, [form, amountValid]);

  const completed = Object.values(stepsDone).filter(Boolean).length;
  const progress = (completed / 4) * 100;
  const readyToPay = completed === 4;

  const ctaDisabled =
    busy || uploadingMedia || keyLoading || isPaid || !razorpayKey;

  const ctaContent =
    busy || uploadingMedia ? (
      <>
        <LoaderCircle size={19} className="md-spin" />
        {uploadingMedia ? "Uploading media..." : "Processing..."}
      </>
    ) : keyLoading ? (
      <>
        <LoaderCircle size={19} className="md-spin" />
        Preparing payment...
      </>
    ) : (
      <>
        <Wallet size={19} />
        {pendingDonationId ? "Retry payment" : `Pay ₹${formattedAmount}`}
        <ArrowRight size={18} />
      </>
    );

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 16, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const item = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay: 0.1 + i * 0.07 },
  });

  const stepLabels = [
    ["Occasion", stepsDone.occasion],
    ["Recipient", stepsDone.recipient],
    ["Donation", stepsDone.donation],
    ["Confirm", stepsDone.confirm],
  ];

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="md-root">
      <style>{CSS}</style>

      {/* celebration */}
      <AnimatePresence>
        {celebrate && !reduceMotion && (
          <div className="md-confetti" aria-hidden="true">
            {["🎉", "💚", "✨", "🎁", "🌟", "💐", "🎊", "💚", "✨", "🎉", "🌻", "💫"].map((emoji, i) => (
              <motion.span
                key={i}
                style={{ left: `${6 + i * 8}%` }}
                initial={{ y: "100vh", opacity: 0, rotate: 0, scale: 0.6 }}
                animate={{ y: "-20vh", opacity: [0, 1, 1, 0], rotate: (i % 2 ? 1 : -1) * 40, scale: 1 }}
                transition={{ duration: 2.4 + (i % 4) * 0.3, delay: i * 0.06, ease: "easeOut" }}
              >
                {emoji}
              </motion.span>
            ))}
          </div>
        )}
      </AnimatePresence>

      <div className="md-wrap">
        {/* BACK */}
        <motion.button
          type="button"
          onClick={() => navigate("/afterlogin/donate")}
          className="md-btn md-btn-glass md-btn-sm md-back"
          {...item(0)}
        >
          <ArrowLeft size={16} />
          Back to donation types
        </motion.button>

        {/* HERO */}
        <header className="md-hero">
          <motion.div
            className="md-badge"
            animate={reduceMotion ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <Sparkles size={26} />
          </motion.div>
          <motion.p className="md-eyebrow" {...item(1)}>Give in someone's name</motion.p>
          <motion.h1 className="md-title" {...item(2)}>
            Turn a special day into <span>a gift that lasts.</span>
          </motion.h1>
          <motion.p className="md-lead" {...item(3)}>
            Donate on behalf of someone you care about. We'll deliver a personal greeting with your
            message and memories at the exact time you choose.
          </motion.p>

          <motion.ol className="md-steps" aria-label="Progress" {...item(4)}>
            {stepLabels.map(([label, done], i) => (
              <li key={label} className={`md-step ${done ? "done" : ""}`}>
                <span className="md-dot">
                  {done ? <Check size={14} strokeWidth={3.5} /> : i + 1}
                </span>
                <span className="l">{label}</span>
              </li>
            ))}
          </motion.ol>
        </header>

        {/* BANNERS */}
        <AnimatePresence initial={false}>
          {keyLoading && (
            <motion.div
              key="keyloading"
              className="md-banner info"
              role="status"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            >
              <LoaderCircle className="md-spin md-banner-icon" size={19} />
              <div className="md-banner-body">Preparing secure payment...</div>
            </motion.div>
          )}

          {error && (
            <Banner key={`err-${error}`} tone="error" icon={AlertCircle} onClose={() => setError("")} reduceMotion={reduceMotion}>
              {error}
            </Banner>
          )}

          {success && (
            <Banner key={`ok-${success}`} tone="success" icon={CheckCircle2} reduceMotion={reduceMotion}>
              {success}
            </Banner>
          )}
        </AnimatePresence>

        {pendingDonationId && !paidDonationId && (
          <motion.div
            className="md-banner warn md-split"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="md-banner-body">
              <span>
                You have an unpaid request for ₹
                {Number(
                  pendingDonationSnapshotRef.current?.amount || form.amount
                ).toLocaleString("en-IN")}
                . If you changed the amount or details, continue to generate a new payment.
              </span>
              <span className="md-mini-text">Request ID: {pendingDonationId}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPendingDonationId(null);
                pendingDonationSnapshotRef.current = null;
              }}
              className="md-btn md-btn-warn md-btn-sm"
            >
              Start a new request
            </button>
          </motion.div>
        )}

        {paidDonationId && (
          <motion.div
            className="md-glass md-paid"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="md-paid-row">
              <span className="md-paid-icon">
                <Check size={24} strokeWidth={3} />
              </span>
              <div>
                <h3 className="md-h3">Payment verified</h3>
                <p className="md-paid-text">
                  Your donation is saved. If the media upload didn't finish, retry it below. You won't be charged again.
                </p>
                <p className="md-mini-text">Donation ID: {paidDonationId}</p>
              </div>
            </div>

            {files.length > 0 && (
              <button
                type="button"
                onClick={retryMediaUpload}
                disabled={uploadingMedia || busy}
                className="md-btn md-btn-primary md-retry"
              >
                {uploadingMedia ? (
                  <>
                    <LoaderCircle size={18} className="md-spin" />
                    Uploading media...
                  </>
                ) : (
                  <>
                    <Upload size={18} />
                    Retry media upload
                  </>
                )}
              </button>
            )}
          </motion.div>
        )}

        <form onSubmit={submitDonation} noValidate={false}>
          <div className="md-layout">
            {/* ============ MAIN COLUMN ============ */}
            <div className="md-main">
              {/* 01 Occasion */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="1"
                  title="Choose the occasion"
                  subtitle="Pick the moment you're celebrating and when the greeting should arrive."
                  done={stepsDone.occasion}
                />

                <div className="md-field md-search">
                  <Search size={17} />
                  <input
                    className="md-input"
                    type="search"
                    value={occasionQuery}
                    onChange={(e) => setOccasionQuery(e.target.value)}
                    placeholder="Search occasions"
                    aria-label="Search occasions"
                  />
                </div>

                <div role="radiogroup" aria-label="Occasion" className="md-occasions">
                  <AnimatePresence mode="popLayout">
                    {visibleOccasions.map((occasion) => {
                      const active = form.occasionType === occasion.name;

                      return (
                        <motion.button
                          type="button"
                          role="radio"
                          aria-checked={active}
                          key={occasion.name}
                          layout={!reduceMotion}
                          initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.92 }}
                          whileHover={reduceMotion || locked ? undefined : { y: -3 }}
                          whileTap={reduceMotion || locked ? undefined : { scale: 0.96 }}
                          disabled={locked}
                          onClick={() => handleOccasionSelect(occasion.name)}
                          className={`md-occasion ${active ? "active" : ""}`}
                        >
                          {active && (
                            <motion.span
                              className="md-occasion-tick"
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ type: "spring", stiffness: 400, damping: 18 }}
                            >
                              <Check size={12} strokeWidth={3.5} />
                            </motion.span>
                          )}
                          <span className="md-occasion-emoji">{occasion.emoji}</span>
                          <span className="md-occasion-name">{occasion.name}</span>
                        </motion.button>
                      );
                    })}
                  </AnimatePresence>
                </div>
                {visibleOccasions.length === 0 && (
                  <p className="md-mini-text" style={{ marginTop: 12 }}>
                    No occasion matches. Choose “Other” to describe your own.
                  </p>
                )}

                <div style={{ marginTop: 24 }}>
                  <FormField label="Occasion title" required hint={`${form.occasionTitle.length}/100`}>
                    <input
                      name="occasionTitle"
                      value={form.occasionTitle}
                      onChange={updateField}
                      disabled={locked}
                      maxLength={100}
                      placeholder="e.g. Celebrating Rahul's birthday"
                      className="md-input md-input-plain"
                      required
                    />
                  </FormField>
                </div>

                <div className="md-grid2" style={{ marginTop: 18 }}>
                  <FormField label="Occasion date" required>
                    <IconInput icon={CalendarDays}>
                      <input
                        type="date"
                        name="occasionDate"
                        min={today}
                        value={form.occasionDate}
                        onChange={updateField}
                        disabled={locked}
                        required
                        className="md-input"
                      />
                    </IconInput>
                  </FormField>

                  <FormField label="Delivery time (IST)" required>
                    <IconInput icon={Clock}>
                      <input
                        type="time"
                        name="scheduledWishTime"
                        value={form.scheduledWishTime}
                        onChange={updateField}
                        disabled={locked}
                        required
                        className="md-input"
                      />
                    </IconInput>
                  </FormField>
                </div>

                <div className="md-chips" aria-label="Quick date and time">
                  {DATE_CHIPS.map((chip) => {
                    const value = addDaysString(today, chip.days);
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={locked}
                        className={`md-chip ${form.occasionDate === value ? "active" : ""}`}
                        onClick={() => setFieldValue("occasionDate", value)}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                  <span className="md-chip-sep" aria-hidden="true" />
                  {TIME_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      disabled={locked}
                      className={`md-chip ${form.scheduledWishTime === chip.value ? "active" : ""}`}
                      onClick={() => setFieldValue("scheduledWishTime", chip.value)}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </Panel>

              {/* 02 Recipient */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="2"
                  title="Who is it for?"
                  subtitle="Add the recipient and at least one way to reach them."
                  done={stepsDone.recipient}
                />

                <div className="md-grid2">
                  <FormField label="Recipient name" required>
                    <IconInput icon={User}>
                      <input
                        name="recipientName"
                        value={form.recipientName}
                        onChange={updateField}
                        disabled={locked}
                        placeholder="Full name"
                        maxLength={100}
                        required
                        className="md-input"
                      />
                    </IconInput>
                  </FormField>

                  <FormField label="Your dedication" hint="Shown on the greeting">
                    <IconInput icon={Heart}>
                      <input
                        name="dedicationName"
                        value={form.dedicationName}
                        onChange={updateField}
                        disabled={locked}
                        placeholder="With love, Priya"
                        maxLength={100}
                        className="md-input"
                      />
                    </IconInput>
                  </FormField>

                  <FormField label="Recipient email">
                    <IconInput icon={Mail}>
                      <input
                        type="email"
                        name="recipientEmail"
                        value={form.recipientEmail}
                        onChange={updateField}
                        disabled={locked}
                        placeholder="name@example.com"
                        maxLength={150}
                        className="md-input"
                      />
                    </IconInput>
                  </FormField>

                  <FormField label="Recipient phone">
                    <IconInput icon={Phone}>
                      <input
                        type="tel"
                        name="recipientPhone"
                        value={form.recipientPhone}
                        onChange={updateField}
                        disabled={locked}
                        placeholder="+91 98765 43210"
                        maxLength={20}
                        className="md-input"
                      />
                    </IconInput>
                  </FormField>
                </div>

                <p className="md-mini-text" style={{ marginTop: 12 }}>
                  Email or phone — one is enough.
                </p>

                <div style={{ marginTop: 20 }}>
                  <Checkbox
                    name="recipientContactConsent"
                    checked={form.recipientContactConsent}
                    onChange={updateField}
                    disabled={locked}
                  >
                    I have permission to share the recipient's contact details with DWJD to deliver this greeting.
                  </Checkbox>
                </div>
              </Panel>

              {/* 03 Donation */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="3"
                  title="Set your donation"
                  subtitle="Choose a suggested amount or enter your own."
                  done={stepsDone.donation}
                />

                <div className="md-amounts">
                  {AMOUNTS.map((amount) => {
                    const active = Number(form.amount) === amount;

                    return (
                      <motion.button
                        key={amount}
                        type="button"
                        aria-pressed={active}
                        disabled={locked}
                        onClick={() => handleAmountSelect(amount)}
                        whileHover={reduceMotion || locked ? undefined : { y: -3 }}
                        whileTap={reduceMotion || locked ? undefined : { scale: 0.96 }}
                        className={`md-amount ${active ? "active" : ""}`}
                      >
                        ₹{amount.toLocaleString("en-IN")}
                      </motion.button>
                    );
                  })}
                </div>

                <FormField label="Custom amount (INR)" required hint="₹1 – ₹10,00,000">
                  <IconInput icon={IndianRupee}>
                    <input
                      type="number"
                      name="amount"
                      value={form.amount}
                      onChange={updateField}
                      disabled={locked}
                      min="1"
                      max="1000000"
                      step="1"
                      placeholder="Enter amount"
                      required
                      className="md-input md-input-big"
                    />
                  </IconInput>
                </FormField>

                <div style={{ marginTop: 20 }}>
                  <FormField label="Personal message" hint={`${form.donorMessage.length}/1000`}>
                    <textarea
                      name="donorMessage"
                      value={form.donorMessage}
                      onChange={updateField}
                      disabled={locked}
                      rows={4}
                      maxLength={1000}
                      placeholder="Write something they'll remember..."
                      className="md-input md-input-plain md-textarea"
                    />
                  </FormField>

                  <div className="md-ideas">
                    <span className="md-ideas-label">
                      <Sparkles size={14} /> Need ideas?
                    </span>
                    {messageIdeas.map((idea, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={locked}
                        className="md-chip md-idea"
                        onClick={() => setFieldValue("donorMessage", idea.slice(0, 1000))}
                      >
                        Idea {i + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md-label" style={{ marginTop: 22 }} role="group" aria-labelledby="md-music-label">
                  <span className="md-label-row">
                    <span id="md-music-label">
                      <Music size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                      Background music
                    </span>
                    <span className="md-hint-inline">Optional · tap to preview</span>
                  </span>
                  <div className="md-ideas" style={{ marginTop: 4 }}>
                    {WISH_MUSIC_OPTIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        disabled={locked}
                        aria-pressed={form.wishMusic === option.id}
                        className={`md-chip ${form.wishMusic === option.id ? "active" : ""}`}
                        onClick={() => chooseWishMusic(option.id)}
                      >
                        {option.emoji} {option.label}
                        {previewingMusic === option.id && " ♪"}
                      </button>
                    ))}
                  </div>

                  <input
                    ref={songInputRef}
                    type="file"
                    accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.weba"
                    onChange={handleSongFile}
                    disabled={locked}
                    className="md-file"
                  />

                  {songFile ? (
                    <div className={`md-song ${form.wishMusic === "custom" ? "active" : ""}`}>
                      <button
                        type="button"
                        className="md-song-main"
                        disabled={locked}
                        aria-pressed={form.wishMusic === "custom"}
                        onClick={() => chooseWishMusic("custom")}
                      >
                        <span className="md-song-icon">
                          <Music size={16} />
                        </span>
                        <span className="md-song-text">
                          <span className="md-song-name">{songFile.name}</span>
                          <span className="md-mini-text">
                            Your song · {formatBytes(songFile.size)}
                            {previewingMusic === "custom" ? " · playing ♪" : " · tap to preview"}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={removeSong}
                        disabled={locked}
                        aria-label={`Remove ${songFile.name}`}
                        className="md-song-x"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="md-song-add"
                      disabled={locked}
                      onClick={() => songInputRef.current?.click()}
                    >
                      <Upload size={15} />
                      Upload your own song from this device
                      <span className="md-mini-text">MP3, M4A, AAC, OGG, WAV · up to 15 MB</span>
                    </button>
                  )}

                  <p className="md-music-note">
                    {form.wishMusic === "none"
                      ? "The wishes page will open without music."
                      : form.wishMusic === "custom"
                        ? "Your song plays when they open your wish. If it can't play on their device, the occasion's tune plays instead."
                        : form.wishMusic === "auto"
                          ? "If you skip this, a tune that suits the occasion plays when they open your wish."
                          : "This tune plays softly when they open your wish. They can mute it anytime."}
                    {previewingMusic && (
                      <button type="button" className="md-music-stop" onClick={stopMusicPreview}>
                        Stop preview
                      </button>
                    )}
                  </p>
                </div>
              </Panel>

              {/* 04 Media */}
              <Panel reduceMotion={reduceMotion}>
                <SectionHeading
                  number="4"
                  title="Add photos or videos"
                  subtitle="Include memories to make the greeting more personal."
                  optional
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  multiple
                  onChange={handleFiles}
                  disabled={locked}
                  className="md-file"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!locked) setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  disabled={locked}
                  className={`md-drop ${dragging ? "drag" : ""}`}
                >
                  <span className="md-drop-icon">
                    <Upload size={25} />
                  </span>
                  <span className="md-drop-title">
                    {dragging ? "Drop to add" : "Click to browse or drag files here"}
                  </span>
                  <span className="md-mini-text">
                    JPG, PNG, WEBP, MP4, WEBM, MOV · up to {MAX_FILES} files
                  </span>
                  <span className="md-mini-text">50 MB per file, 100 MB in total</span>
                </button>

                {previews.length > 0 && (
                  <div className="md-previews">
                    <AnimatePresence>
                      {previews.map((preview, index) => (
                        <motion.div
                          key={`${preview.name}-${index}`}
                          className="md-preview"
                          initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                        >
                          {preview.type.startsWith("image/") ? (
                            <img src={preview.url} alt={preview.name} />
                          ) : (
                            <video src={preview.url} controls />
                          )}

                          <button
                            type="button"
                            onClick={() => removeFile(index)}
                            disabled={locked}
                            aria-label={`Remove ${preview.name}`}
                            className="md-preview-x"
                          >
                            <Trash2 size={15} />
                          </button>

                          <div className="md-preview-meta">
                            {!preview.type.startsWith("image/") && <Film size={12} />}
                            <span className="md-preview-name">{preview.name}</span>
                            <span>{formatBytes(preview.size)}</span>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}

                <p className="md-secure-note">
                  <ShieldCheck size={15} />
                  Your files stay in your browser until payment is verified. Only then does DWJD upload them to Google Drive.
                </p>
              </Panel>

              {/* Confirmation */}
              <Panel reduceMotion={reduceMotion}>
                <div className="md-heading">
                  <span className={`md-num ${stepsDone.confirm ? "done" : ""}`}>
                    <ShieldCheck size={22} />
                  </span>
                  <div className="md-heading-text">
                    <h3 className="md-h2">Review and confirm</h3>
                    <p className="md-sub">Check your details before you pay.</p>
                  </div>
                </div>

                <Checkbox
                  name="termsAccepted"
                  checked={form.termsAccepted}
                  onChange={updateField}
                  disabled={locked}
                >
                  I confirm the information I provided is accurate and I agree to DWJD's donation terms and review process.
                </Checkbox>
              </Panel>
            </div>

            {/* ============ SUMMARY COLUMN ============ */}
            <aside className="md-side">
              <motion.div className="md-glass md-summary" {...item(5)}>
                <div className="md-greeting">
                  <div className="md-greeting-top">
                    <span className="md-greeting-gift">
                      <Gift size={22} />
                    </span>
                    <span className="md-chip-static">Greeting preview</span>
                  </div>

                  <motion.div
                    key={form.occasionType}
                    className="md-greeting-emoji"
                    aria-hidden="true"
                    initial={reduceMotion ? false : { scale: 0.5, rotate: -14, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 280, damping: 16 }}
                  >
                    {selectedOccasion?.emoji}
                  </motion.div>

                  <h3 className="md-greeting-title">{form.occasionType}</h3>

                  <p className="md-greeting-text">
                    {form.occasionTitle || "A special moment deserves a special gesture."}
                  </p>

                  {form.donorMessage.trim() && (
                    <p className="md-greeting-quote">“{form.donorMessage.trim().slice(0, 140)}{form.donorMessage.trim().length > 140 ? "…" : ""}”</p>
                  )}

                  {(form.recipientName || form.dedicationName) && (
                    <div className="md-greeting-for">
                      {form.recipientName && (
                        <p>
                          For <strong>{form.recipientName}</strong>
                        </p>
                      )}
                      {form.dedicationName && <p className="md-dedication">{form.dedicationName}</p>}
                    </div>
                  )}
                </div>

                <div className="md-summary-body">
                  <div className="md-progress">
                    <div className="md-progress-row">
                      <span>{readyToPay ? "Ready to pay" : `${completed} of 4 steps complete`}</span>
                      <span>{Math.round(progress)}%</span>
                    </div>
                    <div className="md-bar" aria-hidden="true">
                      <motion.div
                        className="md-bar-fill"
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>

                  <dl className="md-rows">
                    {[
                      ["Recipient", form.recipientName || "Not added"],
                      ["Date", form.occasionDate ? prettyDate(form.occasionDate) : "Not selected"],
                      ["Delivery", form.scheduledWishTime ? `${form.scheduledWishTime} IST` : "Not selected"],
                      ["Media", `${files.length} file${files.length === 1 ? "" : "s"}`],
                      [
                        "Music",
                        form.wishMusic === "custom" && songFile
                          ? "Your song"
                          : WISH_MUSIC_OPTIONS.find((o) => o.id === form.wishMusic)?.label || "Match the occasion",
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="md-total">
                    <span>Total donation</span>
                    <motion.span
                      key={formattedAmount}
                      className="md-total-amount"
                      initial={reduceMotion ? false : { scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 300, damping: 18 }}
                    >
                      ₹{formattedAmount}
                    </motion.span>
                  </div>

                  {!paidDonationId && (
                    <button
                      type="submit"
                      disabled={ctaDisabled}
                      className={`md-btn md-btn-primary md-cta ${readyToPay && !ctaDisabled ? "ready" : ""}`}
                    >
                      {ctaContent}
                    </button>
                  )}

                  {paidDonationId && files.length === 0 && (
                    <div className="md-done">
                      <CheckCircle2 size={19} />
                      Payment completed
                    </div>
                  )}

                  {paymentMode === "test" && (
                    <div className="md-testmode" role="note">
                      <strong>Test mode: no real money is charged.</strong>
                      <span>
                        Real UPI apps and cards won't work. In the Razorpay
                        window use:
                      </span>
                      <ul>
                        {isNativeApp ? (
                          <li>
                            Netbanking: pick any bank, then tap Success on the
                            demo bank page (easiest in the app)
                          </li>
                        ) : (
                          <li>
                            UPI ID <code>success@razorpay</code> (or{" "}
                            <code>failure@razorpay</code> to test a failure)
                          </li>
                        )}
                        <li>
                          Card <code>4386 2894 0766 0153</code>, any future
                          expiry, any CVV, then tap Success
                        </li>
                        {isNativeApp ? (
                          <li>UPI: shows your UPI apps (GPay, PhonePe...) when they're installed</li>
                        ) : (
                          <li>Netbanking: pick any bank, then tap Success</li>
                        )}
                      </ul>
                    </div>
                  )}

                  <div className="md-secure">
                    <ShieldCheck size={15} />
                    Secure payment by Razorpay
                    {paymentMode === "test" ? " (test mode)" : ""}
                  </div>
                </div>
              </motion.div>

              <motion.div className="md-glass md-next" {...item(6)}>
                <div className="md-next-head">
                  <span className="md-next-icon">
                    <PartyPopper size={20} />
                  </span>
                  <h3 className="md-h3">What happens next</h3>
                </div>

                <ol className="md-timeline">
                  {NEXT_STEPS.map((text, index) => (
                    <motion.li
                      key={text}
                      initial={reduceMotion ? false : { opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.08 }}
                    >
                      <span className="md-timeline-dot">{index + 1}</span>
                      <span>{text}</span>
                    </motion.li>
                  ))}
                </ol>
              </motion.div>

              <p className="md-fine">
                Payment doesn't guarantee approval. Rejected requests are refunded; timing depends on your payment provider and bank.
              </p>
            </aside>
          </div>

          {/* Bottom action bar */}
          <motion.div
            className="md-glass md-bottom"
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="md-fine" style={{ textAlign: "left", margin: 0 }}>
              By continuing, you agree to the donation terms. Your request is saved even if payment is cancelled or fails, and media is uploaded only after payment is verified.
            </p>

            <button type="submit" disabled={ctaDisabled} className="md-btn md-btn-primary md-cta-wide">
              {ctaContent}
            </button>
          </motion.div>
        </form>

        <footer className="md-footer">© {new Date().getFullYear()} DWJD. Made with care.</footer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Styles: transparent root so the Afterlogin gradient, orbs and grain */
/* show through the whole page. Content is as wide as the navbar.      */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.md-root{position:relative;width:100%;padding:38px 16px 100px;background:transparent;color:#f5f5f5;font-family:'DM Sans',system-ui,Arial,sans-serif;overflow-x:clip}
.md-root *,.md-root *::before,.md-root *::after{box-sizing:border-box}
.md-root button{font-family:inherit}
.md-wrap{position:relative;z-index:1;width:100%;max-width:1240px;margin:0 auto}

.md-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.md-glass{background:#141414}}

.md-spin{animation:mdSpin .8s linear infinite}
@keyframes mdSpin{to{transform:rotate(360deg)}}

/* Hero */
.md-back{margin-bottom:22px}
.md-hero{text-align:center;max-width:780px;margin:0 auto 34px}
.md-badge{width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 20px;color:#ffffff;
  background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.md-eyebrow{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#4ade80;margin:0 0 10px}
.md-title{font-size:clamp(32px,5.6vw,58px);line-height:1.08;margin:0 0 14px;font-weight:800;letter-spacing:-.03em}
.md-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.md-lead{margin:0 auto 26px;max-width:560px;color:#a3a3a3;font-size:15px;line-height:1.75}

/* Steps */
.md-steps{display:flex;align-items:flex-start;margin:0 auto;padding:0;list-style:none;max-width:560px}
.md-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.md-step:not(:last-child)::after{content:"";position:absolute;top:14px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;border-radius:2px;background:#1a1a1a;transition:background .4s}
.md-step.done:not(:last-child)::after{background:#16a34a}
.md-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.md-step.done .md-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.md-step .l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.md-step.done .l{color:#f5f5f5}

/* Banners */
.md-banner{display:flex;align-items:flex-start;gap:12px;margin-bottom:18px;padding:14px 16px;border-radius:18px;border:1px solid;font-size:14px;line-height:1.65;
  -webkit-backdrop-filter:none;backdrop-filter:none;overflow:hidden}
.md-banner.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}
.md-banner.success{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.md-banner.info{color:#2dd4bf;background:rgba(20,184,166,.12);border-color:rgba(20,184,166,.35)}
.md-banner.warn{color:#fbbf24;background:rgba(245,158,11,.12);border-color:rgba(245,158,11,.35)}
.md-banner-icon{margin-top:2px;flex-shrink:0}
.md-banner-body{flex:1;min-width:0}
.md-banner-x{border:0;background:none;color:inherit;opacity:.6;padding:4px;border-radius:8px;cursor:pointer;transition:opacity .2s,background .2s}
.md-banner-x:hover{opacity:1;background:#1a1a1a}
.md-split{align-items:center;justify-content:space-between;flex-wrap:wrap}
.md-mini-text{display:block;margin-top:4px;font-size:12px;color:#a3a3a3;line-height:1.6}

.md-paid{margin-bottom:22px;padding:24px;border-radius:26px;border-color:rgba(34,197,94,.35)}
.md-paid-row{display:flex;gap:16px;align-items:flex-start}
.md-paid-icon{display:grid;place-items:center;width:50px;height:50px;flex-shrink:0;border-radius:50%;color:#ffffff;background:#16a34a;animation:mdRing 1.6s ease-out infinite}
@keyframes mdRing{0%{box-shadow:0 0 0 0 rgba(22,163,74,0.15)}100%{box-shadow:0 0 0 16px rgba(22,163,74,0)}}
.md-h3{margin:0;font-size:18px;font-weight:800}
.md-paid-text{margin:6px 0 0;color:#d4d4d4;font-size:14px;line-height:1.65}
.md-retry{margin-top:18px}

/* Layout */
.md-layout{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:26px;align-items:start}
.md-main{display:flex;flex-direction:column;gap:22px;min-width:0}
.md-panel{position:relative;border-radius:28px;padding:clamp(20px,3.6vw,34px)}
.md-panel::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.md-panel>*{position:relative}

.md-heading{display:flex;align-items:flex-start;gap:16px;margin-bottom:24px}
.md-num{display:grid;place-items:center;width:44px;height:44px;flex-shrink:0;border-radius:15px;font-size:15px;font-weight:800;color:#d4d4d4;
  background:#1a1a1a;border:1px solid #262626;transition:all .35s}
.md-num.done{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 0 22px rgba(34,197,94,0.22)}
.md-heading-text{flex:1;min-width:0}
.md-heading-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.md-h2{margin:0;font-size:clamp(20px,2.6vw,26px);font-weight:800;letter-spacing:-.02em}
.md-tag{padding:3px 10px;border-radius:99px;font-size:11px;font-weight:700;color:#a3a3a3;border:1px solid #262626}
.md-sub{margin:6px 0 0;color:#a3a3a3;font-size:14px;line-height:1.6}

/* Fields */
.md-label{display:block;min-width:0;font-size:13px;font-weight:700;color:#d4d4d4}
.md-label-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.md-req{margin-left:3px;color:#4ade80}
.md-hint-inline{font-size:12px;font-weight:400;color:#737373}
.md-field{position:relative}
.md-field>svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#737373;transition:color .25s;pointer-events:none}
.md-field:focus-within>svg{color:#4ade80}
.md-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;color-scheme:dark;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.md-input::placeholder{color:#737373}
.md-input:hover:not(:disabled){border-color:#262626}
.md-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.md-input:disabled{opacity:.55;cursor:not-allowed}
.md-input-plain{padding-left:14px}
.md-input-big{font-size:18px;font-weight:800}
.md-textarea{resize:none;line-height:1.6}
.md-search{margin-bottom:14px}
.md-grid2{display:grid;grid-template-columns:1fr 1fr;gap:18px}

/* Chips */
.md-chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px}
.md-chip{border-radius:99px;padding:8px 13px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;background:#141414;border:1px solid #262626;transition:background .25s,color .25s,transform .15s}
.md-chip:hover:not(:disabled){background:#1a1a1a}
.md-chip:active:not(:disabled){transform:scale(.97)}
.md-chip:disabled{opacity:.5;cursor:not-allowed}
.md-chip.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 10px 24px -10px rgba(34,197,94,0.24)}
.md-chip-sep{width:1px;height:20px;background:#222222;margin:0 4px}
.md-chip-static{padding:5px 11px;border-radius:99px;font-size:11px;font-weight:700;color:#d4d4d4;background:#1a1a1a;border:1px solid #262626}
.md-music-note{margin-top:10px;font-size:12px;line-height:1.6;color:#737373}
.md-song-add{margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;width:100%;padding:12px 14px;border:1px dashed rgba(74,222,128,.45);border-radius:14px;background:rgba(74,222,128,.06);color:#d4d4d4;font-size:13px;font-weight:600;cursor:pointer;text-align:left;transition:background .2s,border-color .2s}
.md-song-add:hover:not(:disabled){background:rgba(74,222,128,.12);border-color:#4ade80}
.md-song-add .md-mini-text{flex-basis:100%;margin-left:23px}
.md-song-add:disabled{opacity:.5;cursor:not-allowed}
.md-song{margin-top:12px;display:flex;align-items:center;gap:6px;padding:6px;border:1px solid rgba(255,255,255,.12);border-radius:14px;background:rgba(255,255,255,.03)}
.md-song.active{border-color:#4ade80;background:rgba(74,222,128,.08)}
.md-song-main{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:6px;border:0;background:none;color:inherit;text-align:left;cursor:pointer}
.md-song-icon{flex:none;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;background:rgba(74,222,128,.15);color:#4ade80}
.md-song-text{min-width:0;display:flex;flex-direction:column;gap:2px}
.md-song-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:13px;font-weight:700;color:#f5f5f5}
.md-song-x{flex:none;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border:0;border-radius:10px;background:rgba(248,113,113,.12);color:#f87171;cursor:pointer}
.md-song-x:disabled,.md-song-main:disabled{opacity:.5;cursor:not-allowed}
.md-music-stop{margin-left:8px;padding:0;border:0;background:none;font-size:12px;font-weight:700;color:#4ade80;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
.md-ideas{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}
.md-ideas-label{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#4ade80}

/* Occasions */
.md-occasions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.md-occasion{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:92px;padding:12px 8px;border-radius:18px;text-align:center;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s}
.md-occasion:hover:not(:disabled){background:#1a1a1a;border-color:#262626}
.md-occasion:disabled{opacity:.6;cursor:not-allowed}
.md-occasion.active{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35);box-shadow:0 0 0 4px rgba(34,197,94,0.04),0 16px 36px -16px rgba(34,197,94,0.24)}
.md-occasion-emoji{font-size:26px;line-height:1}
.md-occasion-name{font-size:12px;font-weight:700;line-height:1.3}
.md-occasion-tick{position:absolute;top:8px;right:8px;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;color:#ffffff;background:#16a34a;box-shadow:0 0 12px rgba(34,197,94,0.24)}

/* Amounts */
.md-amounts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:20px}
.md-amount{padding:16px 6px;border-radius:16px;font-size:14px;font-weight:800;cursor:pointer;color:#d4d4d4;background:#141414;border:1px solid #262626;transition:background .25s,color .25s,border-color .25s,box-shadow .25s}
.md-amount:hover:not(:disabled){background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.md-amount:disabled{opacity:.6;cursor:not-allowed}
.md-amount.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 14px 30px -12px rgba(34,197,94,0.24)}

/* Checkbox */
.md-check{display:flex;align-items:flex-start;gap:14px;padding:15px 16px;border-radius:18px;cursor:pointer;font-size:14px;line-height:1.65;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,border-color .25s,color .25s}
.md-check:hover{border-color:#262626}
.md-check.on{color:#f5f5f5;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.md-check input{position:absolute;opacity:0;pointer-events:none}
.md-box{display:grid;place-items:center;width:22px;height:22px;margin-top:2px;flex-shrink:0;border-radius:7px;color:#f5f5f5;background:#1a1a1a;border:1px solid #262626;transition:all .25s}
.md-check.on .md-box{background:#16a34a;border-color:transparent;box-shadow:0 0 14px rgba(34,197,94,0.22)}
.md-check input:focus-visible+.md-box{box-shadow:0 0 0 4px rgba(22,163,74,0.09)}

/* Media */
.md-file{display:none}
.md-drop{display:flex;width:100%;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:36px 18px;border-radius:22px;text-align:center;cursor:pointer;color:#f5f5f5;
  background:rgba(34,197,94,.10);border:2px dashed rgba(34,197,94,.35);transition:background .25s,border-color .25s,transform .25s}
.md-drop:hover:not(:disabled){background:rgba(34,197,94,.10);border-color:#16a34a}
.md-drop:disabled{opacity:.6;cursor:not-allowed}
.md-drop.drag{background:rgba(34,197,94,.10);border-color:#16a34a;transform:scale(1.01)}
.md-drop-icon{display:grid;place-items:center;width:58px;height:58px;margin-bottom:12px;border-radius:18px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);transition:transform .25s}
.md-drop:hover:not(:disabled) .md-drop-icon{transform:translateY(-4px)}
.md-drop-title{font-size:15px;font-weight:800}
.md-previews{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:18px}
.md-preview{position:relative;overflow:hidden;border-radius:18px;background:#141414;border:1px solid #262626}
.md-preview img,.md-preview video{display:block;width:100%;height:140px;object-fit:cover}
.md-preview-x{position:absolute;top:8px;right:8px;display:grid;place-items:center;padding:8px;border:0;border-radius:10px;color:#f5f5f5;cursor:pointer;background:rgba(0,0,0,.65);transition:background .2s}
.md-preview-x:hover:not(:disabled){background:#dc2626}
.md-preview-x:disabled{opacity:.5}
.md-preview-meta{display:flex;align-items:center;gap:8px;padding:9px 12px;font-size:11px;color:#a3a3a3;background:#141414}
.md-preview-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.md-secure-note{display:flex;align-items:flex-start;gap:8px;margin:18px 0 0;font-size:12px;line-height:1.7;color:#4ade80}
.md-secure-note svg{flex-shrink:0;margin-top:3px}

/* Summary */
.md-side{display:flex;flex-direction:column;gap:18px;position:sticky;top:118px;min-width:0}
.md-summary{overflow:hidden;border-radius:28px;border-color:rgba(34,197,94,.35)}
.md-greeting{position:relative;padding:24px 24px 26px;overflow:hidden;background:#141414}
.md-greeting-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
.md-greeting-gift{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:#4ade80;background:#1a1a1a;border:1px solid #262626}
.md-greeting-emoji{margin-bottom:10px;font-size:52px;line-height:1}
.md-greeting-title{margin:0;font-size:24px;font-weight:800;letter-spacing:-.02em;line-height:1.2}
.md-greeting-text{margin:8px 0 0;color:#d4d4d4;font-size:14px;line-height:1.65;overflow-wrap:anywhere}
.md-greeting-quote{margin:14px 0 0;padding:12px 14px;border-radius:14px;font-size:13px;font-style:italic;line-height:1.65;color:#4ade80;background:#141414;border:1px solid #262626;overflow-wrap:anywhere}
.md-greeting-for{margin-top:16px;padding-top:14px;border-top:1px solid #262626;font-size:14px;color:#d4d4d4}
.md-greeting-for p{margin:0}
.md-greeting-for strong{color:#f5f5f5}
.md-dedication{margin-top:4px!important;font-style:italic;color:#4ade80}
.md-summary-body{padding:22px 24px 22px;border-top:1px solid #222222;background:rgba(0,0,0,.65)}
.md-progress{margin-bottom:20px}
.md-progress-row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:12px;font-weight:600;color:#d4d4d4}
.md-bar{height:7px;border-radius:99px;background:#1a1a1a;overflow:hidden}
.md-bar-fill{height:100%;border-radius:99px;background:#16a34a;box-shadow:0 0 14px rgba(34,197,94,0.24)}
.md-rows{margin:0;display:grid;gap:12px;font-size:14px}
.md-rows>div{display:flex;align-items:center;justify-content:space-between;gap:14px}
.md-rows dt{margin:0;color:#a3a3a3}
.md-rows dd{margin:0;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
.md-total{display:flex;align-items:flex-end;justify-content:space-between;margin-top:18px;padding-top:18px;border-top:1px dashed #262626;font-size:14px;font-weight:700;color:#d4d4d4}
.md-total-amount{font-size:32px;font-weight:800;letter-spacing:-.02em;background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.md-cta{width:100%;margin-top:20px;padding:17px;font-size:15px}
.md-cta.ready{animation:mdReady 1.8s ease-out infinite}
@keyframes mdReady{0%{box-shadow:0 14px 34px -10px rgba(22,163,74,0.16),0 0 0 0 rgba(22,163,74,0.15)}100%{box-shadow:0 14px 34px -10px rgba(22,163,74,0.16),0 0 0 14px rgba(22,163,74,0)}}
.md-done{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:20px;padding:15px;border-radius:16px;font-size:14px;font-weight:800;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.md-secure{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;font-size:12px;color:#a3a3a3}
.md-secure svg{color:#4ade80}
.md-testmode{display:flex;flex-direction:column;gap:6px;margin-top:14px;padding:12px 14px;border-radius:14px;font-size:12px;line-height:1.6;color:#fde68a;background:rgba(234,179,8,.08);border:1px solid rgba(234,179,8,.35)}
.md-testmode strong{color:#facc15;font-size:13px}
.md-testmode ul{margin:0;padding-left:18px}
.md-testmode code{padding:1px 5px;border-radius:6px;background:#1a1a1a;color:#fef08a;font-size:11.5px}

/* Next steps */
.md-next{padding:24px;border-radius:26px}
.md-next-head{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.md-next-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.md-timeline{position:relative;margin:0;padding:0;list-style:none;display:grid;gap:16px}
.md-timeline::before{content:"";position:absolute;left:13px;top:12px;bottom:12px;width:2px;border-radius:2px;background:#262626}
.md-timeline li{position:relative;display:flex;align-items:center;gap:14px;font-size:14px;color:#d4d4d4}
.md-timeline-dot{position:relative;z-index:1;display:grid;place-items:center;width:28px;height:28px;flex-shrink:0;border-radius:50%;font-size:12px;font-weight:800;color:#4ade80;background:#141414;border:1px solid rgba(34,197,94,.35)}
.md-fine{margin:0;padding:0 8px;text-align:center;font-size:12px;line-height:1.7;color:#737373}

/* Bottom bar */
.md-bottom{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-top:26px;padding:22px 26px;border-radius:26px}
.md-cta-wide{flex-shrink:0;padding:16px 30px;font-size:15px}

.md-footer{margin-top:40px;text-align:center;font-size:12px;color:#737373}

/* Buttons */
.md-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:9px;border:0;border-radius:14px;
  padding:13px 18px;font-size:14px;font-weight:800;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.md-btn:active:not(:disabled){transform:scale(.98)}
.md-btn:disabled{opacity:.55;cursor:not-allowed}
.md-btn:focus-visible,.md-chip:focus-visible,.md-occasion:focus-visible,.md-amount:focus-visible,.md-drop:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.md-btn-sm{padding:10px 14px;font-size:13px}
.md-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.md-btn-glass:hover:not(:disabled){background:#222222}
.md-btn-warn{color:#fbbf24;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.35)}
.md-btn-warn:hover{background:rgba(245,158,11,.22)}
.md-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.md-btn-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.md-btn-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);background:none;transition:transform .8s}
.md-btn-primary:hover:not(:disabled)::after{transform:translateX(120%)}

/* Confetti */
.md-confetti{position:fixed;inset:0;z-index:2000;pointer-events:none;overflow:hidden}
.md-confetti span{position:absolute;bottom:0;font-size:28px}

@media (max-width:1020px){
  .md-layout{grid-template-columns:1fr}
  .md-side{position:static}
}
@media (max-width:760px){
  .md-occasions{grid-template-columns:repeat(2,minmax(0,1fr))}
  .md-amounts{grid-template-columns:repeat(3,minmax(0,1fr))}
  .md-previews{grid-template-columns:repeat(2,minmax(0,1fr))}
  .md-bottom{flex-direction:column-reverse;align-items:stretch}
  .md-cta-wide{width:100%}
}
@media (max-width:560px){
  .md-root{padding:26px 11px 80px}
  .md-grid2{grid-template-columns:1fr}
  .md-heading{gap:12px}
  .md-steps .l{font-size:10px}
  .md-summary-body,.md-greeting{padding-left:18px;padding-right:18px}
}
@media (prefers-reduced-motion:reduce){
  .md-root *,.md-root *::before,.md-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
