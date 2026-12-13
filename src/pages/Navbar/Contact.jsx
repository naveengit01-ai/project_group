import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Github,
  Linkedin,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
} from "lucide-react";
import OfficeMap from "../../components/OfficeMap";
import { CONTACT, DEVELOPER } from "../../lib/contact";
import { APP_NAME, IS_RIDER_APP } from "../../lib/variant";

const TOPICS = IS_RIDER_APP
  ? ["General", "Support", "Rides & pickups", "Partnership"]
  : ["General", "Support", "Partnership", "Donation", "Become a rider"];

/* Mon–Sat, 10 AM – 6 PM, India time */
function isOpenNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(new Date());
  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hour = Number(parts.find((p) => p.type === "hour")?.value) % 24;
  return weekday !== "Sun" && hour >= 10 && hour < 18;
}

export default function Contact() {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(isOpenNow);
  const [copied, setCopied] = useState("");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const copyTimer = useRef(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `Contact | ${APP_NAME}`;
    const id = setInterval(() => setOpen(isOpenNow()), 60000);
    return () => {
      document.title = previousTitle;
      clearInterval(id);
      clearTimeout(copyTimer.current);
    };
  }, []);

  const copy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(""), 1800);
    } catch {
      /* clipboard blocked: the value is still visible to copy by hand */
    }
  };

  const rise = (i = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.5, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] },
  });

  const subject = `DWJD – ${topic}`;
  const body = `${message.trim()}${name.trim() ? `\n\n— ${name.trim()}` : ""}`;
  const mailto = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const whatsapp = `${CONTACT.whatsappHref}?text=${encodeURIComponent(`${subject}\n\n${body}`)}`;

  const channels = [
    {
      key: "email",
      Icon: Mail,
      label: "Email",
      value: CONTACT.email,
      note: "We reply within one working day",
      href: `mailto:${CONTACT.email}`,
      action: "Send email",
    },
    {
      key: "phone",
      Icon: Phone,
      label: "Phone & WhatsApp",
      value: CONTACT.phone,
      note: CONTACT.hours,
      href: CONTACT.phoneHref,
      action: "Call now",
    },
    {
      key: "location",
      Icon: MapPin,
      label: "Location",
      value: `${CONTACT.city}, ${CONTACT.country}`,
      note: "Serving communities across India",
      href: CONTACT.mapsHref,
      action: "Open in Maps",
    },
  ];

  return (
    <main className="ct-page">
      <style>{CSS}</style>

      <div className="ct-wrap">
        {/* HERO */}
        <motion.header className="ct-hero" {...rise()}>
          <span className="ct-eyebrow">Contact us</span>
          <h1 className="ct-title">
            Let's work together to <span>end food waste.</span>
          </h1>
          <p className="ct-sub">
            Questions about donating, partnering with DWJD, or joining as a rider? Reach out
            through any channel below and our team will get back to you.
          </p>
          <span className="ct-status" role="status">
            <span className={`ct-pip ${open ? "on" : ""}`} />
            {open ? "Available now" : "Currently offline"}
            <span className="ct-status-sub">· {CONTACT.hours}</span>
          </span>
        </motion.header>

        {/* CHANNELS + MAP */}
        <section className="ct-grid">
          <div className="ct-channels">
            {channels.map(({ key, Icon, label, value, note, href, action }, i) => (
              <motion.article key={key} className="ct-card ct-channel" {...rise(i + 1)}>
                <span className="ct-icon"><Icon size={20} /></span>
                <div className="ct-channel-body">
                  <p className="ct-label">{label}</p>
                  <p className="ct-value">{value}</p>
                  <p className="ct-note">{note}</p>
                  <div className="ct-row">
                    <a className="ct-btn ct-btn-primary" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                      {action} <ArrowUpRight size={15} />
                    </a>
                    <button type="button" className={`ct-btn ct-btn-ghost ${copied === key ? "ok" : ""}`} onClick={() => copy(key, value)}>
                      {copied === key ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>

          <motion.div className="ct-card ct-mapcard" {...rise(2)}>
            <div className="ct-mapcard-head">
              <div>
                <p className="ct-label">Find us</p>
                <p className="ct-value">{CONTACT.city}</p>
              </div>
              <span className="ct-chip"><Clock size={14} /> {CONTACT.hours}</span>
            </div>
            <OfficeMap height={380} label="DWJD Headquarters" />
          </motion.div>
        </section>

        {/* MESSAGE + CONNECT */}
        <section className="ct-grid ct-grid-form">
          <motion.div className="ct-card ct-form" {...rise()}>
            <span className="ct-icon"><MessageSquare size={20} /></span>
            <h2 className="ct-h2">Send us a message</h2>
            <p className="ct-note" style={{ marginBottom: 18 }}>
              Pick a topic, write your message, and send it by email or WhatsApp.
            </p>

            <div className="ct-topics" role="group" aria-label="Topic">
              {TOPICS.map((t) => (
                <button key={t} type="button" className={`ct-pill ${topic === t ? "active" : ""}`} aria-pressed={topic === t} onClick={() => setTopic(t)}>
                  {t}
                </button>
              ))}
            </div>

            <label className="ct-field">
              <span>Your name <em>(optional)</em></span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Enter your name" autoComplete="name" />
            </label>

            <label className="ct-field">
              <span>Message</span>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={600} rows={5} placeholder="How can we help?" />
              <small>
                <span>Opens your email app or WhatsApp with this message filled in.</span>
                <span>{message.length}/600</span>
              </small>
            </label>

            <div className="ct-row">
              <a className="ct-btn ct-btn-primary ct-grow" href={mailto}>
                <Send size={15} /> Send by email
              </a>
              <a className="ct-btn ct-btn-ghost ct-grow" href={whatsapp} target="_blank" rel="noreferrer">
                <Phone size={15} /> Send on WhatsApp
              </a>
            </div>
          </motion.div>

          <motion.aside className="ct-card ct-connect" {...rise(1)}>
            <p className="ct-label">Connect with the founder</p>
            <div className="ct-person">
              <img className="ct-avatar" src={DEVELOPER.photo} alt={DEVELOPER.name} width="56" height="56" loading="lazy" />
              <div>
                <p className="ct-value" style={{ margin: 0 }}>{DEVELOPER.name}</p>
                <p className="ct-note" style={{ margin: 0 }}>{DEVELOPER.role}</p>
              </div>
            </div>
            <a className="ct-social" href={DEVELOPER.linkedin} target="_blank" rel="noreferrer">
              <Linkedin size={18} /> <span>LinkedIn</span> <ArrowUpRight size={15} />
            </a>
            <a className="ct-social" href={DEVELOPER.github} target="_blank" rel="noreferrer">
              <Github size={18} /> <span>GitHub</span> <ArrowUpRight size={15} />
            </a>
            <a className="ct-social" href={`mailto:${CONTACT.email}`}>
              <Mail size={18} /> <span>Email directly</span> <ArrowUpRight size={15} />
            </a>
            <div className="ct-promise">
              <strong>Our promise</strong>
              <p>Every message is read by a real person. Urgent pickup issues? Call us during working hours.</p>
            </div>
          </motion.aside>
        </section>

        <p className="ct-legal">© {new Date().getFullYear()} DWJD · Don't Waste, Just Donate · {CONTACT.city}</p>
      </div>

      <AnimatePresence>
        {copied && (
          <motion.div className="ct-toast" role="status" style={{ x: "-50%" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
            Copied to clipboard
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
.ct-page{min-height:100vh;padding:clamp(40px,6vw,80px) 16px 110px;color:#f5f5f5;background:#0a0a0a;font-family:'DM Sans',system-ui,sans-serif}
.ct-page *{box-sizing:border-box}
.ct-wrap{width:min(1120px,100%);margin:0 auto;display:flex;flex-direction:column;gap:28px}

.ct-hero{max-width:720px}
.ct-eyebrow{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#4ade80;margin-bottom:14px}
.ct-title{margin:0 0 14px;font-size:clamp(32px,5.4vw,54px);line-height:1.08;font-weight:800;letter-spacing:-.03em}
.ct-title span{color:#22c55e}
.ct-sub{margin:0 0 20px;color:#a3a3a3;font-size:16px;line-height:1.7}
.ct-status{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:99px;font-size:13px;font-weight:700;background:#141414;border:1px solid #262626}
.ct-status-sub{color:#a3a3a3;font-weight:500}
.ct-pip{width:8px;height:8px;border-radius:50%;background:#ef4444}
.ct-pip.on{background:#22c55e;box-shadow:0 0 0 4px rgba(34,197,94,.18)}

.ct-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:20px;align-items:start}
.ct-grid-form{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}
.ct-card{background:#141414;border:1px solid #262626;border-radius:22px;padding:22px;transition:border-color .25s}
.ct-card:hover{border-color:#2f3a32}

.ct-channels{display:flex;flex-direction:column;gap:14px}
.ct-channel{display:flex;gap:16px;align-items:flex-start}
.ct-channel-body{min-width:0;flex:1}
.ct-icon{display:grid;place-items:center;flex-shrink:0;width:44px;height:44px;border-radius:14px;color:#4ade80;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.28)}
.ct-label{margin:0;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#a3a3a3}
.ct-value{margin:6px 0 4px;font-size:18px;font-weight:800;letter-spacing:-.01em;overflow-wrap:anywhere}
.ct-note{margin:0;color:#8a8a8a;font-size:13px;line-height:1.6}
.ct-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}

.ct-mapcard{padding:18px}
.ct-mapcard-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:4px 4px 16px}
.ct-mapcard-head .ct-value{margin-bottom:0}
.ct-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:99px;font-size:12px;font-weight:600;color:#d4d4d4;background:#1a1a1a;border:1px solid #262626}

.ct-form .ct-icon{margin-bottom:14px}
.ct-h2{margin:0 0 6px;font-size:clamp(22px,3vw,28px);font-weight:800;letter-spacing:-.02em}
.ct-topics{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:6px}
.ct-pill{padding:9px 14px;border-radius:99px;font-family:inherit;font-weight:600;font-size:13px;line-height:1;color:#d4d4d4;background:#1a1a1a;border:1px solid #262626;cursor:pointer;transition:background .2s,color .2s}
.ct-pill:hover{background:#222}
.ct-pill.active{color:#fff;background:#16a34a;border-color:#16a34a}
.ct-field{display:block;margin-top:16px}
.ct-field>span{display:block;font-size:13px;font-weight:700;color:#d4d4d4;margin-bottom:8px}
.ct-field em{font-style:normal;font-weight:400;color:#737373}
.ct-field input,.ct-field textarea{width:100%;padding:13px 14px;border-radius:14px;font-family:inherit;font-size:14px;line-height:1.6;color:#f5f5f5;background:#0f0f0f;border:1px solid #262626;outline:none;transition:border-color .2s,box-shadow .2s}
.ct-field textarea{resize:vertical;min-height:120px}
.ct-field input:focus,.ct-field textarea:focus{border-color:#16a34a;box-shadow:0 0 0 4px rgba(34,197,94,.12)}
.ct-field input::placeholder,.ct-field textarea::placeholder{color:#5c5c5c}
.ct-field small{display:flex;justify-content:space-between;margin-top:6px;font-size:12px;color:#737373}

.ct-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 16px;border-radius:12px;font-family:inherit;font-weight:700;font-size:14px;line-height:1;text-decoration:none;cursor:pointer;border:1px solid transparent;transition:background .2s,border-color .2s,transform .12s}
.ct-btn:active{transform:scale(.98)}
.ct-btn-primary{color:#fff;background:#16a34a}
.ct-btn-primary:hover{background:#15803d}
.ct-btn-ghost{color:#f5f5f5;background:#1a1a1a;border-color:#262626}
.ct-btn-ghost:hover{background:#222}
.ct-btn-ghost.ok{color:#4ade80;border-color:rgba(34,197,94,.4)}
.ct-btn.disabled{opacity:.45;cursor:not-allowed}
.ct-grow{flex:1;min-width:170px}

.ct-connect{display:flex;flex-direction:column;gap:12px}
.ct-person{display:flex;align-items:center;gap:14px;margin:4px 0 6px}
.ct-avatar{display:block;flex-shrink:0;width:56px;height:56px;border-radius:50%;object-fit:cover;background:#1a1a1a;box-shadow:0 0 0 2px #16a34a}
.ct-social{display:flex;align-items:center;gap:12px;padding:13px 14px;border-radius:14px;color:#f5f5f5;text-decoration:none;font-weight:700;font-size:14px;background:#1a1a1a;border:1px solid #262626;transition:border-color .2s,background .2s}
.ct-social span{flex:1}
.ct-social:hover{border-color:rgba(34,197,94,.45);background:#1c211d}
.ct-social svg:first-child{color:#4ade80}
.ct-promise{margin-top:6px;padding:14px;border-radius:14px;background:rgba(34,197,94,.07);border:1px solid rgba(34,197,94,.22)}
.ct-promise strong{font-size:13px;color:#4ade80}
.ct-promise p{margin:6px 0 0;font-size:13px;line-height:1.6;color:#a3a3a3}

.ct-legal{margin:8px 0 0;text-align:center;color:#5c5c5c;font-size:12px}
.ct-toast{position:fixed;z-index:1200;left:50%;bottom:96px;padding:11px 16px;border-radius:12px;font-size:13px;font-weight:700;color:#4ade80;background:#0f1a12;border:1px solid rgba(34,197,94,.4)}

@media (max-width:900px){.ct-grid,.ct-grid-form{grid-template-columns:1fr}}
@media (max-width:480px){.ct-card{padding:18px}.ct-channel{flex-direction:column;gap:12px}}
`;
