import { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  Eye,
  FileText,
  Github,
  HeartHandshake,
  Leaf,
  Linkedin,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Target,
  Users,
  Zap,
} from "lucide-react";
import OfficeMap from "../../components/OfficeMap";
import { APP_NAME, IS_RIDER_APP } from "../../lib/variant";
import { CONTACT, DEVELOPER } from "../../lib/contact";

const STATS = [
  { value: "1.3B", label: "Tons of food wasted every year" },
  { value: "828M", label: "People face hunger daily" },
  { value: "3", label: "Simple steps to donate" },
  { value: "100%", label: "Free for donors and receivers" },
];

const STEPS = [
  { Icon: Package, title: "Donors post surplus", text: "Restaurants, events and households list extra food in under a minute." },
  { Icon: Bike, title: "Riders pick it up", text: "A nearby verified rider collects it, confirmed with a one-time code." },
  { Icon: HeartHandshake, title: "Food reaches people", text: "Meals are delivered to orphanages, shelters and families in need." },
];

const VALUES = [
  { Icon: Leaf, title: "Sustainability", text: "Every meal saved is less waste in landfills and a lighter footprint." },
  { Icon: Users, title: "Community", text: "Neighbours, riders and NGOs working together for the same goal." },
  { Icon: ShieldCheck, title: "Trust", text: "OTP-verified pickups and live tracking at every step." },
  { Icon: Zap, title: "Impact", text: "Small, everyday actions that add up to real change." },
];

