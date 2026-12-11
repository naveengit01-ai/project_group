import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import CatIcon from "./CatIcon";
const LABEL = {
  not_picked: "Finding a rider",
  picked: "Rider on the way",
  collected: "On the way to the destination",
};

export default function ActiveDonationBanner({ donation }) {
  const navigate = useNavigate();

  return (
    <AnimatePresence>
      {donation && (
        <motion.button
          type="button"
          onClick={() => navigate(`/afterlogin/donate/track/${donation._id}`)}
          initial={{ opacity: 0, y: -12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12 }}
          style={styles.wrap}
          aria-label="Track your donation in progress"
        >
          <span style={styles.icon}><CatIcon kind="rider" size={22} /></span>
          <span style={{ flex: 1, textAlign: "left" }}>
            <b style={styles.title}>Donation in progress · {LABEL[donation.donation_status] || "Active"}</b>
            <span style={styles.text}>
              {donation.item_name}. You can start a new pickup once this one is delivered.
            </span>
          </span>
          <span style={styles.cta}>Track live →</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

const styles = {
  wrap: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    width: "100%",
    margin: "0 0 22px",
    padding: "14px 16px",
    borderRadius: 20,
    cursor: "pointer",
    color: "#f5f5f5",
    fontFamily: "inherit",
    background: "rgba(34,197,94,.10)",
    border: "1px solid rgba(34,197,94,.35)",
    boxShadow: "none",
    backdropFilter: "none",
    WebkitBackdropFilter: "none",
  },
  icon: {
    width: 44,
    height: 44,
    flex: "0 0 44px",
    borderRadius: 14,
    display: "grid",
    placeItems: "center",
    fontSize: 22,
    color: "#22c55e",
    background: "#141414",
  },
  title: { display: "block", fontSize: 14, fontWeight: 800 },
  text: { display: "block", fontSize: 12, color: "#b5b5b5", marginTop: 2 },
  cta: {
    padding: "8px 12px",
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 800,
    color: "#ffffff",
    background: "#16a34a",
    whiteSpace: "nowrap",
  },
};
