import { timeAgo } from "../lib/geo";

const REASON_LABEL = {
  poor_quality: "items were not in good condition",
  spoiled: "food was spoiled or unsafe",
  wrong_items: "items did not match the request",
  not_available: "items were not available",
  donor_unreachable: "donor was unreachable",
  other: "there was a problem",
};

/** Orange notice shown to riders when this donor's recent pickup was refused. */
export default function DonorWarning({ warning, compact = false }) {
  if (!warning) return null;
  const what = REASON_LABEL[warning.reason] || "there was a problem";

  return (
    <div className="lv-warn-card" role="note">
      <b>
        ⚠️ {warning.same_item ? "Same item was refused before" : "Previous pickup was refused"}
        {warning.reports_count > 1 ? ` · ${warning.reports_count} reports in 30 days` : ""}
      </b>
      <span>
        A rider cancelled {warning.same_item ? "this donor's same item" : warning.previous_item ? `"${warning.previous_item}" from this donor` : "a pickup from this donor"}{" "}
        {timeAgo(warning.reported_at)}: {what}.
      </span>
      {warning.message && !compact && <q>{warning.message}</q>}
      {!compact && <small>Check the items carefully before collecting.</small>}
    </div>
  );
}
