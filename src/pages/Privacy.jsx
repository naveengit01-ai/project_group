import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Mail, ShieldCheck, Trash2 } from "lucide-react";
import { CONTACT } from "../lib/contact";

/*
 * Public privacy policy (no login). Linked from the opening page, About and
 * the Play Store listing. Keep it in step with what the app really collects.
 */

const UPDATED = "13 December 2026";

const DELETE_MAILTO = `mailto:${CONTACT.email}?subject=${encodeURIComponent("Delete my DWJD account")}&body=${encodeURIComponent(
  "Please delete my DWJD account and its data.\n\nAccount email: \nAccount type (donor / rider): \n"
)}`;

const SECTIONS = [
  {
    id: "collect",
    title: "What we collect",
    body: (
      <ul>
        <li><b>Account details:</b> name, username, email, phone number, account type (donor or rider) and an optional profile photo. If you sign in with Google we receive your name, email and Google profile picture.</li>
        <li><b>Donation details:</b> what you donate, quantity, notes, your pickup address and, if you tap “Use GPS”, the pickup location coordinates. If you choose a specific orphanage or home, we store that place.</li>
        <li><b>Location:</b> donors share their location only when they ask to see nearby riders or places. Riders share their live location while the pickup list or an active ride is open.</li>
        <li><b>Delivery proof (riders):</b> a photo of the hand-over taken in the app, with its GPS position and time.</li>
        <li><b>Rider applications:</b> the details and documents you submit to become a rider.</li>
        <li><b>Payments:</b> for money donations and promotions we keep the amount, status and payment reference. Card, UPI and bank details are entered on Razorpay and never reach our servers.</li>
        <li><b>Chat assistant:</b> the messages you send to the DWJD assistant.</li>
      </ul>
    ),
  },
  {
    id: "use",
    title: "How we use it",
    body: (
      <ul>
        <li>To create your account, sign you in and keep it secure (verification codes, session checks).</li>
        <li>To match donations with nearby riders, show live tracking and confirm pickups with a one-time code.</li>
        <li>To verify deliveries: the photo’s GPS is compared with the destination, and the photo may be checked automatically by an AI model.</li>
        <li>To send emails about your account and donations (codes, status updates, receipts).</li>
        <li>To prevent fraud and abuse, for example warning riders about donations that were reported before.</li>
      </ul>
    ),
  },
  {
    id: "share",
    title: "Who can see it",
    body: (
      <ul>
        <li><b>Your rider or donor:</b> once a rider accepts your donation, they see your name, phone number and pickup address. You see the rider’s name, phone number and live location until delivery. Before accepting, riders see the pickup address but not your phone number.</li>
        <li><b>Nearby donors:</b> see only how many riders are online and their approximate positions (rounded to about 100 m), never names or phone numbers.</li>
        <li><b>DWJD administrators:</b> to run operations, review deliveries and handle support.</li>
        <li><b>Service providers</b> that process data for us: MongoDB Atlas (database), Render and Vercel (hosting), Google Drive (photo storage), Brevo (email), Razorpay (payments), Groq (AI assistant and photo checks) and OpenStreetMap services (maps, place search and routes; these receive map coordinates, not your account).</li>
      </ul>
    ),
  },
  {
    id: "rights",
    title: "Your choices",
    body: (
      <ul>
        <li>You can edit your name, phone number and photo in your profile at any time.</li>
        <li>You can turn off location permission in your browser or phone settings. Some features (GPS pickup, live tracking, delivery proof) won’t work without it.</li>
        <li>You can ask us for a copy of your data or to correct it by emailing us.</li>
      </ul>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <p>
        We keep your account while it is active. Donation and delivery records are kept so donors, riders and administrators
        can see history and resolve disputes. When you delete your account we remove or anonymise your personal details within
        30 days, except records we must keep for legal, tax or payment reasons.
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Passwords are stored as one-way hashes, verification codes are hashed, connections use HTTPS, and access to data is
        limited by account role. No system is perfectly secure, so please use a strong password and keep your sign-in codes private.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: <p>DWJD is not meant for children under 13. We do not knowingly collect data from children.</p>,
  },
];

export default function Privacy() {
  const { hash } = useLocation();

  // In-app links like /privacy#delete-account: jump to the section.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash]);

  return (
    <main className="pv-root">
      <style>{CSS}</style>
      <div className="pv-wrap">
        <Link to="/" className="pv-back">
          <ArrowLeft size={16} /> Back to DWJD
        </Link>

        <header className="pv-head">
          <span className="pv-badge"><ShieldCheck size={22} /></span>
          <h1>Privacy Policy</h1>
          <p>
            How DWJD (“Don’t Waste, Just Donate”) collects, uses and protects your information on dwjd.online, in the DWJD
            Android app for donors and in the DWJD Rider Android app for riders. Last updated {UPDATED}.
          </p>
        </header>

        <nav className="pv-toc" aria-label="Contents">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`}>{s.title}</a>
          ))}
          <a href="#delete-account">Delete your account</a>
          <a href="#contact">Contact</a>
        </nav>

        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="pv-sec">
            <h2>{s.title}</h2>
            {s.body}
          </section>
        ))}

        <section id="delete-account" className="pv-sec pv-delete">
          <h2><Trash2 size={18} /> Delete your account</h2>
          <p>
            You can ask us to delete your DWJD account and its personal data at any time. Email us from the address on your account
            (or tell us that address) and say whether it is a donor or rider account. We confirm within 7 days and complete the
            deletion within 30 days. Active donations or rides are cancelled first.
          </p>
          <a className="pv-btn" href={DELETE_MAILTO}>
            <Mail size={16} /> Request account deletion
          </a>
        </section>

        <section id="contact" className="pv-sec">
          <h2>Contact</h2>
          <p>
            Questions about this policy or your data: <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> ·{" "}
            <a href={CONTACT.phoneHref}>{CONTACT.phone}</a> · {CONTACT.city}, {CONTACT.country}.
          </p>
          <p className="pv-muted">If we change this policy we will update the date above and, for important changes, tell you in the app or by email.</p>
        </section>
      </div>
    </main>
  );
}

const CSS = `
.pv-root{min-height:100vh;background:#0a0a0a;color:#e5e5e5;font-family:'DM Sans',system-ui,Arial,sans-serif;padding:32px 16px 80px}
.pv-wrap{max-width:820px;margin:0 auto}
.pv-back{display:inline-flex;align-items:center;gap:7px;color:#a3a3a3;text-decoration:none;font-size:13px;font-weight:700;margin-bottom:26px}
.pv-back:hover{color:#4ade80}
.pv-head{margin-bottom:22px}
.pv-badge{display:grid;place-items:center;width:48px;height:48px;border-radius:15px;color:#4ade80;background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.35);margin-bottom:16px}
.pv-head h1{margin:0 0 10px;font-size:clamp(28px,5vw,40px);font-weight:800;letter-spacing:-.03em;color:#fff}
.pv-head p{margin:0;color:#a3a3a3;line-height:1.7;font-size:14.5px}
.pv-toc{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 26px}
.pv-toc a{padding:7px 12px;border-radius:99px;font-size:12px;font-weight:700;color:#d4d4d4;text-decoration:none;background:#141414;border:1px solid #262626}
.pv-toc a:hover{color:#4ade80;border-color:rgba(34,197,94,.45)}
.pv-sec{padding:22px 24px;margin-bottom:14px;border-radius:20px;background:#141414;border:1px solid #262626;scroll-margin-top:20px}
.pv-sec h2{display:flex;align-items:center;gap:8px;margin:0 0 12px;font-size:18px;font-weight:800;color:#fff}
.pv-sec p,.pv-sec li{font-size:14px;line-height:1.75;color:#c4c4c4}
.pv-sec p{margin:0 0 10px}
.pv-sec p:last-child{margin-bottom:0}
.pv-sec ul{margin:0;padding-left:20px;display:grid;gap:8px}
.pv-sec b{color:#f5f5f5}
.pv-sec a{color:#4ade80}
.pv-muted{color:#8a8a8a!important;font-size:12.5px!important}
.pv-delete{border-color:rgba(248,113,113,.35)}
.pv-delete h2 svg{color:#f87171}
.pv-btn{display:inline-flex;align-items:center;gap:8px;margin-top:6px;padding:11px 16px;border-radius:12px;font-size:13px;font-weight:800;color:#fff!important;text-decoration:none;background:#16a34a}
@media (max-width:540px){.pv-sec{padding:18px}}
`;
