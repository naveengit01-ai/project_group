# DWJD — Don't Waste, Just Donate

A food and essentials donation platform. Donors post surplus food, clothes or other items; a nearby volunteer rider collects it with a one-time pickup code and delivers it to an orphanage, old-age home or care home, with GPS- and AI-verified photo proof.

**Live:** https://www.dwjd.online · **Android:** Capacitor app (`online.dwjd.app`)

## Highlights

- **Riders near you:** see how many riders are online within 10 km before donating
- **Choose the destination:** let the rider pick, or choose a specific orphanage or home within 25 km
- **Live tracking:** rider's position streamed over Socket.IO on an animated map
- **OTP-verified pickups** and **photo + GPS + AI-verified deliveries**
- **Occasion donations:** pay with Razorpay and send a greeting on a birthday, anniversary or memorial
- **AI assistant:** streaming chat powered by Groq
- **Organization desktop app (Windows):** live operations map, rider onboarding, sponsor promotions, occasion-donation review, reports

## Tech

React 19 · Vite · Tailwind · Framer Motion · Leaflet · Capacitor (Android) · .NET 10 + WPF (admin desktop app) · Node.js · Express · MongoDB · Socket.IO · Razorpay · Groq · Google Drive API · Brevo · Vercel · Render

## Run

```bash
npm install
npm run dev            # http://localhost:5173
npm run android:sync   # build and copy into the Android project
npm run android:apk    # signed APK for testers -> artifacts/DWJD-<version>/
```

## Documentation

Full documentation — architecture, features, donation lifecycle, data model, API reference, security, deployment and the Android app — is in **[docs/DOCUMENTATION.md](docs/DOCUMENTATION.md)**.

## Related repositories

- **API:** `back-end-project-group` (Node.js / Express / MongoDB)
- **Organization desktop app (admins):** `DWJD-ORGANIZATION-DESKTOP` (.NET 10 / WPF, installed with a Setup.exe)

Built by **Naveen Kola** — [LinkedIn](https://www.linkedin.com/in/naveen-kola-b20a2a401/) · [GitHub](https://github.com/TONYYT01)
