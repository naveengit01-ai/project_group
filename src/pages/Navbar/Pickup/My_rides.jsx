import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { apiFetch } from "../../../api";
import { timeAgo } from "../../../lib/geo";
import "../../../styles/live.css";

import CatIcon from "../../../components/CatIcon";
/* Rider: ride history with earnings-style stats. */

const STATUS = {
  picked: { label: "On the way", cls: "warn" },
  collected: { label: "Collected", cls: "live" },
  delivered: { label: "Delivered", cls: "ok" },
  not_picked: { label: "Released", cls: "" },
  cancelled: { label: "Cancelled", cls: "bad" },
};
const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "delivered", label: "Delivered" },
];

export default function MyRides() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [rides, setRides] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    apiFetch("/rider/my-rides")
      .then((data) => {
        if (!alive) return;
        setRides(Array.isArray(data.rides) ? data.rides : []);
        setStats(data.stats || null);
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const list = useMemo(() => {
    if (filter === "active") return rides.filter((r) => ["picked", "collected"].includes(r.donation_status));
    if (filter === "delivered") return rides.filter((r) => r.donation_status === "delivered");
    return rides;
  }, [rides, filter]);

  const thisWeek = useMemo(() => {
    const since = Date.now() - 7 * 86400000;
    return rides.filter((r) => r.donation_status === "delivered" && new Date(r.delivered_at || r.updatedAt).getTime() >= since).length;
  }, [rides]);

  const cards = [
    { label: "Deliveries", value: stats?.delivered ?? 0, icon: "✅" },
    { label: "Items delivered", value: stats?.items_delivered ?? 0, icon: "📦" },
    { label: "This week", value: thisWeek, icon: "📅" },
    { label: "Active now", value: stats?.active ?? 0, icon: "🛵" },
  ];

  const fade = (i) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, delay: Math.min(i, 10) * 0.04 },
  });

  return (
    <div className="lv-root">
      <div className="lv-wrap">
        <div className="lv-top">
          <div>
            <p className="lv-eyebrow">Rider</p>
            <h1 className="lv-title">
              My <span>rides</span>
            </h1>
            <p className="lv-sub">Every delivery you complete feeds someone or keeps them warm. Thank you.</p>
          </div>
          <button className="lv-btn lv-btn-primary" onClick={() => navigate("/afterlogin/pickup/requests")}>
            Find pickups →
          </button>
        </div>

        <div className="lv-stats">
          {cards.map((c, i) => (
            <motion.div key={c.label} className="lv-glass lv-stat" {...fade(i)}>
              <span>{c.icon} {c.label}</span>
              <b>{loading ? "…" : c.value}</b>
            </motion.div>
          ))}
        </div>

        <div className="lv-tabs" style={{ marginBottom: 16 }}>
          {FILTERS.map((f) => (
            <button key={f.key} className={`lv-tab ${filter === f.key ? "on" : ""}`} onClick={() => setFilter(f.key)}>
              {f.label}
            </button>
          ))}
        </div>

        {error && <div className="lv-alert err" style={{ marginBottom: 16 }}>{error}</div>}

        {loading ? (
          <div className="lv-list">{[0, 1, 2].map((n) => <div key={n} className="lv-skel" />)}</div>
        ) : list.length === 0 ? (
          <div className="lv-glass lv-card lv-empty">
            <div className="e">🛣️</div>
            <h3>{filter === "all" ? "No rides yet" : "Nothing here"}</h3>
            <p className="lv-muted">Accept a pickup to start your first ride.</p>
          </div>
        ) : (
          <div className="lv-list">
            <AnimatePresence>
              {list.map((r, i) => {
                const st = STATUS[r.donation_status] || STATUS.not_picked;
                const active = ["picked", "collected"].includes(r.donation_status);
                return (
                  <motion.article key={r._id} layout className="lv-glass lv-job" {...fade(i)}>
                    <div className="lv-job-head">
                      <div className="lv-job-icon"><CatIcon kind={r.item_type} size={20} /></div>
                      <div style={{ minWidth: 0 }}>
                        <h3>{r.item_name}</h3>
                        <p>{r.quantity} item(s) · {timeAgo(r.delivered_at || r.updatedAt)}</p>
                      </div>
                      <span className={`lv-pill ${st.cls}`} style={{ marginLeft: "auto" }}>{st.label}</span>
                    </div>
                    <dl className="lv-kv">
                      <dt>From</dt>
                      <dd>{r.pickup_location}</dd>
                      {r.delivery_destination?.name && (
                        <>
                          <dt>To</dt>
                          <dd>{r.delivery_destination.name}</dd>
                        </>
                      )}
                      {r.donor?.name && (
                        <>
                          <dt>Donor</dt>
                          <dd>{r.donor.name}</dd>
                        </>
                      )}
                    </dl>
                    {active && (
                      <button className="lv-btn lv-btn-primary lv-btn-block" onClick={() => navigate("/afterlogin/pickup/active")}>
                        Continue ride →
                      </button>
                    )}
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
