import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BASE_URL } from "./api.js";

const initialForm = {
  brand_name: "",
  company_name: "",
  contact_person: "",
  contact_email: "",
  contact_phone: "",
  company_website: "",
  title: "",
  description: "",
  promotion_type: "banner",
  target_url: "",
  placement: "home_page",
  start_date: "",
  end_date: "",
  amount_paid: "",
  currency: "INR",
  collaboration_type: "paid_promotion",
};

const BANNER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

const formatSize = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

// ==========================================
// STYLES (self-contained, no Tailwind needed)
// ==========================================
const CSS = `
.pq-page{position:relative;min-height:100vh;padding:32px 16px 56px;overflow:hidden;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif;background:#141414}
.pq-orb{position:fixed;border-radius:50%;filter:blur(80px);pointer-events:none}
.pq-grain{position:fixed;inset:0;pointer-events:none;opacity:.5;
  background-image:none;background-size:24px 24px;
  -webkit-mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%);mask-image:radial-gradient(ellipse at center,#000 25%,transparent 75%)}
.pq-wrap{position:relative;z-index:2;max-width:960px;margin:0 auto}

.pq-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.pq-glass{background:#141414}}

.pq-hero{position:relative;isolation:isolate;border-radius:28px;padding:clamp(24px,5vw,44px);margin-bottom:20px;overflow:hidden}
.pq-hero::before,.pq-panel::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;
  background:#141414}
.pq-badge{display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:7px 14px;font-size:12px;font-weight:800;
  letter-spacing:.14em;text-transform:uppercase;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.pq-title{font-size:clamp(28px,5vw,42px);line-height:1.1;margin:18px 0 12px;font-weight:800;letter-spacing:-.02em}
.pq-sub{max-width:620px;color:#d4d4d4;font-size:15px;line-height:1.7;margin:0}
.pq-chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.pq-chip{font-size:12px;font-weight:600;color:#d4d4d4;padding:7px 13px;border-radius:999px;
  background:#141414;border:1px solid #262626}

.pq-steps{display:flex;margin:0 0 20px;padding:18px 20px;border-radius:20px;list-style:none}
.pq-step{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
.pq-step:not(:last-child)::after{content:"";position:absolute;top:13px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;border-radius:2px;background:#1a1a1a}
.pq-step.done:not(:last-child)::after{background:#16a34a}
.pq-dot{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:800;
  background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.pq-step.done .pq-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.pq-step .l{font-size:11px;font-weight:600;color:#a3a3a3;transition:color .4s}
.pq-step.done .l{color:#f5f5f5}

.pq-panel{position:relative;isolation:isolate;border-radius:26px;padding:clamp(20px,4vw,34px);margin-bottom:20px}
.pq-h2{display:flex;align-items:center;gap:12px;margin:0 0 22px;font-size:18px;font-weight:800}
.pq-num{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;font-size:14px;font-weight:800;color:#ffffff;
  background:#16a34a;box-shadow:0 6px 18px -6px rgba(34,197,94,0.24)}

.pq-grid{display:grid;grid-template-columns:1fr;gap:18px}
@media(min-width:768px){.pq-grid{grid-template-columns:1fr 1fr}.pq-span2{grid-column:1/-1}}
.pq-label{display:block;font-size:13px;font-weight:700;color:#d4d4d4}
.pq-req{margin-left:4px;color:#f87171}
.pq-input{display:block;width:100%;box-sizing:border-box;margin-top:8px;border-radius:14px;padding:14px;font-size:14px;color:#f5f5f5;outline:none;
  font-family:inherit;background:#141414;border:1px solid #262626;color-scheme:dark;
  transition:border-color .25s,background .25s,box-shadow .25s}
.pq-input::placeholder{color:#737373}
.pq-input:hover{border-color:#262626}
.pq-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.pq-input:-webkit-autofill{-webkit-text-fill-color:#f5f5f5;-webkit-box-shadow:0 0 0 40px rgba(0,0,0,0.40) inset;caret-color:#f5f5f5}
textarea.pq-input{resize:vertical;min-height:110px;line-height:1.6}
select.pq-input{appearance:none;-webkit-appearance:none;padding-right:42px;cursor:pointer;
  background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='#0f172a' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>");
  background-repeat:no-repeat;background-position:right 14px center}
select.pq-input option{background:#141414;color:#f5f5f5}

.pq-drop{margin-top:8px;border-radius:16px;padding:18px;cursor:pointer;text-align:center;outline:none;
  background:#141414;border:1.5px dashed #262626;transition:all .25s}
.pq-drop:hover,.pq-drop:focus-visible,.pq-drop.over{border-color:#16a34a;background:rgba(34,197,94,.10)}
.pq-drop:focus-visible{box-shadow:0 0 0 4px rgba(22,163,74,0.054)}
.pq-drop.has{text-align:left;border-style:solid;border-color:rgba(34,197,94,.35)}
.pq-drop .ico{width:42px;height:42px;margin:0 auto 8px;border-radius:12px;display:grid;place-items:center;font-size:20px;
  background:#1a1a1a;border:1px solid #262626}
.pq-drop strong{display:block;font-size:13px}
.pq-drop small{display:block;margin-top:4px;color:#a3a3a3;font-size:12px}
.pq-file{display:flex;align-items:center;gap:12px}
.pq-thumb{width:54px;height:54px;flex-shrink:0;border-radius:12px;overflow:hidden;display:grid;place-items:center;font-size:22px;
  background:#1a1a1a;border:1px solid #262626}
.pq-thumb img{width:100%;height:100%;object-fit:cover}
.pq-fname{flex:1;min-width:0}
.pq-fname b{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#4ade80}
.pq-fname span{font-size:12px;color:#a3a3a3}
.pq-rm{width:34px;height:34px;flex-shrink:0;border-radius:10px;font-size:18px;color:#f5f5f5;cursor:pointer;
  background:#1a1a1a;border:1px solid #262626;transition:background .2s}
.pq-rm:hover{background:rgba(239,68,68,.2)}

.pq-note{margin-top:20px;padding:13px 16px;border-radius:14px;font-size:12.5px;line-height:1.65;color:#fbbf24;
  background:rgba(249,115,22,.12);border:1px solid rgba(245,158,11,.35)}

.pq-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:15px 24px;font-size:14px;font-weight:800;font-family:inherit;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.pq-btn:active:not(:disabled){transform:scale(.98)}
.pq-btn:disabled{cursor:not-allowed;opacity:.55}
.pq-btn:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.pq-primary{color:#ffffff;background:#16a34a;
  box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.pq-primary:hover:not(:disabled){box-shadow:0 18px 40px -10px rgba(22,163,74,0.16),inset 0 1px 0 rgba(255,255,255,0)}
.pq-primary::after{content:"";position:absolute;inset:0;transform:translateX(-120%);
  background:none;transition:transform .8s}
.pq-primary:hover:not(:disabled)::after{transform:translateX(120%)}
.pq-ghost{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.pq-ghost:hover:not(:disabled){background:#222222}
.pq-actions{display:flex;flex-direction:column-reverse;gap:12px;justify-content:flex-end;padding-top:6px}
@media(min-width:640px){.pq-actions{flex-direction:row}}

.pq-msg{display:flex;gap:12px;align-items:flex-start;margin-bottom:20px;padding:16px 18px;border-radius:18px;font-size:14px;line-height:1.6;border:1px solid;
  -webkit-backdrop-filter:none;backdrop-filter:none}
.pq-msg.success{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.pq-msg.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}
.pq-msg svg{flex-shrink:0;margin-top:1px}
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

function Field({ label, required, children, className = "" }) {
  return (
    <label className={`pq-label ${className}`}>
      {label}
      {required && <span className="pq-req">*</span>}
      {children}
    </label>
  );
}

// Drag-and-drop file picker (still a normal file input underneath)
function DropZone({ label, file, onFile, onReject, accepts, icon, hint }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!file) {
      if (inputRef.current) inputRef.current.value = "";
      setPreviewUrl("");
      return undefined;
    }
    if (!file.type.startsWith("image/")) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = () => inputRef.current?.click();

  const handleDrop = (event) => {
    event.preventDefault();
    setOver(false);
    const dropped = event.dataTransfer.files?.[0];
    if (!dropped) return;
    if (!accepts.includes(dropped.type)) {
      onReject(`That file type is not supported for "${label}". ${hint}`);
      return;
    }
    onFile(dropped);
  };

  return (
    <div>
      <span className="pq-label">{label}</span>
      <div
        className={`pq-drop ${over ? "over" : ""} ${file ? "has" : ""}`}
        role="button"
        tabIndex={0}
        onClick={pick}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            pick();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          accept={accepts.join(",")}
          onChange={(event) => onFile(event.target.files?.[0] || null)}
        />

        {file ? (
          <div className="pq-file">
            <div className="pq-thumb">{previewUrl ? <img src={previewUrl} alt="Selected file preview" /> : icon}</div>
            <div className="pq-fname">
              <b>{file.name}</b>
              <span>Selected · {formatSize(file.size)}</span>
            </div>
            <button
              type="button"
              className="pq-rm"
              aria-label={`Remove ${file.name}`}
              onClick={(event) => {
                event.stopPropagation();
                onFile(null);
              }}
            >
              ×
            </button>
          </div>
        ) : (
          <>
            <div className="ico" aria-hidden>{icon}</div>
            <strong>Drop a file here or click to browse</strong>
            <small>{hint}</small>
          </>
        )}
      </div>
    </div>
  );
}

export default function PromotionRequest() {
  const reduceMotion = useReducedMotion();

  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [bannerFile, setBannerFile] = useState(null);
  const [videoFile, setVideoFile] = useState(null);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  // Bring the status message into view after submit or a validation error
  useEffect(() => {
    if (error || success) window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }, [error, success, reduceMotion]);

  const resetForm = () => {
    setForm(initialForm);
    setBannerFile(null);
    setVideoFile(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (new Date(form.end_date) <= new Date(form.start_date)) {
      setError("End date and time must be after the start date and time.");
      return;
    }
    if (bannerFile && bannerFile.size > 5 * 1024 * 1024) {
      setError("The banner image must be 5 MB or smaller.");
      return;
    }
    if (videoFile && videoFile.size > 50 * 1024 * 1024) {
      setError("The campaign video must be 50 MB or smaller.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();

      Object.entries({
        ...form,
        amount_paid: String(Number(form.amount_paid)),
        start_date: new Date(form.start_date).toISOString(),
        end_date: new Date(form.end_date).toISOString(),
      }).forEach(([key, value]) => {
        payload.append(key, value == null ? "" : String(value));
      });

      if (bannerFile) payload.append("banner", bannerFile);
      if (videoFile) payload.append("video", videoFile);

      const response = await fetch(`${BASE_URL}/advertisements/request`, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: payload,
      });

      const text = await response.text();
      let data;
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(`Server returned an unexpected response (HTTP ${response.status}).`);
      }

      if (!response.ok) {
        throw new Error(data.message || `Could not submit promotion (HTTP ${response.status}).`);
      }

      setSuccess(
        data.message ||
          "Your brand promotion request has been submitted. DWJD will review it and contact you."
      );
      resetForm();
    } catch (err) {
      setError(err.message || "Could not submit your promotion request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ------------------------------------------
  // Progress
  // ------------------------------------------
  const filled = (...keys) => keys.every((key) => String(form[key]).trim() !== "");
  const steps = [
    { label: "Brand & contact", done: filled("brand_name", "company_name", "contact_person", "contact_email", "contact_phone") },
    { label: "Creative & placement", done: filled("title", "description") },
    { label: "Schedule & budget", done: filled("start_date", "end_date", "amount_paid") },
  ];

  const orb = (props) =>
    reduceMotion
      ? {}
      : { animate: props, transition: { duration: 18, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" } };

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 22 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, delay: 0.1 + i * 0.1, ease: [0.22, 1, 0.36, 1] },
  });

  const status = error || success;

  return (
    <main className="pq-page">
      <style>{CSS}</style>

      <motion.div className="pq-orb" style={{ width: 480, height: 480, top: "-10%", left: "-10%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, 90], y: [0, 60] })} />
      <motion.div className="pq-orb" style={{ width: 540, height: 540, bottom: "-18%", right: "-12%", background: "rgba(34,197,94,.16)" }} {...orb({ x: [0, -80], y: [0, -70] })} />
      <motion.div className="pq-orb" style={{ width: 300, height: 300, top: "45%", right: "18%", background: "rgba(20,184,166,.12)" }} {...orb({ x: [0, -60], y: [0, 80] })} />
      <div className="pq-grain" />

      <div className="pq-wrap">
        {/* HERO */}
        <motion.header className="pq-glass pq-hero" {...rise(0)}>
          <div className="pq-badge">DWJD · Brand partnerships</div>
          <h1 className="pq-title">Promote your brand with DWJD</h1>
          <p className="pq-sub">
            Tell us about your company and campaign. Our team will review your proposal and get in touch.
          </p>
          <div className="pq-chips">
            <span className="pq-chip">Banner and video campaigns</span>
            <span className="pq-chip">Choose your placement</span>
            <span className="pq-chip">Proposal only, no payment yet</span>
          </div>
        </motion.header>

        {/* STATUS MESSAGE */}
        <AnimatePresence mode="wait">
          {status && (
            <motion.div
              key={status}
              role={error ? "alert" : "status"}
              className={`pq-msg ${error ? "error" : "success"}`}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={
                error && !reduceMotion
                  ? { opacity: 1, y: 0, scale: 1, x: [0, -7, 7, -4, 4, 0] }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.4 }}
            >
              {error ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <motion.path d="m8 12.5 3 3 5-6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.2 }} />
                </svg>
              )}
              <span>{status}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PROGRESS */}
        <motion.ol className="pq-glass pq-steps" aria-label="Form progress" {...rise(1)}>
          {steps.map((step, i) => (
            <li key={step.label} className={`pq-step ${step.done ? "done" : ""}`}>
              <span className="pq-dot">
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

        <form onSubmit={submit}>
          {/* 1 */}
          <motion.section className="pq-glass pq-panel" {...rise(2)}>
            <h2 className="pq-h2"><span className="pq-num">1</span>Brand and contact details</h2>
            <div className="pq-grid">
              <Field label="Brand name" required>
                <input className="pq-input" name="brand_name" value={form.brand_name} onChange={update} required maxLength={120} placeholder="Your brand name" />
              </Field>
              <Field label="Company name" required>
                <input className="pq-input" name="company_name" value={form.company_name} onChange={update} required maxLength={160} placeholder="Registered company name" />
              </Field>
              <Field label="Contact person" required>
                <input className="pq-input" name="contact_person" value={form.contact_person} onChange={update} required maxLength={120} placeholder="Marketing or partnership contact" />
              </Field>
              <Field label="Business email" required>
                <input className="pq-input" type="email" name="contact_email" value={form.contact_email} onChange={update} required placeholder="name@company.com" />
              </Field>
              <Field label="Contact phone" required>
                <input className="pq-input" type="tel" name="contact_phone" value={form.contact_phone} onChange={update} required maxLength={30} placeholder="+91…" />
              </Field>
              <Field label="Company website">
                <input className="pq-input" type="url" name="company_website" value={form.company_website} onChange={update} placeholder="https://company.com" />
              </Field>
            </div>
          </motion.section>

          {/* 2 */}
          <motion.section className="pq-glass pq-panel" {...rise(3)}>
            <h2 className="pq-h2"><span className="pq-num">2</span>Promotion creative and placement</h2>
            <div className="pq-grid">
              <Field label="Campaign title" required>
                <input className="pq-input" name="title" value={form.title} onChange={update} required maxLength={180} placeholder="Campaign title" />
              </Field>
              <Field label="Promotion type" required>
                <select className="pq-input" name="promotion_type" value={form.promotion_type} onChange={update}>
                  <option value="banner">Banner</option>
                  <option value="sponsored_post">Sponsored post</option>
                  <option value="video">Video</option>
                  <option value="product_promotion">Product promotion</option>
                  <option value="brand_awareness">Brand awareness</option>
                </select>
              </Field>
              <Field label="Campaign description" required className="pq-span2">
                <textarea className="pq-input" name="description" value={form.description} onChange={update} required rows={4} maxLength={3000} placeholder="Describe your campaign…" />
              </Field>

              <DropZone
                label="Upload banner / image (optional)"
                file={bannerFile}
                onFile={setBannerFile}
                onReject={setError}
                accepts={BANNER_TYPES}
                icon="🖼️"
                hint="JPG, PNG, or WEBP · maximum 5 MB"
              />
              <DropZone
                label="Upload campaign video (optional)"
                file={videoFile}
                onFile={setVideoFile}
                onReject={setError}
                accepts={VIDEO_TYPES}
                icon="🎬"
                hint="MP4, WEBM, or MOV · maximum 50 MB"
              />

              <Field label="Click-through destination URL">
                <input className="pq-input" type="url" name="target_url" value={form.target_url} onChange={update} placeholder="https://brand.com/offer" />
              </Field>
              <Field label="Requested placement" required>
                <select className="pq-input" name="placement" value={form.placement} onChange={update}>
                  <option value="home_page">Home page</option>
                  <option value="donation_page">Donation page</option>
                  <option value="pickup_page">Pickup page</option>
                  <option value="rider_dashboard">Rider dashboard</option>
                  <option value="all_pages">All pages</option>
                </select>
              </Field>
            </div>
          </motion.section>

          {/* 3 */}
          <motion.section className="pq-glass pq-panel" {...rise(4)}>
            <h2 className="pq-h2"><span className="pq-num">3</span>Schedule and budget</h2>
            <div className="pq-grid">
              <Field label="Requested start date and time" required>
                <input className="pq-input" type="datetime-local" name="start_date" value={form.start_date} onChange={update} required />
              </Field>
              <Field label="Requested end date and time" required>
                <input className="pq-input" type="datetime-local" name="end_date" value={form.end_date} onChange={update} required />
              </Field>
              <Field label="Proposed campaign budget (INR)" required>
                <input className="pq-input" type="number" name="amount_paid" value={form.amount_paid} onChange={update} required min="0" step="0.01" placeholder="e.g. 25000" />
              </Field>
              <Field label="Collaboration type">
                <select className="pq-input" name="collaboration_type" value={form.collaboration_type} onChange={update}>
                  <option value="paid_promotion">Paid promotion</option>
                  <option value="sponsorship">Sponsorship</option>
                  <option value="brand_partnership">Brand partnership</option>
                </select>
              </Field>
            </div>

            <p className="pq-note">
              Submitting this form is a proposal, not payment confirmation or approval. DWJD will contact you to confirm terms and payment.
            </p>

            <div className="pq-actions" style={{ marginTop: 24 }}>
              <button type="button" className="pq-btn pq-ghost" onClick={resetForm} disabled={submitting}>
                Reset form
              </button>
              <button type="submit" className="pq-btn pq-primary" disabled={submitting} style={{ padding: "15px 30px" }}>
                {submitting ? (
                  <>
                    <Spinner /> Submitting…
                  </>
                ) : (
                  "Submit promotion request →"
                )}
              </button>
            </div>
          </motion.section>
        </form>
      </div>
    </main>
  );
}