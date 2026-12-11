/** Delivery photo with its verification checklist (donor + rider views). */
function Check({ ok, warn, children }) {
  return (
    <li className={ok ? "ok" : warn ? "warn" : ""}>
      <span aria-hidden="true">{ok ? "✓" : warn ? "!" : "–"}</span>
      {children}
    </li>
  );
}

export default function DeliveryProofCard({ proof, title = "Proof of delivery" }) {
  if (!proof?.photo_url) return null;
  const photoM = proof.distance_to_destination_m;
  const riderM = proof.rider_distance_m;

  return (
    <div className="lv-proof">
      <p className="lv-section-title" style={{ margin: 0 }}>{title}</p>
      <a href={proof.photo_url} target="_blank" rel="noreferrer" aria-label="Open delivery photo">
        <img src={proof.photo_url} alt="Photo taken by the rider at delivery" loading="lazy" referrerPolicy="no-referrer" />
      </a>

      <ul className="lv-checks">
        {proof.gps_verified && (
          <Check ok>Photo taken at the destination{Number.isFinite(photoM) ? ` · ${photoM} m away` : ""}</Check>
        )}
        {proof.rider_location_verified && (
          <Check ok>Rider's live location confirmed{Number.isFinite(riderM) ? ` · ${riderM} m away` : ""}</Check>
        )}
        {proof.ai_checked && proof.stamp_read && proof.stamp_matches && (
          <Check ok>AI read the location on the photo · matches GPS</Check>
        )}
        {proof.ai_checked && proof.ai_verified && <Check ok>AI photo check passed</Check>}
        {proof.needs_review && <Check warn>Under admin review</Check>}
        {proof.captured_at && <Check>Taken {new Date(proof.captured_at).toLocaleString()}</Check>}
      </ul>

      {proof.ai_summary && proof.ai_checked && <p className="lv-muted" style={{ margin: 0 }}>“{proof.ai_summary}”</p>}
    </div>
  );
}
