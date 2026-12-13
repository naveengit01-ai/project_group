import { BASE_URL, authHeaders } from "../../../api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import CatIcon from "../../../components/CatIcon";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useReducedMotion,
} from "framer-motion";



/* Dark-theme status colours (lime / teal / sky family + amber + violet) */
const STATUS_META = {
  not_picked: { label: "Pending", color: "#fbbf24", rgb: "180,83,9", icon: "clock", progress: 0 },
  picked: { label: "Picked Up", color: "#2dd4bf", rgb: "15,118,110", icon: "truck", progress: 1 },
  collected: { label: "Collected", color: "#a5b4fc", rgb: "67,56,202", icon: "package", progress: 2 },
  delivered: { label: "Delivered", color: "#4ade80", rgb: "21,128,61", icon: "check", progress: 3 },
  cancelled: { label: "Cancelled", color: "#f87171", rgb: "185,28,28", icon: "clock", progress: -1 },
};

const ACTIVE_STATUSES = ["not_picked", "picked", "collected"];


const FILTERS = [
  { key: "all", label: "All requests" },
  { key: "not_picked", label: "Pending" },
  { key: "picked", label: "Picked up" },
  { key: "collected", label: "Collected" },
  { key: "delivered", label: "Delivered" },
];

const STEPS = [
  { key: "not_picked", label: "Pending" },
  { key: "picked", label: "Picked up" },
  { key: "collected", label: "Collected" },
  { key: "delivered", label: "Delivered" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function Icon({ name, size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  const paths = {
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    truck: <><path d="M3 6h12v12H3z" /><path d="M15 10h4l3 4v4h-7" /><circle cx="7.5" cy="18" r="1.5" /><circle cx="18.5" cy="18" r="1.5" /></>,
    package: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M12 13v9M3 8v10l9 4 9-4V8" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    box: <><path d="M4 7 12 3l8 4v10l-8 4-8-4V7Z" /><path d="m4 7 8 4 8-4M12 11v10" /></>,
    refresh: <><path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.5-3" /></>,
    search: <><circle cx="10.8" cy="10.8" r="7" /><path d="m16 16 5 5" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    alert: <><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 9v5M12 17h.01" /></>,
    wallet: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 9h18M16 14h2" /></>,
  };

  return <svg {...common}>{paths[name] || paths.box}</svg>;
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(value) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not scheduled";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function prettyStatus(value) {
  if (!value) return "Not available";
  return String(value).replace(/[_-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Only completed Razorpay payments belong in the money-donation history.
function isSuccessfulPayment(item) {
  const paymentStatus = String(
    item?.paymentStatus ?? item?.payment_status ?? item?.razorpayPaymentStatus ?? ""
  )
    .trim()
    .toLowerCase();

  return ["paid", "success", "successful", "captured", "payment_successful"].includes(paymentStatus);
}

function CountUp({ value, reduceMotion }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion) {
      setShown(value);
      return;
    }
    if (!inView) return;
    const controls = animate(0, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, inView, reduceMotion]);

  return <span ref={ref}>{shown}</span>;
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function MyRequests() {
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [moneyRequests, setMoneyRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [moneyLoading, setMoneyLoading] = useState(false);
  const [moneyLoaded, setMoneyLoaded] = useState(false);

  const [resending, setResending] = useState(null);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [moneyError, setMoneyError] = useState("");
  const [notice, setNotice] = useState("");

  const [moneyExpanded, setMoneyExpanded] = useState(false);

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  }, []);

  const getToken = () => localStorage.getItem("token");

  // Existing regular donation API - preserved.
  const fetchRequests = useCallback(async () => {
    if (!user?.email) {
      setError("Please sign in to view your donation requests.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${BASE_URL}/my-requests`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ email: user.email }),
      });

      const data = await res.json();

      if (!res.ok || data.status !== "success") {
        throw new Error(data.message || "Unable to load your requests.");
      }

      setRequests(Array.isArray(data.requests) ? data.requests : []);
    } catch (err) {
      console.error("Fetch requests error:", err);
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Occasion money donation history - read only.
  const fetchMoneyRequests = useCallback(async () => {
    const token = getToken();

    if (!token) {
      setMoneyError("Please sign in again to view your money donations.");
      setMoneyLoaded(true);
      return;
    }

    setMoneyLoading(true);
    setMoneyError("");

    try {
      const res = await fetch(`${BASE_URL}/api/occasion-donations/my-requests`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to load money donation requests.");
      }

      const list = Array.isArray(data.donations)
        ? data.donations
        : Array.isArray(data.requests)
          ? data.requests
          : [];

      setMoneyRequests(list);
      setMoneyLoaded(true);
    } catch (err) {
      console.error("Money donation history error:", err);
      setMoneyError(err.message || "Unable to load money donations.");
      setMoneyLoaded(true);
    } finally {
      setMoneyLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // Load money donations when the user opens the section.
  useEffect(() => {
    if (moneyExpanded && !moneyLoaded && !moneyLoading) {
      fetchMoneyRequests();
    }
  }, [moneyExpanded, moneyLoaded, moneyLoading, fetchMoneyRequests]);

  // Auto-hide success notice
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  async function resendOtp(donationId) {
    setResending(donationId);
    setNotice("");
    setError("");

    try {
      const res = await fetch(`${BASE_URL}/resend-donation-otp`, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ donation_id: donationId }),
      });

      const data = await res.json();

      if (!res.ok || data.status !== "otp_resent") {
        throw new Error(data.message || data.status || "Unable to resend OTP.");
      }

      setNotice(data.pickup_otp ? `Your new pickup code is ${data.pickup_otp}.` : "A new pickup code was created.");
    } catch (err) {
      console.error("Resend OTP error:", err);
      setError(err.message || "Unable to resend OTP.");
    } finally {
      setResending(null);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      if (filter !== "all" && r.donation_status !== filter) return false;
      if (!q) return true;
      return [r.item_name, r.item_type, r.pickup_location].some((field) =>
        String(field || "").toLowerCase().includes(q)
      );
    });
  }, [requests, filter, query]);

  const stats = useMemo(
    () => [
      { key: "all", label: "Total requests", value: requests.length, icon: "box", color: "#4ade80", rgb: "21,128,61" },
      { key: "not_picked", label: "Awaiting pickup", value: requests.filter((r) => r.donation_status === "not_picked").length, icon: "clock", color: "#fbbf24", rgb: "180,83,9" },
      { key: "picked", label: "Picked up", value: requests.filter((r) => r.donation_status === "picked").length, icon: "truck", color: "#2dd4bf", rgb: "15,118,110" },
      { key: "delivered", label: "Successfully delivered", value: requests.filter((r) => r.donation_status === "delivered").length, icon: "check", color: "#4ade80", rgb: "21,128,61" },
    ],
    [requests]
  );

  const successfulMoneyRequests = useMemo(() => moneyRequests.filter(isSuccessfulPayment), [moneyRequests]);
  const moneyTotal = successfulMoneyRequests.length;
  const moneySum = successfulMoneyRequests.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const rise = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.5, delay: 0.1 + i * 0.07, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <>
      <style>{CSS}</style>

      <main className="mr-root">
        <div className="mr-wrap">
          {/* TOP LINE */}
          <motion.div className="mr-topline" {...rise(0)}>
            <div className="mr-brand">
              <motion.div
                className="mr-brand-icon"
                animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              >
                <Icon name="box" size={22} />
              </motion.div>
              <div>
                DWJD
                <small>Donation platform</small>
              </div>
            </div>

            <button
              type="button"
              className="mr-btn mr-btn-glass"
              onClick={() => {
                fetchRequests();
                if (moneyExpanded) fetchMoneyRequests();
              }}
              disabled={loading || moneyLoading}
            >
              <motion.span
                style={{ display: "grid" }}
                animate={loading || moneyLoading ? { rotate: 360 } : { rotate: 0 }}
                transition={loading || moneyLoading ? { duration: 0.9, repeat: Infinity, ease: "linear" } : { duration: 0.2 }}
              >
                <Icon name="refresh" size={15} />
              </motion.span>
              Refresh
            </button>
          </motion.div>

          {/* HEADING */}
          <motion.header className="mr-heading" {...rise(1)}>
            <p className="mr-eyebrow">
              <span className="mr-eyebrow-dot" />
              Your donation activity
            </p>
            <h1 className="mr-title">
              My <span>Requests.</span>
            </h1>
            <p className="mr-subtitle">
              Follow your donations from pickup to successful delivery. Every contribution makes a difference.
            </p>
          </motion.header>

          {/* ALERTS */}
          <AnimatePresence>
            {error && (
              <motion.div
                key="error"
                className="mr-alert error"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                <Icon name="alert" size={18} />
                <span>{error}</span>
              </motion.div>
            )}
            {notice && (
              <motion.div
                key="notice"
                className="mr-alert success"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <Icon name="check" size={18} />
                <span>{notice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* MONEY DONATION */}
          <motion.section className="mr-glass mr-money-section" {...rise(2)}>
            <button
              type="button"
              className="mr-money-trigger"
              onClick={() => setMoneyExpanded((value) => !value)}
              aria-expanded={moneyExpanded}
              aria-controls="mr-money-content"
            >
              <div className="mr-money-trigger-left">
                <div className="mr-money-icon">
                  <Icon name="wallet" size={23} />
                </div>
                <div>
                  <div className="mr-money-title">Money Donation</div>
                  <div className="mr-money-description">View your occasion donation requests and their results.</div>
                </div>
              </div>

              <div className="mr-money-trigger-right">
                {moneyLoaded && <span className="mr-money-count">{moneyTotal}</span>}
                <span className={`mr-money-chevron ${moneyExpanded ? "open" : ""}`}>
                  <Icon name="arrow" size={17} />
                </span>
              </div>
            </button>

            <AnimatePresence initial={false}>
              {moneyExpanded && (
                <motion.div
                  key="money"
                  id="mr-money-content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  style={{ overflow: "hidden" }}
                >
                  <div className="mr-money-content">
                    <div className="mr-money-toolbar">
                      <div className="mr-money-toolbar-title">
                        Your occasion donation history
                        {moneyLoaded && moneyTotal > 0 && (
                          <span className="mr-money-sum">Total ₹{moneySum.toLocaleString("en-IN")}</span>
                        )}
                      </div>

                      <button type="button" className="mr-link" onClick={fetchMoneyRequests} disabled={moneyLoading}>
                        <Icon name="refresh" size={14} />
                        Refresh
                      </button>
                    </div>

                    {moneyLoading ? (
                      <div className="mr-money-list">
                        <div className="mr-skel" style={{ height: 190 }} />
                        <div className="mr-skel" style={{ height: 190 }} />
                      </div>
                    ) : moneyError ? (
                      <div className="mr-alert error" role="alert" style={{ marginBottom: 0, flexDirection: "column", alignItems: "flex-start" }}>
                        {moneyError}
                        <button type="button" className="mr-btn mr-btn-primary mr-btn-sm" onClick={fetchMoneyRequests}>
                          Try again
                        </button>
                      </div>
                    ) : successfulMoneyRequests.length === 0 ? (
                      <div className="mr-dashed">
                        <strong>No successful money donations yet</strong>
                        Only completed and verified payments will appear here.
                      </div>
                    ) : (
                      <div className="mr-money-list">
                        {successfulMoneyRequests.map((item, index) => {
                          const paymentId =
                            item.razorpayPaymentId ||
                            item.razorpay_payment_id ||
                            item.paymentId ||
                            item.payment_id ||
                            item.payment_reference;

                          return (
                            <motion.article
                              className="mr-money-card"
                              key={item._id || item.id || index}
                              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.4, delay: index * 0.06 }}
                            >
                              <div className="mr-money-card-top">
                                <div>
                                  <div className="mr-money-occasion">
                                    {item.occasionTitle || prettyStatus(item.occasionType) || "Occasion Donation"}
                                  </div>
                                  <div className="mr-money-recipient">For {item.recipientName || "Recipient not specified"}</div>
                                </div>

                                <span className="mr-pill ok">
                                  <Icon name="check" size={12} />
                                  Payment Successful
                                </span>
                              </div>

                              <div className="mr-money-amount">₹{Number(item.amount || 0).toLocaleString("en-IN")}</div>

                              <div className="mr-money-details">
                                <div>
                                  <div className="mr-label">Occasion date</div>
                                  <div className="mr-value">{formatDate(item.occasionDate)}</div>
                                </div>

                                <div>
                                  <div className="mr-label">Paid on</div>
                                  <div className="mr-value">
                                    {formatDateTime(
                                      item.paymentPaidAt || item.payment_paid_at || item.paidAt || item.updatedAt || item.createdAt
                                    )}
                                  </div>
                                </div>

                                {paymentId && (
                                  <div>
                                    <div className="mr-label">Payment ID</div>
                                    <div className="mr-value">{paymentId}</div>
                                  </div>
                                )}

                                {(item.referenceCode || item._id) && (
                                  <div>
                                    <div className="mr-label">Donation reference</div>
                                    <div className="mr-value">{item.referenceCode || item._id}</div>
                                  </div>
                                )}
                              </div>
                            </motion.article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>

          {/* MAIN CONTENT */}
          {loading ? (
            <>
              <div className="mr-stats">
                {[1, 2, 3, 4].map((n) => (
                  <div className="mr-skel" style={{ height: 130 }} key={n} />
                ))}
              </div>
              <div className="mr-skel" style={{ height: 180, marginBottom: 14 }} />
              <div className="mr-skel" style={{ height: 180 }} />
            </>
          ) : error && requests.length === 0 ? (
            <div className="mr-glass mr-empty">
              <div className="mr-empty-icon">
                <Icon name="alert" size={28} />
              </div>
              <div className="mr-empty-title">Unable to load requests</div>
              <p className="mr-empty-text">Please check your connection and try again.</p>
              <button type="button" className="mr-btn mr-btn-primary" style={{ marginTop: 16 }} onClick={fetchRequests}>
                Try again
              </button>
            </div>
          ) : (
            <>
              {/* STATS */}
              <section className="mr-stats" aria-label="Request summary">
                {stats.map((stat, i) => (
                  <motion.button
                    type="button"
                    key={stat.key}
                    className={`mr-glass mr-stat ${filter === stat.key ? "active" : ""}`}
                    style={{ "--accent": stat.color, "--accent-rgb": stat.rgb }}
                    onClick={() => setFilter(stat.key)}
                    aria-pressed={filter === stat.key}
                    aria-label={`Filter ${stat.label}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.25 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                    whileHover={reduceMotion ? undefined : { y: -5 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                  >
                    <span className="mr-stat-icon">
                      <Icon name={stat.icon} size={19} />
                    </span>
                    <span className="mr-stat-number">
                      <CountUp value={stat.value} reduceMotion={reduceMotion} />
                    </span>
                    <span className="mr-stat-label">{stat.label}</span>
                  </motion.button>
                ))}
              </section>

              {/* TOOLBAR */}
              <motion.div className="mr-toolbar" {...rise(5)}>
                <div className="mr-section-title">Donation history</div>
                <div className="mr-count">
                  Showing {filtered.length} of {requests.length}
                </div>
              </motion.div>

              <motion.div className="mr-controls" {...rise(6)}>
                <div className="mr-field">
                  <Icon name="search" size={18} />
                  <input
                    className="mr-input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search by item or pickup location"
                    aria-label="Search requests"
                  />
                </div>

                <nav className="mr-filters" aria-label="Filter requests">
                  {FILTERS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`mr-filter ${filter === item.key ? "active" : ""}`}
                      onClick={() => setFilter(item.key)}
                      aria-pressed={filter === item.key}
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>
              </motion.div>

              {/* LIST */}
              {requests.length === 0 ? (
                <div className="mr-glass mr-empty">
                  <div className="mr-empty-icon">
                    <Icon name="box" size={28} />
                  </div>
                  <div className="mr-empty-title">No donations yet</div>
                  <p className="mr-empty-text">Your donation requests will appear here once you make your first contribution.</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="mr-glass mr-empty">
                  <div className="mr-empty-icon">
                    <Icon name="search" size={28} />
                  </div>
                  <div className="mr-empty-title">No matching requests</div>
                  <p className="mr-empty-text">There are no requests that match. Try another filter or search.</p>
                  {(filter !== "all" || query) && (
                    <button
                      type="button"
                      className="mr-btn mr-btn-glass"
                      style={{ marginTop: 16 }}
                      onClick={() => {
                        setFilter("all");
                        setQuery("");
                      }}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="mr-list">
                  <AnimatePresence mode="popLayout">
                    {filtered.map((req, index) => {
                      const status = STATUS_META[req.donation_status] || STATUS_META.not_picked;
                      const stepIndex = status.progress;
                      const showResend = req.donation_status === "not_picked" && req.is_verified === false;
                      const percent = Math.round(((stepIndex + 1) / 4) * 100);

                      return (
                        <motion.article
                          key={req._id || index}
                          layout={!reduceMotion}
                          className="mr-glass mr-card"
                          style={{ "--accent": status.color, "--accent-rgb": status.rgb }}
                          initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <div className="mr-card-top">
                            <div className="mr-card-left">
                              <div className="mr-item-icon"><CatIcon kind={req.item_type} size={22} /></div>
                              <div>
                                <div className="mr-item-name">{req.item_name || "Donation"}</div>
                                <div className="mr-item-type">{req.item_type || "Other"} donation</div>
                              </div>
                            </div>

                            <div className="mr-status">
                              <Icon name={status.icon} size={14} />
                              {status.label}
                            </div>
                          </div>

                          <div className="mr-divider" />

                          <div className="mr-progress-heading">
                            <span>DELIVERY PROGRESS</span>
                            <strong>{percent}% complete</strong>
                          </div>

                          <div className="mr-bar" aria-hidden="true">
                            <motion.div
                              className="mr-bar-fill"
                              initial={{ width: 0 }}
                              animate={{ width: `${percent}%` }}
                              transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                            />
                          </div>

                          <ol className="mr-progress">
                            {STEPS.map((step, i) => {
                              const done = i <= stepIndex;
                              return (
                                <li key={step.key} className={`mr-progress-step ${done ? "done" : ""}`}>
                                  <span className="mr-progress-dot">
                                    {done ? (
                                      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="m5 12 5 5 9-10" />
                                      </svg>
                                    ) : (
                                      i + 1
                                    )}
                                  </span>
                                  <span className="mr-progress-label">{step.label}</span>
                                </li>
                              );
                            })}
                          </ol>

                          <div className="mr-meta">
                            <div>
                              <div className="mr-label">Quantity</div>
                              <div className="mr-value">{req.quantity ?? "—"}</div>
                            </div>
                            <div>
                              <div className="mr-label">Price</div>
                              <div className="mr-value">{req.price_type === "free" ? "Free donation" : `₹${req.price_amount ?? 0}`}</div>
                            </div>
                            <div>
                              <div className="mr-label">Created on</div>
                              <div className="mr-value">{formatDate(req.createdAt)}</div>
                            </div>
                            <div>
                              <div className="mr-label">Pickup location</div>
                              <div className="mr-value">{req.pickup_location || "Not specified"}</div>
                            </div>
                          </div>

                          {req.donation_status === "delivered" && req.delivery_proof?.photo_url && (
                            <a
                              href={req.delivery_proof.photo_url}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                marginTop: 14,
                                display: "flex",
                                gap: 12,
                                alignItems: "center",
                                padding: 10,
                                borderRadius: 14,
                                textDecoration: "none",
                                color: "#f5f5f5",
                                background: "rgba(34,197,94,.10)",
                                border: "1px solid rgba(34,197,94,.35)",
                              }}
                            >
                              <img
                                src={req.delivery_proof.photo_url}
                                alt="Delivery photo"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 10, flex: "0 0 84px", background: "#141414" }}
                              />
                              <span style={{ fontSize: 13, lineHeight: 1.5 }}>
                                <b style={{ display: "block", fontSize: 14 }}>📸 Delivery photo</b>
                                {req.delivery_proof.gps_verified ? "📍 GPS verified at the destination" : ""}
                                {req.delivery_proof.ai_checked && req.delivery_proof.ai_verified ? <><br />🤖 AI photo check passed</> : null}
                                {req.delivery_proof.needs_review ? <><br />🕵️ Under admin review</> : null}
                              </span>
                            </a>
                          )}

                          {req.donation_status === "cancelled" && req.cancel_reason && (
                            <p
                              style={{
                                marginTop: 14,
                                padding: "10px 12px",
                                borderRadius: 12,
                                fontSize: 13,
                                background: req.cancelled_by === "rider" ? "#fff7ed" : "#f8fafc",
                                border: `1px solid ${req.cancelled_by === "rider" ? "#fed7aa" : "#e2e8f0"}`,
                                color: req.cancelled_by === "rider" ? "#c2410c" : "#475569",
                              }}
                            >
                              {req.cancelled_by === "rider" ? "⚠️ Cancelled by the rider: " : "Cancelled: "}
                              {req.cancel_reason}
                            </p>
                          )}

                          <button
                            type="button"
                            className={`mr-btn mr-btn-sm ${ACTIVE_STATUSES.includes(req.donation_status) ? "mr-btn-primary" : "mr-btn-glass"}`}
                            style={{ marginTop: 16, marginRight: 8 }}
                            onClick={() => navigate(`/afterlogin/donate/track/${req._id}`)}
                          >
                            {ACTIVE_STATUSES.includes(req.donation_status) ? "📍 Track live" : "View details"}
                          </button>

                          {showResend && (
                            <button
                              type="button"
                              className="mr-btn mr-btn-glass mr-btn-sm"
                              style={{ marginTop: 16 }}
                              disabled={resending === req._id}
                              onClick={() => resendOtp(req._id)}
                            >
                              <Icon name="mail" size={15} />
                              {resending === req._id ? "Creating code..." : "Get a new pickup code"}
                            </button>
                          )}
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </>
          )}

          <footer className="mr-footer">
            © {new Date().getFullYear()} DWJD · Making a difference, one donation at a time.
          </footer>
        </div>
      </main>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Styles: transparent root so the Afterlogin gradient, orbs and grain */
/* show through the whole page (no white block under the navbar).      */
/* ------------------------------------------------------------------ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

.mr-root{position:relative;min-height:calc(100vh - 112px);padding:34px 20px 90px;background:transparent;color:#f5f5f5;
  font-family:'DM Sans',system-ui,Arial,sans-serif}
.mr-root *,.mr-root *::before,.mr-root *::after{box-sizing:border-box}
.mr-root button{font-family:inherit}
.mr-wrap{width:100%;max-width:1120px;margin:0 auto}

.mr-glass{background:#141414;
  -webkit-backdrop-filter:none;backdrop-filter:none;
  border:1px solid #262626;
  box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),inset 0 1px 0 rgba(255,255,255,0)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.mr-glass{background:#141414}}

/* Top line */
.mr-topline{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:32px}
.mr-brand{display:flex;align-items:center;gap:12px;font-size:17px;font-weight:800;letter-spacing:-.5px}
.mr-brand-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:#ffffff;
  background:#16a34a;box-shadow:0 10px 28px -8px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.mr-brand small{display:block;margin-top:2px;color:#a3a3a3;font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}

/* Buttons */
.mr-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:14px;
  padding:12px 16px;font-size:13px;font-weight:800;cursor:pointer;color:#f5f5f5;transition:transform .15s,box-shadow .3s,background .3s,opacity .2s}
.mr-btn:active:not(:disabled){transform:scale(.98)}
.mr-btn:disabled{opacity:.55;cursor:not-allowed}
.mr-btn:focus-visible,.mr-filter:focus-visible,.mr-stat:focus-visible,.mr-money-trigger:focus-visible,.mr-link:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(34,197,94,0.14)}
.mr-btn-glass{background:#1a1a1a;border:1px solid #262626;box-shadow:inset 0 1px 0 rgba(255,255,255,0)}
.mr-btn-glass:hover:not(:disabled){background:#222222}
.mr-btn-primary{color:#ffffff;background:#16a34a;box-shadow:0 14px 34px -10px rgba(34,197,94,0.24),inset 0 1px 0 rgba(255,255,255,0)}
.mr-btn-sm{padding:10px 14px;font-size:12px}
.mr-link{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent;color:#4ade80;font-size:12px;font-weight:800;cursor:pointer;border-radius:8px;padding:4px 6px}
.mr-link:disabled{opacity:.5;cursor:wait}

/* Heading */
.mr-heading{margin-bottom:26px}
.mr-eyebrow{display:inline-flex;align-items:center;gap:8px;margin:0 0 12px;color:#4ade80;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
.mr-eyebrow-dot{width:7px;height:7px;border-radius:50%;background:#16a34a;box-shadow:0 0 12px rgba(34,197,94,0.24);animation:mrPulse 2s infinite}
.mr-title{margin:0;font-size:clamp(34px,5vw,56px);font-weight:800;letter-spacing:-.03em;line-height:1.1}
.mr-title span{background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.mr-subtitle{margin:12px 0 0;max-width:560px;color:#a3a3a3;font-size:15px;line-height:1.7}

/* Alerts */
.mr-alert{display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:12px 15px;border:1px solid;border-radius:14px;font-size:13px;font-weight:600;line-height:1.6;
  -webkit-backdrop-filter:none;backdrop-filter:none}
.mr-alert.error{color:#f87171;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.35)}
.mr-alert.success{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}

/* Money section */
.mr-money-section{margin:0 0 28px;border-radius:24px;overflow:hidden}
.mr-money-trigger{display:flex;width:100%;align-items:center;justify-content:space-between;gap:16px;padding:20px 22px;border:0;background:transparent;color:#f5f5f5;text-align:left;cursor:pointer;transition:background .25s}
.mr-money-trigger:hover{background:#141414}
.mr-money-trigger-left{display:flex;align-items:center;gap:14px;min-width:0}
.mr-money-icon{display:grid;place-items:center;flex-shrink:0;width:48px;height:48px;border-radius:15px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.mr-money-title{font-size:16px;font-weight:800}
.mr-money-description{margin-top:5px;color:#a3a3a3;font-size:12px;line-height:1.5}
.mr-money-trigger-right{display:flex;align-items:center;gap:12px;flex-shrink:0}
.mr-money-count{display:inline-grid;place-items:center;min-width:28px;height:28px;padding:0 9px;border-radius:99px;background:rgba(34,197,94,.10);color:#4ade80;font-size:12px;font-weight:800;border:1px solid rgba(34,197,94,.35)}
.mr-money-chevron{display:grid;place-items:center;width:34px;height:34px;border:1px solid #262626;border-radius:11px;background:#1a1a1a;color:#f5f5f5;transition:transform .3s}
.mr-money-chevron.open{transform:rotate(90deg)}
.mr-money-content{padding:20px 22px 22px;border-top:1px solid #222222}
.mr-money-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px}
.mr-money-toolbar-title{display:flex;align-items:center;flex-wrap:wrap;gap:10px;color:#d4d4d4;font-size:13px;font-weight:800}
.mr-money-sum{padding:4px 10px;border-radius:99px;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35);color:#4ade80;font-size:11px}
.mr-money-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.mr-money-card{min-width:0;padding:18px;border:1px solid #262626;border-radius:18px;background:#141414;transition:border-color .25s,box-shadow .25s}
.mr-money-card:hover{border-color:rgba(34,197,94,.35);box-shadow:0 20px 50px -20px rgba(0,0,0,0.40),0 0 30px -12px rgba(34,197,94,0.18)}
.mr-money-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.mr-money-occasion{font-size:15px;font-weight:800;overflow-wrap:anywhere}
.mr-money-recipient{margin-top:5px;color:#a3a3a3;font-size:12px}
.mr-money-amount{margin:14px 0;font-size:30px;font-weight:800;letter-spacing:-.03em;background:linear-gradient(#16a34a,#16a34a);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.mr-money-details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding-top:14px;border-top:1px solid #222222}
.mr-pill{display:inline-flex;align-items:center;gap:6px;width:fit-content;padding:6px 10px;border:1px solid;border-radius:99px;font-size:10px;font-weight:800;line-height:1.3;flex-shrink:0}
.mr-pill.ok{color:#4ade80;background:rgba(34,197,94,.10);border-color:rgba(34,197,94,.35)}
.mr-dashed{padding:34px 18px;border:1px dashed #262626;border-radius:16px;color:#a3a3a3;text-align:center;font-size:13px;line-height:1.7}
.mr-dashed strong{display:block;margin-bottom:5px;color:#f5f5f5;font-size:14px}

.mr-label{margin-bottom:5px;color:#737373;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.mr-value{overflow-wrap:anywhere;color:#f5f5f5;font-size:13px;font-weight:700;line-height:1.5}

/* Stats */
.mr-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:30px;perspective:1000px}
.mr-stat{position:relative;display:flex;flex-direction:column;align-items:flex-start;min-width:0;padding:20px;border-radius:22px;color:#f5f5f5;text-align:left;cursor:pointer;overflow:hidden;transition:border-color .3s,box-shadow .3s}
.mr-stat::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.mr-stat:hover,.mr-stat.active{border-color:rgba(var(--accent-rgb),.6);box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),0 0 36px -10px rgba(var(--accent-rgb),.5),inset 0 1px 0 rgba(255,255,255,0)}
.mr-stat.active::after{content:"";position:absolute;left:20px;right:20px;bottom:0;height:3px;border-radius:3px 3px 0 0;background:var(--accent);box-shadow:0 0 12px var(--accent)}
.mr-stat-icon{position:relative;display:grid;place-items:center;width:40px;height:40px;margin-bottom:16px;border-radius:13px;color:var(--accent);background:rgba(var(--accent-rgb),.14);border:1px solid rgba(var(--accent-rgb),.4)}
.mr-stat-number{position:relative;font-size:34px;font-weight:800;letter-spacing:-.03em;line-height:1;color:var(--accent)}
.mr-stat-label{position:relative;margin-top:8px;color:#a3a3a3;font-size:12px;font-weight:600;line-height:1.5}

/* Toolbar */
.mr-toolbar{display:flex;justify-content:space-between;align-items:center;gap:15px;margin-bottom:14px}
.mr-section-title{font-size:20px;font-weight:800;letter-spacing:-.02em}
.mr-count{color:#a3a3a3;font-size:12px;font-weight:600}
.mr-controls{display:grid;gap:14px;margin-bottom:22px}
.mr-field{position:relative}
.mr-field svg{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#737373;transition:color .25s;pointer-events:none}
.mr-field:focus-within svg{color:#4ade80}
.mr-input{width:100%;border-radius:14px;padding:14px 14px 14px 42px;font-size:14px;color:#f5f5f5;outline:none;font-family:inherit;
  background:#141414;border:1px solid #262626;transition:border-color .25s,background .25s,box-shadow .25s}
.mr-input::placeholder{color:#737373}
.mr-input:hover{border-color:#262626}
.mr-input:focus{border-color:#16a34a;background:#1a1a1a;box-shadow:0 0 0 4px rgba(34,197,94,0.07),0 8px 24px -10px rgba(34,197,94,0.16)}
.mr-filters{display:flex;flex-wrap:wrap;gap:8px}
.mr-filter{min-height:38px;padding:0 16px;border-radius:99px;font-size:12px;font-weight:700;cursor:pointer;color:#d4d4d4;
  background:#141414;border:1px solid #262626;transition:background .25s,color .25s,transform .15s}
.mr-filter:hover{background:#1a1a1a}
.mr-filter:active{transform:scale(.97)}
.mr-filter.active{color:#ffffff;border-color:transparent;background:#16a34a;box-shadow:0 10px 24px -10px rgba(34,197,94,0.24)}

/* Request cards */
.mr-list{display:flex;flex-direction:column;gap:16px}
.mr-card{position:relative;padding:24px;border-radius:24px;overflow:hidden;transition:border-color .3s,box-shadow .3s}
.mr-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:none}
.mr-card:hover{border-color:rgba(var(--accent-rgb),.5);box-shadow:0 30px 80px -20px rgba(0,0,0,0.40),0 0 40px -14px rgba(var(--accent-rgb),.45),inset 0 1px 0 rgba(255,255,255,0)}
.mr-card-top{position:relative;display:flex;justify-content:space-between;align-items:flex-start;gap:15px}
.mr-card-left{display:flex;align-items:center;gap:14px;min-width:0}
.mr-item-icon{display:grid;place-items:center;width:52px;height:52px;flex-shrink:0;border-radius:16px;font-size:24px;background:#141414;border:1px solid #262626}
.mr-item-name{overflow-wrap:anywhere;font-size:17px;font-weight:800;letter-spacing:-.01em}
.mr-item-type{margin-top:4px;color:#a3a3a3;font-size:12px;font-weight:600;text-transform:capitalize}
.mr-status{display:inline-flex;align-items:center;gap:7px;flex-shrink:0;padding:8px 13px;border-radius:99px;font-size:11px;font-weight:800;
  color:var(--accent);background:rgba(var(--accent-rgb),.14);border:1px solid rgba(var(--accent-rgb),.45)}
.mr-divider{position:relative;height:1px;margin:20px 0;background:#1a1a1a}
.mr-progress-heading{position:relative;display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;color:#a3a3a3;font-size:10px;font-weight:800;letter-spacing:.12em}
.mr-progress-heading strong{color:var(--accent);font-size:12px;letter-spacing:0}
.mr-bar{position:relative;height:6px;margin-bottom:18px;border-radius:99px;background:#1a1a1a;overflow:hidden}
.mr-bar-fill{height:100%;border-radius:99px;background:#16a34a;box-shadow:0 0 14px rgba(var(--accent-rgb),.6)}
.mr-progress{position:relative;display:flex;align-items:flex-start;margin:0 0 22px;padding:0;list-style:none}
.mr-progress-step{position:relative;display:flex;flex:1;flex-direction:column;align-items:center;gap:8px}
.mr-progress-step:not(:last-child)::after{content:"";position:absolute;top:14px;left:calc(50% + 18px);right:calc(-50% + 18px);height:2px;border-radius:2px;background:#1a1a1a}
.mr-progress-step.done:not(:last-child)::after{background:#16a34a}
.mr-progress-dot{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font-size:12px;font-weight:800;
  background:#1a1a1a;border:1px solid #262626;color:#a3a3a3;transition:all .4s}
.mr-progress-step.done .mr-progress-dot{background:#16a34a;color:#ffffff;border-color:transparent;box-shadow:0 0 18px rgba(34,197,94,0.22)}
.mr-progress-label{color:#a3a3a3;font-size:11px;font-weight:600;text-align:center}
.mr-progress-step.done .mr-progress-label{color:#f5f5f5}
.mr-meta{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;padding:16px;border-radius:16px;background:#141414;border:1px solid #222222}

/* Empty + skeleton */
.mr-empty{display:flex;flex-direction:column;align-items:center;padding:60px 22px;border-radius:28px;text-align:center}
.mr-empty-icon{display:grid;place-items:center;width:66px;height:66px;margin-bottom:17px;border-radius:20px;color:#4ade80;background:rgba(34,197,94,.10);border:1px solid rgba(34,197,94,.35)}
.mr-empty-title{font-size:19px;font-weight:800}
.mr-empty-text{max-width:360px;margin:8px 0 0;color:#a3a3a3;font-size:13px;line-height:1.7}
.mr-skel{border-radius:22px;border:1px solid #222222;
  background:#141414;background-size:200% 100%;animation:mrShimmer 1.4s linear infinite}

.mr-footer{margin-top:40px;color:#737373;font-size:12px;text-align:center}

@keyframes mrPulse{0%,100%{opacity:1}50%{opacity:.4}}
@keyframes mrShimmer{to{background-position:-200% 0}}

@media (max-width:900px){
  .mr-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mr-meta{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mr-money-list{grid-template-columns:1fr}
}
@media (max-width:560px){
  .mr-root{padding:22px 14px 60px}
  .mr-stats{gap:10px}
  .mr-stat{padding:16px}
  .mr-stat-number{font-size:28px}
  .mr-card{padding:18px}
  .mr-card-top{flex-direction:column}
  .mr-status{align-self:flex-start}
  .mr-money-trigger{padding:16px}
  .mr-money-content{padding:16px}
  .mr-money-description{max-width:210px}
  .mr-progress-label{font-size:10px}
}
@media (prefers-reduced-motion:reduce){
  .mr-root *,.mr-root *::before,.mr-root *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