export default function About() {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `About | ${APP_NAME}`;
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const rise = (i = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.55, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] },
  });

  return (
    <main className="ab-page">
      <style>{CSS}</style>

      <div className="ab-wrap">
        {/* HERO */}
        <motion.header className="ab-hero" {...rise()}>
          <span className="ab-eyebrow">About DWJD</span>
          <h1 className="ab-title">
            Surplus food deserves <span>a second chance.</span>
          </h1>
          <p className="ab-sub">
            DWJD — <strong>Don't Waste, Just Donate</strong> — is a community platform that connects
            surplus food with the people who need it most. Hunger isn't caused by a lack of food;
            it's caused by a lack of sharing. We're here to fix that.
          </p>
          <div className="ab-row">
            <Link to="/afterlogin/donate" className="ab-btn ab-btn-primary">
              Donate food <ArrowRight size={16} />
            </Link>
            <Link to="/afterlogin/contact" className="ab-btn ab-btn-ghost">
              Contact us
            </Link>
          </div>
        </motion.header>

        {/* STATS */}
        <motion.section className="ab-stats" aria-label="Key numbers" {...rise(1)}>
          {STATS.map((s) => (
            <div key={s.label} className="ab-stat">
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </motion.section>

        {/* MISSION / VISION */}
        <section className="ab-two">
          <motion.article className="ab-card" {...rise()}>
            <span className="ab-icon"><Target size={20} /></span>
            <h2 className="ab-h3">Our mission</h2>
            <p className="ab-text">
              To bridge the gap between food waste and hunger by making it simple, safe and
              dignified for anyone to donate excess food — and for it to reach people while it is still fresh.
            </p>
          </motion.article>
          <motion.article className="ab-card" {...rise(1)}>
            <span className="ab-icon"><Eye size={20} /></span>
            <h2 className="ab-h3">Our vision</h2>
            <p className="ab-text">
              An India where no good meal is thrown away while someone nearby goes hungry —
              powered by technology, local riders and caring communities.
            </p>
          </motion.article>
        </section>

        {/* HOW IT WORKS */}
        <section>
          <motion.div className="ab-head" {...rise()}>
            <span className="ab-eyebrow">How it works</span>
            <h2 className="ab-h2">From surplus to served in three steps</h2>
          </motion.div>
          <div className="ab-steps">
            {STEPS.map(({ Icon, title, text }, i) => (
              <motion.article key={title} className="ab-card ab-step" {...rise(i)}>
                <span className="ab-step-num">0{i + 1}</span>
                <span className="ab-icon"><Icon size={20} /></span>
                <h3 className="ab-h3">{title}</h3>
                <p className="ab-text">{text}</p>
              </motion.article>
            ))}
          </div>
        </section>

        {/* VALUES */}
        <section>
          <motion.div className="ab-head" {...rise()}>
            <span className="ab-eyebrow">Our values</span>
            <h2 className="ab-h2">What we stand for</h2>
          </motion.div>
          <div className="ab-values">
            {VALUES.map(({ Icon, title, text }, i) => (
              <motion.article key={title} className="ab-card ab-value" {...rise(i)}>
                <span className="ab-icon"><Icon size={20} /></span>
                <h3 className="ab-h3">{title}</h3>
                <p className="ab-text">{text}</p>
              </motion.article>
            ))}
          </div>
        </section>

        {/* FOUNDER */}
        <motion.section className="ab-card ab-founder" {...rise()}>
          <div className="ab-founder-id">
            <img className="ab-avatar" src={DEVELOPER.photo} alt={DEVELOPER.name} width="76" height="76" loading="lazy" />
            <div>
              <span className="ab-eyebrow" style={{ marginBottom: 6 }}>Meet the founder</span>
              <h2 className="ab-h2" style={{ margin: 0 }}>{DEVELOPER.name}</h2>
              <p className="ab-role">{DEVELOPER.role}</p>
            </div>
          </div>
          <p className="ab-text ab-founder-bio">
            Naveen designed and built DWJD end to end — from the donor app and live rider tracking
            to the AI assistant — with one goal: make giving food as easy as ordering it.
          </p>
          <div className="ab-links">
            <a className="ab-link" href={DEVELOPER.linkedin} target="_blank" rel="noreferrer"><Linkedin size={17} /> LinkedIn <ArrowUpRight size={14} /></a>
            <a className="ab-link" href={DEVELOPER.github} target="_blank" rel="noreferrer"><Github size={17} /> GitHub <ArrowUpRight size={14} /></a>
            <a className="ab-link" href={DEVELOPER.resume} target="_blank" rel="noreferrer"><FileText size={17} /> Resume <ArrowUpRight size={14} /></a>
            <a className="ab-link" href={`mailto:${CONTACT.email}`}><Mail size={17} /> Email</a>
          </div>
        </motion.section>

        {/* WHERE WE ARE */}
        <section className="ab-two ab-where">
          <motion.div className="ab-card" {...rise()}>
            <span className="ab-eyebrow">Where we are</span>
            <h2 className="ab-h2">Based in {CONTACT.city.split(",")[0]}, serving India</h2>
            <ul className="ab-contact">
              <li><MapPin size={18} /> <span>{CONTACT.city}, {CONTACT.country}</span></li>
              <li><Phone size={18} /> <a href={CONTACT.phoneHref}>{CONTACT.phone}</a></li>
              <li><Mail size={18} /> <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
            </ul>
            <Link to="/afterlogin/contact" className="ab-btn ab-btn-primary" style={{ marginTop: 18 }}>
              Get in touch <ArrowRight size={16} />
            </Link>
          </motion.div>
          <motion.div {...rise(1)}>
            <OfficeMap height={340} label="DWJD Headquarters" />
          </motion.div>
        </section>

        {/* CTA */}
        {IS_RIDER_APP ? (
          <motion.section className="ab-cta" {...rise()}>
            <h2>Ready for your next pickup?</h2>
            <p>Donors near you are waiting — every pickup you make becomes someone&apos;s meal.</p>
            <Link to="/afterlogin/pickup/requests" className="ab-btn ab-btn-light">
              See pickups <ArrowRight size={16} />
            </Link>
          </motion.section>
        ) : (
          <motion.section className="ab-cta" {...rise()}>
            <h2>Have extra food today?</h2>
            <p>Post it in under a minute — a rider nearby will make sure it reaches someone who needs it.</p>
            <Link to="/afterlogin/donate" className="ab-btn ab-btn-light">
              Start a donation <ArrowRight size={16} />
            </Link>
          </motion.section>
        )}

        <p className="ab-legal">
          <Link to="/privacy">Privacy Policy</Link> · <Link to="/privacy#delete-account">Delete your account</Link>
        </p>
      </div>
    </main>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
.ab-page{min-height:100vh;padding:clamp(40px,6vw,84px) 16px 110px;color:#f5f5f5;background:#0a0a0a;font-family:'DM Sans',system-ui,sans-serif}
.ab-page *{box-sizing:border-box}
.ab-wrap{width:min(1120px,100%);margin:0 auto;display:flex;flex-direction:column;gap:clamp(36px,5vw,56px)}

.ab-eyebrow{display:block;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#4ade80;margin-bottom:14px}
.ab-title{margin:0 0 16px;font-size:clamp(34px,6vw,60px);line-height:1.06;font-weight:800;letter-spacing:-.035em;max-width:820px}
.ab-title span{color:#22c55e}
.ab-sub{margin:0;max-width:680px;color:#a3a3a3;font-size:16px;line-height:1.75}
.ab-sub strong{color:#f5f5f5}
.ab-h2{margin:0 0 6px;font-size:clamp(24px,3.6vw,36px);line-height:1.15;font-weight:800;letter-spacing:-.025em}
.ab-h3{margin:14px 0 8px;font-size:18px;font-weight:800;letter-spacing:-.01em}
.ab-text{margin:0;color:#a3a3a3;font-size:14.5px;line-height:1.75}
.ab-head{margin-bottom:20px}
.ab-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}

.ab-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 20px;border-radius:12px;font-weight:700;font-size:14px;text-decoration:none;border:1px solid transparent;transition:background .2s,transform .12s}
.ab-btn:active{transform:scale(.98)}
.ab-btn-primary{color:#fff;background:#16a34a}
.ab-btn-primary:hover{background:#15803d}
.ab-btn-ghost{color:#f5f5f5;background:#141414;border-color:#262626}
.ab-btn-ghost:hover{background:#1c1c1c}
.ab-btn-light{color:#0a0a0a;background:#fff}
.ab-btn-light:hover{background:#e5e5e5}

.ab-stats{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #262626;border-radius:22px;overflow:hidden;background:#141414}
.ab-stat{padding:26px 22px;border-right:1px solid #222}
.ab-stat:last-child{border-right:0}
.ab-stat strong{display:block;font-size:clamp(28px,3.6vw,38px);font-weight:800;letter-spacing:-.03em;color:#22c55e}
.ab-stat span{display:block;margin-top:6px;font-size:13px;color:#a3a3a3;line-height:1.5}

.ab-card{position:relative;background:#141414;border:1px solid #262626;border-radius:22px;padding:26px;transition:border-color .25s,transform .25s}
.ab-card:hover{border-color:#2f3a32}
.ab-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:#4ade80;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.28)}
.ab-two{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.ab-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.ab-step-num{position:absolute;top:22px;right:24px;font-size:28px;font-weight:800;color:#232323;letter-spacing:-.03em}
.ab-values{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.ab-card:hover .ab-step-num{color:#2f4a36}

.ab-founder{display:grid;grid-template-columns:auto 1fr;gap:20px 32px;align-items:center;padding:30px}
.ab-founder-id{display:flex;align-items:center;gap:18px}
.ab-avatar{display:block;flex-shrink:0;width:96px;height:96px;border-radius:50%;object-fit:cover;background:#1a1a1a;box-shadow:0 0 0 4px #0a0a0a,0 0 0 5px #2a3a2e}
.ab-role{margin:4px 0 0;color:#a3a3a3;font-size:14px}
.ab-founder-bio{max-width:520px}
.ab-links{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:10px;padding-top:20px;border-top:1px solid #222}
.ab-link{display:inline-flex;align-items:center;gap:8px;padding:11px 15px;border-radius:12px;color:#f5f5f5;font-weight:700;font-size:14px;text-decoration:none;background:#1a1a1a;border:1px solid #262626;transition:border-color .2s,background .2s}
.ab-link svg:first-child{color:#4ade80}
.ab-link:hover{border-color:rgba(34,197,94,.45);background:#1c211d}

.ab-where{align-items:stretch}
.ab-contact{list-style:none;margin:18px 0 0;padding:0;display:flex;flex-direction:column;gap:12px}
.ab-contact li{display:flex;align-items:center;gap:12px;font-size:15px;color:#d4d4d4}
.ab-contact svg{color:#4ade80;flex-shrink:0}
.ab-contact a{color:#d4d4d4;text-decoration:none;overflow-wrap:anywhere}
.ab-contact a:hover{color:#4ade80}

.ab-legal{margin:22px 0 0;text-align:center;font-size:12.5px;color:#737373}
.ab-legal a{color:#a3a3a3;text-decoration:underline;text-underline-offset:3px}
.ab-legal a:hover{color:#4ade80}
.ab-cta{text-align:center;padding:clamp(34px,5vw,54px) 22px;border-radius:26px;background:linear-gradient(135deg,#15803d,#0f766e)}
.ab-cta h2{margin:0 0 10px;font-size:clamp(24px,3.6vw,36px);font-weight:800;letter-spacing:-.02em}
.ab-cta p{margin:0 auto 22px;max-width:520px;color:rgba(255,255,255,.85);font-size:15px;line-height:1.7}

@media (max-width:960px){.ab-values{grid-template-columns:repeat(2,1fr)}.ab-stats{grid-template-columns:repeat(2,1fr)}.ab-stat:nth-child(2){border-right:0}.ab-stat:nth-child(-n+2){border-bottom:1px solid #222}}
@media (max-width:820px){.ab-two,.ab-steps{grid-template-columns:1fr}.ab-founder{grid-template-columns:1fr}}
@media (max-width:480px){.ab-values{grid-template-columns:1fr}.ab-card{padding:20px}.ab-row .ab-btn{flex:1}}
`;
