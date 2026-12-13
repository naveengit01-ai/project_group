# DWJD — Don't Waste, Just Donate

**Project documentation**

DWJD is a food and essentials donation platform. People with surplus food, clothes or other items post a donation; a nearby volunteer rider collects it (confirmed with a one-time code) and delivers it to an orphanage, old-age home or care home, with GPS- and photo-verified proof. Donors can also give money for an occasion (birthday, anniversary, memorial…) and have a greeting sent to someone on the day.

| | |
|---|---|
| **Live site** | https://www.dwjd.online |
| **Admin app** | DWJD Organization desktop app for Windows, installed from `DWJD-Organization-Setup-<version>.exe` |
| **API** | https://back-end-project-group.onrender.com |
| **Android app** | Capacitor build of the user site (`online.dwjd.app`) |
| **Author** | Naveen Kola — Founder & Full-Stack Developer |

---

## Contents

1. [How it works](#1-how-it-works)
2. [Architecture](#2-architecture)
3. [Tech stack](#3-tech-stack)
4. [Repositories and folder layout](#4-repositories-and-folder-layout)
5. [Users and roles](#5-users-and-roles)
6. [Feature walkthrough](#6-feature-walkthrough)
7. [Donation lifecycle](#7-donation-lifecycle)
8. [Delivery verification](#8-delivery-verification)
9. [Real-time tracking](#9-real-time-tracking)
10. [Data model](#10-data-model)
11. [API reference](#11-api-reference)
12. [Security](#12-security)
13. [Background jobs](#13-background-jobs)
14. [Configuration (environment variables)](#14-configuration-environment-variables)
15. [Running locally](#15-running-locally)
16. [Deployment](#16-deployment)
17. [Android app](#17-android-app)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. How it works

```mermaid
sequenceDiagram
    actor Donor
    participant App as DWJD app
    participant API
    actor Rider
    participant Home as Orphanage / care home

    Donor->>App: Post donation (items, pickup address, optional chosen home)
    App->>API: POST /donate
    API-->>Donor: Pickup code (OTP) in the app (no email)
    API-->>Rider: "New pickup" (live, to riders nearby)
    Rider->>API: Accept pickup
    API-->>Donor: Rider name, phone, live location
    Rider->>Donor: Arrives, asks for the code
    Rider->>API: Verify code → items collected
    Note over API: Donor's chosen home becomes the destination,<br/>or the rider picks the nearest one
    Rider->>Home: Delivers
    Rider->>API: Hand-over photo + GPS
    API->>API: GPS + photo checks (AI)
    API-->>Donor: Thank-you email with the hand-over photo (the only donation email)
```

**Why donors trust it**

- The home page shows how many riders are online within 10 km and how far the nearest one is, so donors know someone will collect.
- Pickup is confirmed with a one-time code only the donor has.
- Donors can track the rider live, and can choose exactly which orphanage or home receives their donation.
- Delivery is proven with a photo taken at the destination, checked against GPS and by an AI model.

---

## 2. Architecture

```mermaid
flowchart LR
    subgraph Clients
        U[User site<br/>React · Vercel<br/>dwjd.online]
        A[Android app<br/>Capacitor WebView]
        G[Organization desktop app<br/>.NET 10 · WPF · Windows]
    end

    subgraph Render
        API[Node.js / Express API<br/>+ Socket.IO + cron jobs]
    end

    DB[(MongoDB Atlas)]
    GD[Google Drive<br/>photos & media]
    BR[Brevo<br/>email]
    RZ[Razorpay<br/>payments]
    GQ[Groq<br/>LLM + vision]
    OSM[OpenStreetMap<br/>Overpass · Nominatim · OSRM]

    U -- REST + WebSocket --> API
    A -- REST + WebSocket --> API
    G -- REST + WebSocket --> API
    API --> DB
    API --> GD
    API --> BR
    API --> RZ
    RZ -- webhooks --> API
    API --> GQ
    API --> OSM
    U -. place search from browser .-> OSM
```

- **One API** serves the donor website, the two Android apps (DWJD for donors, DWJD Rider for riders) and the Organization desktop app. All of them authenticate with JWTs.
- **Socket.IO** runs on the same server for live rider tracking and instant "new pickup" notifications.
- **Cron jobs** run in the same process (promotion media cleanup, scheduled greeting emails).
- Care-home search runs **in the browser first** (free map servers often block cloud IPs) and falls back to the API's `/nearby/facilities`.

---

## 3. Tech stack

| Layer | Technology |
|---|---|
| User site | React 19, Vite 7, Tailwind CSS 3, Framer Motion, React Router 7, Leaflet, lucide-react, socket.io-client |
| Organization desktop app | .NET 10, WPF, CommunityToolkit.Mvvm, Generic Host (DI, configuration, logging), HttpClientFactory with resilience (Polly), SocketIOClient, WebView2 + Leaflet, Serilog; Windows installer built with Inno Setup |
| Mobile | Capacitor 8 (Android) wrapping the user site |
| API | Node.js, Express 4, Mongoose 9, Socket.IO, node-cron |
| Auth & security | JWT (HS256), bcrypt, helmet, CORS allow-list, express-rate-limit, Google OAuth 2.0 |
| Database | MongoDB Atlas |
| Files | Google Drive API (via OAuth refresh token), multer (memory storage) |
| Email | Brevo transactional API |
| Payments | Razorpay (orders, payment links, UPI QR, webhooks, refunds) |
| AI | Groq — chat assistant (streaming) and vision model for delivery-photo checks |
| Maps | OpenStreetMap tiles, Overpass (places), Nominatim (geocoding), OSRM (road routes) |
| Hosting | Vercel (both frontends), Render (API) |

A small optional **Python FastAPI service** (`LLM_MODEL/`) also exists. The live chat goes through the Node API (`/ai/chat`), which reads `LLM_MODEL/knowledge.txt` as its knowledge base.

---

## 4. Repositories and folder layout

| Repo | Contents |
|---|---|
| `project_group` | Donor website (dwjd.online) and the two Android apps built from the same code: DWJD (donors) and DWJD Rider (riders) |
| `back-end-project-group` | API, Socket.IO, jobs, Python LLM service |
| `DWJD-ORGANIZATION-DESKTOP` (local folder) | Organization desktop app for admins and the GM (replaced the `Admin_ORG` web portal) |

### Backend (`back-end-project-group`)

```
Mongod.js                 entry point (kept for old deploy commands) → src/server.js
src/
  server.js               HTTP server, Socket.IO, cron jobs, graceful shutdown
  app.js                  Express app: helmet, CORS, JSON, input sanitising, rate limit, routers
  config/                 env config + validation, MongoDB, Google client, Razorpay (test-mode guard)
  middleware/             auth (users, admins, roles), security, uploads (signature checks), errors
  models/                 Mongoose schemas (User, Admin, Donation, OccasionDonation, Advertisement, BecomeRider, OAuthLoginCode)
  routes/                 one router per area (auth, profile, donation, rider, admin, nearby, ai, …)
  services/               email templates, Drive, tokens, serializers, tracking, delivery verification
  realtime/socket.js      Socket.IO auth and rooms
  jobs/                   promotion cleanup, wish emails
  utils/                  validators, crypto helpers, geo
LLM_MODEL/                Python FastAPI service + knowledge.txt
```

### User site (`project_group`)

```
src/
  App.jsx                 routes (each app's own set)
  Opening_page.jsx        public landing page
  pages/
    Login, Signup, VerifyOtp, AuthCallback, Privacy, Wishes, Ai_Bot, Afterlogin (app shell)
    Navbar/Home, About, Contact
    Navbar/Donate/        Donations_Type (home), Food, Cloths, Other, MoneyDonate, Near_orphanages, TrackDonation, my_requests
    Navbar/Pickup/        Users_requests (pickup list), ActiveRide, My_rides
    Navbar/Profile/       Myprofile, Edit
  components/             LiveMap, NearbyRiders, DestinationPicker, DeliveryProofSheet, OfficeMap, BrandMark (logo), …
  hooks/                  auth guards (ProtectedRoute, GuestOnly, DonorOnly, RiderOnly, NoActiveDonation)
  lib/                    variant (which app), brandMarks (logos), native (Android glue), geo, osm (place search), realtime (socket), contact details
  api.js                  BASE_URL, auth headers, fetch helpers
android/                  Capacitor Android project (flavors user = DWJD, rider = DWJD Rider)
assets/user, assets/rider icon + splash sources of each app (made by scripts/make-app-icons.js)
scripts/                  build-apk.ps1 (signed APKs), make-app-icons.js, testers' install notes
```

### Organization desktop app (`DWJD-ORGANIZATION-DESKTOP`)

```
src/DWJD.Organization.Core/            roles, permissions, validation, models, contracts
src/DWJD.Organization.Infrastructure/  typed API client, sign-in session (DPAPI), Socket.IO live feed
src/DWJD.Organization.Desktop/         WPF app: views, view models (MVVM), theme, live map (WebView2)
tests/DWJD.Organization.Tests/         xUnit tests
installer/                             Inno Setup script for the Windows installer
build/publish.ps1                      runs the tests, publishes, builds the installer
```

---

## 5. Users and roles

| Role | Who | Can |
|---|---|---|
| **Donor** (`user_type: "user"`) | Anyone who signs up | Donate items and money, choose a destination, track riders, see history |
| **Rider** (`user_type: "rider"`) | Approved volunteers | See and accept pickups, verify pickup codes, deliver with photo proof |
| **Admin** | Staff created by the GM | Dashboard overview, plus assigned *responsibilities*: `create_rider` (rider applications and accounts), `create_promotion` (sponsor ads) |
| **GM** (General Manager) | Owner | Everything: manage admins, block users, live operations map, reports and CSV exports, occasion donation review |

**Which app**

Donors use dwjd.online and the DWJD app; riders use the DWJD Rider app only. Anyone can apply to ride from dwjd.online or the DWJD app ("Become a Rider") or from DWJD Rider ("Apply to ride"). Each signs in its own kind of account: the other kind is refused (`account_type_mismatch`), and a saved session of the wrong kind (from before the apps were split) is signed out with a note saying which app to use.

**Becoming a rider**

1. On dwjd.online / in the DWJD app ("Become a Rider" on the landing page) or in the DWJD Rider app ("Apply to ride"): `/become-rider` → email check (`/rider/verify-email`) → application (`/rider/request-account`).
2. An admin with `create_rider` reviews it (`pending → under_review → approved/rejected`) and creates the account (`account_created`). The rider gets login details by email with a download button for the newest DWJD Rider APK (from Drive, see "Releases"), and signs in to the DWJD Rider app. A donor account with the same email is turned into the rider account (and no longer signs in to DWJD).
3. Admins can also create riders directly (`/admin/create-rider`).
4. Rider accounts only come from an approval: Google sign-in never creates one (it answers `no_rider_account`, "apply first"). An unapproved rider account made by Google sign-in before that rule can still apply, and approving the application approves it.

**New admins** get a temporary password and must change it before doing anything else. Their welcome email links the newest DWJD Organization installer published to Drive (`GET /releases/desktop/latest`).

---

## 6. Feature walkthrough

### Donors

| Feature | Where | Notes |
|---|---|---|
| Sign up / log in | `/signup`, `/login` | Email + 6-digit OTP verification, or Google sign-in |
| Donation home | `/afterlogin/donate` | Category cards (keys 1–5), "help me choose" chips, **Riders near you** card, sponsor ads |
| Donate food / clothes / other | `/afterlogin/donate/food` etc. | Item, quantity, free/paid, pickup address (typed or GPS), notes, safety checklist, **Where should it go?** |
| Choose the destination | inside the forms | "Let the rider choose" (default) or pick an orphanage / old-age home / care home within 25 km |
| Track a donation | `/afterlogin/donate/track/:id` | Status steps, pickup code, rider details, live map, nearby riders while waiting, cancel |
| History | `/afterlogin/donate/request` | All donations with status, destination and delivery photo |
| Near orphanages | `/afterlogin/donate/nearorphanages` | Map + list of care homes, filters, road route and directions |
| Money / occasion donation | `/afterlogin/donate/money` | Razorpay payment for an occasion; greeting email to a recipient at a scheduled time; reviewed by the GM |
| AI assistant | floating chat button | Answers questions about DWJD; when logged in, can summarise your own donations |

Only **one item donation can be active** at a time per donor.

### Riders (DWJD Rider app)

| Feature | Where | Notes |
|---|---|---|
| Pickup list | `/afterlogin/pickup/requests` (the app's home) | Open donations, nearest first, live updates; donor's phone hidden until accepted; donor-chosen destination shown |
| Active ride | `/afterlogin/pickup/active` | Navigate to donor → enter pickup code → choose or follow destination → hand-over photo |
| Release / report | active ride | Release a ride back to the pool, or report a problem (spoiled food, wrong items, donor unreachable…) which cancels it and warns future riders |
| My rides | `/afterlogin/pickup/my-rides` | Ride history |

### Public pages

`/` landing page (mission, how it works, developer, contact, map), `/become-rider` (rider application), `/promotion-request` (sponsor form), `/wishes/:token` (greeting page for occasion recipients), `/privacy` (privacy policy and account deletion). The DWJD Rider app has `/login`, `/become-rider` ("Apply to ride") and `/privacy`.

### Organization desktop app

| Page | Who | What |
|---|---|---|
| Dashboard | All admins | Totals and recent activity |
| Live operations | GM | Real-time map of donations, riders on rides and available riders |
| Directory | GM | Donors and riders; activate or deactivate accounts |
| Admin management / Create admin | GM | Create admins, assign responsibilities, activate/deactivate |
| Reports | GM | Overview figures, CSV exports |
| Occasion donations | GM | Approve or reject occasion donations (rejection triggers a refund) |
| Rider management | `create_rider` | Review rider applications, create rider accounts |
| Promotions | `create_promotion` | Review sponsor requests, set price, send Razorpay payment link or UPI QR, go live or pause |
| Change password | Everyone | Required first after a temporary password |

---

## 7. Donation lifecycle

```mermaid
stateDiagram-v2
    [*] --> not_picked: donor posts
    not_picked --> picked: rider accepts
    picked --> not_picked: rider releases
    picked --> collected: rider enters donor's code
    collected --> delivered: photo + GPS verified
    not_picked --> cancelled: donor cancels
    picked --> cancelled: donor cancels / rider reports a problem
    delivered --> [*]
    cancelled --> [*]
```

| Status | Meaning |
|---|---|
| `not_picked` | Waiting for a rider |
| `picked` | A rider accepted and is heading to the donor (name kept for old records) |
| `collected` | Rider verified the pickup code and has the items |
| `delivered` | Handed over at the destination with verified proof |
| `cancelled` | Cancelled by the donor, by a rider report, or by an admin |

**Rules**

- Accepting is atomic: two riders can't accept the same donation, and a rider can only have one active ride.
- The pickup code is 6 digits, generated with a secure random generator; 5 wrong tries lock it until the donor resends a new code.
- If the donor chose a destination, it becomes the delivery destination as soon as the items are collected, and the rider can't change it. Otherwise the rider picks from care homes within 20 km.
- Every change is recorded in `status_history` and pushed live to the donor, the rider and the GM.

---

## 8. Delivery verification

When a rider marks a donation delivered (`POST /rider/mark-delivered`), the API runs these checks in order:

| Check | Rule |
|---|---|
| Destination set | A destination must be chosen first |
| Photo present | Hand-over photo is required (JPEG/PNG/WEBP, file signature checked, max 8 MB) |
| Photo GPS | Photo location within **500 m** of the destination (plus up to 300 m allowance for GPS accuracy) |
| Photo age | Taken within the last **15 minutes** |
| Rider location | Rider's live position when submitting must be at the destination and within 400 m of where the photo was taken |
| AI check | A Groq vision model judges whether it's a genuine hand-over photo and reads the GPS stamp printed on it (must match within 150 m) |

If the AI rejects the photo, the rider can submit anyway: the GPS checks still have to pass, and the delivery is flagged `needs_review` for an admin. The photo is stored on Google Drive and shown to the donor.

---

## 9. Real-time tracking

Socket.IO connections authenticate with the same JWT as the REST API.

| Room | Members | Events |
|---|---|---|
| `donation:<id>` | Donor, assigned rider, GM (after an ownership check) | `donation:update`, `rider:location` |
| `riders:available` | All approved riders | `pickups:new`, `pickups:removed` |
| `ops:live` | GM | `ops:donation`, `ops:location` |

- Riders send GPS every ~3 s over the socket (`rider:location`), or every 10 s over REST (`POST /rider/location`) as a fallback. The server accepts at most one update per second and writes to the database at most every 2 s.
- The rider's last position is also saved on their user record; "riders near you" counts riders seen in the last **10 minutes** within **10 km**, and only returns rounded positions (~100 m), never identities.
- Map pins animate (bobbing bikes, hopping "you" pin), and rider markers glide between updates.

---

## 10. Data model

```mermaid
erDiagram
    USER ||--o{ DONATION : "donates (donor_id)"
    USER ||--o{ DONATION : "delivers (rider_id)"
    USER ||--o{ OCCASION_DONATION : "pays for"
    ADMIN ||--o{ BECOME_RIDER : "reviews"
    BECOME_RIDER |o--o| USER : "creates account"
    ADMIN ||--o{ ADVERTISEMENT : "approves"
    USER ||--o{ OAUTH_LOGIN_CODE : "one-time Google login"
```

| Model | Key fields |
|---|---|
| **User** | `username`, `first_name`, `last_name`, `email`, `phone`, `user_type` (`user`/`rider`), `auth_provider` (`local`/`google`), `google_id`, `password` (bcrypt), `is_verified`, `is_active`, `is_rider_approved`, `token_version`, `rider_location {lat,lng,updated_at}`, OTP and reset fields (hashed, hidden) |
| **Admin** | `username`, `email`, `role` (`gm`/`admin`), `responsibilities` (`create_rider`, `create_promotion`), `must_change_password`, `token_version`, `failed_login_attempts`, `locked_until`, `is_active` |
| **Donation** | donor (`donor_id`, name, email, phone), items (`item_type` food/clothes/other, `item_name`, `quantity`, `price_type`, `remarks`), `pickup_location`, `pickup_coords`, rider (`rider_id`, name, phone, `rider_location`), `preferred_destination`, `delivery_destination`, `delivery_proof`, `donation_status`, `status_history`, timestamps, `otp` (hidden), `rider_report`, `donor_warning` |
| **OccasionDonation** | `referenceCode`, `donor`, `occasionType` (Birthday, Wedding, Memorial…), `recipientName/Email`, `scheduledAt`, `amount` (INR), media, `paymentStatus` (created → paid → refund_pending/refunded), `razorpayOrderId/PaymentId`, `adminStatus` (awaiting_payment → pending_review → approved/rejected), `greetingStatus` (scheduled → sent) |
| **Advertisement** | brand and contact details, `promotion_type`, `placement` (home_page, donation_page…), media, `start_date`/`end_date`, `approved_amount`, `payment_status`, payment link / UPI QR fields, media cleanup status |
| **BecomeRider** | applicant details, `status` (pending, under_review, approved, rejected, account_created), reviewer, created user |
| **OAuthLoginCode** | SHA-256 of a one-time code, `user_id`, 2-minute expiry |

---

## 11. API reference

Base URL: `https://back-end-project-group.onrender.com`. Authenticated routes need `Authorization: Bearer <token>`. Errors return JSON `{ status, message }`.

**Guards:** *Public* · *User* = any donor or rider · *Donor* · *Rider* · *Admin* · *GM* · *Resp:x* = GM or admin with responsibility x.

### Auth and profile

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/signup` | Public | Create account (multipart, optional photo); sends OTP |
| POST | `/verify-otp` | Public | Verify email with the 6-digit code |
| POST | `/resend-otp` | Public | Resend code (60 s cooldown) |
| POST | `/login` | Public | Email + password → JWT |
| POST | `/forgot-password` · `/reset-password` | Public | Password reset by emailed code |
| GET | `/auth/google` | Public | Start Google sign-in (`?user_type=user\|rider`; the apps add `&client=app` (DWJD) or `&client=rider-app` (DWJD Rider), and `&code_challenge=…`) |
| GET | `/oauth2callback` | Public | Google callback → redirects with a one-time code (to the website, or to `online.dwjd.app://auth/callback` / `online.dwjd.rider://auth/callback` for the apps). Never creates a rider account (`google_error=no_rider_account`) |
| POST | `/auth/google/exchange` | Public | Exchange the one-time code for a JWT (`{ code }`; app sign-ins also send `code_verifier`) |
| GET | `/auth/me` · `/me` | User | Current profile |
| PUT | `/update-profile` | User | Change name / phone |
| POST | `/upload-profile-photo` | User | Change photo |

### Donations (donor)

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/donate` | Donor | Create a donation (optional `pickup_coords`, `preferred_destination`) |
| GET | `/donations/active` | Donor | Current active donation |
| GET | `/donations/mine` | Donor | History |
| GET | `/donations/:id` | User | One donation (donor's own or rider's assigned) |
| POST | `/donations/:id/cancel` | Donor | Cancel before collection |
| POST | `/resend-donate-otp` | Donor | New pickup code |
| GET | `/riders/nearby?lat&lng` | Donor | Online riders within 10 km (anonymous) |
| GET | `/donations/:id/nearby-riders` | Donor | Same, around a waiting donation's pickup point |

### Rider

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/rider/available-pickups` | Rider | Open donations, nearest first |
| POST | `/rider/pickup` | Rider | Accept a donation |
| POST | `/rider/reject-pickup` | Rider | Release an accepted donation |
| POST | `/verify-donate-otp` | Rider | Enter the donor's code → collected |
| POST | `/rider/destination` | Rider | Set destination (blocked if the donor chose one) |
| POST | `/rider/mark-delivered` | Rider | Photo + GPS proof → delivered |
| POST | `/rider/report-pickup` | Rider | Report a problem → cancels |
| GET | `/rider/active-ride` · `/rider/my-rides` | Rider | Current ride, history |
| POST | `/rider/location` | Rider | GPS update (REST fallback) |
| POST | `/rider/verify-email` · `/rider/request-account` | Public | Rider application |

### Money / occasion donations

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/occasion-donations` | Donor | Create an occasion donation |
| POST | `/api/occasion-donations/:id/create-order` | Donor | Razorpay order |
| POST | `/api/occasion-donations/:id/verify-payment` | Donor | Verify Razorpay signature and amount |
| POST | `/api/occasion-donations/:id/upload-media` | Donor | Photos/videos for the greeting |
| GET | `/api/occasion-donations/my-requests` | Donor | History |
| GET · PATCH | `/api/occasion-donations/admin` · `/admin/:id/approve` · `/admin/:id/reject` | GM | Review; reject refunds |
| GET | `/api/occasion-donations/public/wishes/:token` | Public | Recipient's greeting page data |

### Promotions, payments, maps, AI

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/advertisements/active` · `/advertisements/active/:id` | Public | Live sponsor ads |
| POST | `/advertisements/request` | Public | Sponsor request form (rate limited) |
| GET · PATCH · POST | `/admin/advertisements/...` | Resp:create_promotion | List, approve, reject, payment link, UPI QR, activate, deactivate, cleanup |
| GET | `/razorpay/public-key` | Public | Checkout key (refused if test mode has a live key) |
| POST | `/webhooks/razorpay` | Razorpay | Signed webhook: payment link paid, QR credited, payment captured, refund processed |
| GET | `/nearby/facilities?lat&lng&radiusKm` | Public | Orphanages / old-age homes (max 25 km, cached) |
| GET | `/nearby/reverse` · `/nearby/route` | Public | Area name, road route |
| POST | `/ai/chat` | Public / User | Streaming assistant; private data only when logged in |

### Android app

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/releases/android/latest?app=user\|rider` | Public | Newest published APK of DWJD (`user`, the default) or DWJD Rider: `{ app, version, download_url, size, published_at, required_after, required_version, grace_days }`, or `version: null` if none (cached 5 min) |
| GET | `/releases/desktop/latest` | Public | The same for the DWJD Organization Windows installer |

### Admin

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/admin/login` | Public | Admin login (lockout after repeated failures) |
| GET | `/admin/me` | Admin | Current admin |
| POST | `/admin/change-password` | Admin | Change (required on first login) |
| GET | `/admin/dashboard/overview` | Admin | Totals |
| POST | `/admin/create-admin` · GET `/admin/admins` · PATCH `/admin/admins/:id/status` | GM | Manage admins |
| PATCH | `/admin/users/:id/status` | GM | Activate / block a user |
| GET | `/admin/dashboard/directory` · `/admin/operations/live` | GM | Directory, live map data |
| GET | `/admin/reports/overview` · `/admin/reports/export/:type` | GM | Reports, CSV export |
| POST | `/admin/create-rider` | Resp:create_rider | Create a rider directly |
| GET · PATCH · POST | `/admin/rider-requests` · `/:id/status` · `/:id/create-account` | Resp:create_rider | Rider applications |

---

## 12. Security

| Area | Measure |
|---|---|
| Passwords | bcrypt (12 rounds); 8–128 chars with a letter and a number |
| Codes | 6-digit secure-random OTPs, stored as HMAC hashes, 10-minute expiry, 5 attempts |
| Sessions | JWT (HS256, issuer checked); `token_version` revokes all sessions on password change; account state rechecked on every request |
| Login | Constant-time comparison and dummy hashing (no user enumeration); admin lockout |
| Google sign-in | Signed state + nonce cookie; one-time login code (2 min, hashed); linking Google to an unverified account removes the unverified password |
| Roles | Route guards per role and responsibility; donors and riders only see their own records |
| Input | Mongo operator keys (`$`, `.`) stripped from all input; length limits; coordinate validation |
| Uploads | Type allow-list + real file-signature check; size limits |
| Payments | Razorpay webhook HMAC (timing-safe); amount, currency and status verified; test-mode guard refuses live keys |
| Transport | HTTPS, helmet, CORS allow-list, rate limits (global, login, OTP, forms, AI, location) |
| Frontends | Map popups render text only (no HTML injection); headers: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, referrer and permissions policies |
| Privacy | Donor phone shared only with the accepting rider; nearby riders anonymised; privacy policy at `/privacy` |
| Secrets | Only in environment variables; `.env`, keystores and `local.properties` are git-ignored |

---

## 13. Background jobs

Run by `node-cron` inside the API process (disable with `ENABLE_JOBS=false`).

| Job | Schedule | Does |
|---|---|---|
| `promotion-cleanup` | every 5 min | Deactivates expired promotions and deletes their media from Drive |
| `wish-emails` | every minute | Sends occasion greeting emails whose scheduled time has come |

---

## 14. Configuration (environment variables)

Backend `.env` (see `.env.example`):

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Long random secret (48+ chars) |
| `PORT`, `NODE_ENV` | | Server port, `production` |
| `JWT_EXPIRES`, `ADMIN_JWT_EXPIRES` | | Token lifetimes (default `7d`, `12h`) |
| `FRONTEND_URL`, `CORS_ORIGINS` | | Allowed sites (extra origins comma-separated) |
| `ADMIN_APP_DOWNLOAD_URL` | | Optional link to the Organization desktop installer, shown in new-admin emails |
| `BREVO_API_KEY`, `EMAIL_SENDER`, `EMAIL_SENDER_NAME` | | Email |
| `GOOGLE_OAUTH_CLIENT_ID`, `_CLIENT_SECRET`, `_REDIRECT_URI`, `_REFRESH_TOKEN`, `_STATE_SECRET` | | Google sign-in and Drive |
| `GOOGLE_DRIVE_*_FOLDER_ID` | | Drive folders (customers, riders, advertisements, occasion donations, delivery proofs) |
| `RAZORPAY_MODE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | | Payments (`test` by default) |
| `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_VISION_MODEL` | | AI chat and photo checks |
| `WISH_TOKEN_ENCRYPTION_KEY` | | 64 hex chars, for greeting links |
| `ENABLE_JOBS`, `APP_USER_AGENT` | | Jobs on/off, user agent for map services |

The user site reads the API address from `src/api.js` (`BASE_URL`). The Organization desktop app reads it from `appsettings.json` (`Api:BaseUrl`) or the `DWJD_Api__BaseUrl` environment variable.

---

## 15. Running locally

**Requirements:** Node.js 20+, a MongoDB database (Atlas or local); for the desktop app, Windows and the .NET 10 SDK.

```bash
# API
cd back-end-project-group
npm install
cp .env.example .env        # fill in at least MONGO_URI and JWT_SECRET
npm start                   # http://localhost:5000

# Donor website (and the DWJD app's screens)
cd project_group
npm install
npm run dev                 # http://localhost:5173
# the DWJD Rider app's screens instead (PowerShell: $env:VITE_APP_VARIANT='rider'; npm run dev)
VITE_APP_VARIANT=rider npm run dev

# Organization desktop app (Windows)
cd DWJD-ORGANIZATION-DESKTOP
dotnet run --project src/DWJD.Organization.Desktop
```

`localhost:5173` is already allowed by the API's CORS list. Point `BASE_URL` in `src/api.js` at your local API if you aren't using the live one; for the desktop app, set `DWJD_Api__BaseUrl=http://localhost:5000` before starting it.

---

## 16. Deployment

| Part | Host | How |
|---|---|---|
| API | Render (Web Service) | Auto-deploys from `main`; start command `npm start`; set the env vars above. Free instances sleep when idle, so the first request can take ~30 s |
| Donor website | Vercel | Auto-deploys from `main`; `vercel.json` rewrites all paths to `index.html` and sets security headers. Builds without `VITE_APP_VARIANT`, so it's the donor version |
| Organization desktop app | Windows installer | `build/publish.ps1` builds `DWJD-Organization-Setup-<version>.exe`; send it to admins. A newer version installs over the old one |
| Database | MongoDB Atlas | Allow Render's outbound IPs (or 0.0.0.0/0 with a strong password) |
| Razorpay webhook | Razorpay dashboard | `https://<api>/webhooks/razorpay` with `RAZORPAY_WEBHOOK_SECRET` |
| Google OAuth | Google Cloud console | Redirect URI = `https://<api>/oauth2callback` |

---

## 17. Android apps

Two apps are built from this project with **Capacitor**. They share all the code: a build-time switch, `VITE_APP_VARIANT` (`src/lib/variant.js`, `vite.config.js`), decides which screens a build has, and Android **product flavors** (`android/app/build.gradle`) give each app its own name, ID and icons.

| | DWJD | DWJD Rider |
|---|---|---|
| For | donors (the same as dwjd.online) | riders |
| `VITE_APP_VARIANT` | `user` (default) | `rider` |
| Flavor / application ID | `user` / `online.dwjd.app` | `rider` / `online.dwjd.rider` |
| Screens | landing, sign-up, donations, tracking, profile | sign-in, Apply to ride, pickups, active ride, my rides, profile |
| Signs in | donor accounts | approved rider accounts |
| Google sign-in returns on | `online.dwjd.app://auth/callback` | `online.dwjd.rider://auth/callback` |
| Logo | white leaf-heart on green | white delivery scooter on blue |

- Never change `online.dwjd.app`: phones only update an app with the same ID and signing key.
- Inside both apps the page origin is `https://localhost`, which the API allows. `capacitor.config.json` says `online.dwjd.app`; the real ID comes from the flavor.
- DWJD Rider's name and sign-in link scheme are in `android/app/src/rider/res/values/strings.xml`, its icons in `src/rider/res` and its camera permission in `src/rider/AndroidManifest.xml`. These add to or replace what's in `src/main`.
- Each web build writes `app-variant.txt` (`user` or `rider`) into `dist/`; the build script checks each APK carries the right one.

```bash
cd project_group
npm run android:sync        # DWJD web build + cap sync android
npm run android:open        # open in Android Studio (choose the userDebug or riderDebug build variant)
# or build a debug APK from the command line, after a web build + cap sync of the same app:
cd android && ./gradlew assembleUserDebug     # DWJD; assembleRiderDebug for DWJD Rider
```

- Permissions: fine/coarse location in both apps (nearby riders and places, live tracking, GPS pickup, delivery proof); camera in DWJD Rider only (application photo, delivery photo).
- **Logos** are drawn in `src/lib/brandMarks.js`, which the screens also use (`components/BrandMark.jsx`). After changing one, run `node scripts/make-app-icons.js`: it draws `assets/user/` and `assets/rider/`, turns them into Android icons and splash screens with `@capacitor/assets` (DWJD's into `src/main/res`, DWJD Rider's into `src/rider/res`) and writes the website's `public/favicon.svg`. Don't run `capacitor-assets generate` by hand: it writes only to `src/main/res`.
- The Android 12+ launch screen shows the app icon on the app's dark background (`windowSplashScreenBackground` in `styles.xml`).
- Gradle 9.2 is used so it builds with Android Studio's bundled Java 25.
- Native plugins: `@capacitor/app` (back button: back goes to the previous screen, and on the first screen it leaves the app) and `@capacitor/browser` (Google sign-in tab). The glue is in `src/lib/native.js`.
- `@capacitor/cli` stays on 8.x while this PC has Node 22: CLI 9 needs Node 24. After installing Node 24, move it to the same 9.x as `@capacitor/core`.

**Google sign-in in the apps**

Google blocks sign-in inside app web views, so each app opens `/auth/google?client=app` (DWJD) or `?client=rider-app` (DWJD Rider), with `&code_challenge=…`, in a browser tab. The backend ends that sign-in at the app's own link, `online.dwjd.app://auth/callback?code=…` or `online.dwjd.rider://auth/callback?code=…`, instead of the website. Android hands that link to the app (intent filter in `AndroidManifest.xml`; the scheme is `custom_url_scheme` in each app's `strings.xml`), and the app redeems the code at `/auth/google/exchange` together with its `code_verifier` (PKCE, S256). A code from an app sign-in can't be redeemed without that secret. Website sign-ins are unchanged.

**Releases for testers (signed APKs)**

1. Raise `"version"` in `package.json` (1.0.0 → 1.0.1 for fixes, 1.1.0 for features). Both apps get it. The Android versionCode is derived from it (`1.2.3` → 10203) and must grow, or phones refuse the update.
2. Run `npm run android:release`. For each app (DWJD Rider first, then DWJD, so what's left in `dist/` is the donor build) it builds the web app with that app's `VITE_APP_VARIANT`, syncs, builds that flavor's release APK with Gradle, checks the package, name, version, signature and web build inside, and publishes the APK to Google Drive. The results are `artifacts/DWJD-<version>/` and `artifacts/DWJD-Rider-<version>/`, each with the APK, `How to install.txt` for testers (templates in `scripts/`: `How to install.txt` and `How to install - Rider.txt`), `SHA256SUMS.txt` and `Download link.txt`. `npm run android:apk` does the same without publishing; add `-- -App user` or `-- -App rider` for one app.
3. Everyone who has an app gets an "Update available" card for that app's new version and updates inside the app (see below). Only new testers need the link from `Download link.txt` and the install notes. A new version installs over the old one and keeps their data.
4. Urgent fix that everyone must install at once: publish it with `--required` (`node scripts/publish-android-release.js <apk> <version> <app> --required` in the backend).

**How updates reach installed apps**

- Publishing runs the backend's `scripts/publish-android-release.js <apk> <version> <user|rider>` (it needs the backend's `.env`; the build looks for `back-end-project-group` next to this project, or pass `-BackendDir`). It uploads the APK with the backend's Drive account to the Drive folder "DWJD Android releases", tags it with its version and app (app properties `dwjdAndroidRelease`, `version` and `app`; a file without `app` counts as DWJD) and lets anyone with the link download it. Publishing a version of an app again replaces its file and keeps the link.
- `GET /releases/android/latest?app=user|rider` returns that app's newest tagged version (DWJD when `app` is missing, which is what DWJD 1.0.0 asks) and a direct download link (`drive.usercontent.google.com/download?…&confirm=t`, which skips Drive's "can't scan this file for viruses" page). The answer is cached for 5 minutes. To withdraw a release, move its file to the Drive bin.
- `src/components/UpdatePrompt.jsx` asks about its own app a few seconds after the app starts and each time the person returns to it (it reuses an answer for 30 minutes). When the server has a newer version than the installed one, it shows the card with the days left to update. "Update now" downloads the APK inside the app (native plugin `android/app/src/main/java/online/dwjd/app/AppUpdaterPlugin.java`, with a progress bar), checks it is a newer build of the same app, and opens Android's installer. The first time, Android asks the person to allow installs from the app ("Install unknown apps"); the card explains it and continues by itself afterwards. "Later" hides the card until the app is next started. Apps older than 1.2.0 have no plugin and download in a browser tab instead.
- **Required updates.** Each release has a grace period: `UPDATE_GRACE_DAYS` on the backend (default 7 days) from its first upload, or none if published with `--required`. `required_version` is the newest release whose grace period is over. An app older than that shows a full-screen "Update required" with only "Update now", and the backend refuses its requests with HTTP 426 `update_required` (`middleware/appVersion.js`). The apps send `X-DWJD-App` and `X-DWJD-App-Version` on every request (`src/lib/native.js`); requests from the Android WebView without them (apps up to 1.1.0) count as 1.1.0. The desktop app is recognised by its User-Agent. The website is never blocked.

Every release of both apps is signed with the same key: `D:\DWJD\_signing\dwjd-android-release.jks`. `android/keystore.properties` (git-ignored) points to it. Keep two backups of the `_signing` folder. If the key is lost, testers must uninstall before they can install a newer version. Earlier debug builds were signed with a different (debug) key, so anyone who has one must uninstall it once before installing 1.0.0.

**Publishing to Google Play**

1. Use the same release key as the upload key (Play App Signing), or create a separate upload key. Keep keys out of git: `*.jks`, `*.keystore` and `keystore.properties` are ignored.
2. They are two Play listings: DWJD (`online.dwjd.app`) and DWJD Rider (`online.dwjd.rider`). Build each signed bundle right after that app's web build and `cap sync`: `cd android && ./gradlew bundleUserRelease` or `bundleRiderRelease` (signed from `keystore.properties`).
3. In Play Console, for each: app listing, `assets/user/playstore-icon-512.png` or `assets/rider/playstore-icon-512.png`, screenshots, content rating, data-safety form (location, photos, personal info; camera for DWJD Rider), and the privacy policy URL `https://www.dwjd.online/privacy` (account deletion: `/privacy#delete-account`).
4. New personal developer accounts must run a closed test with at least 12 testers for 14 days before production.

---

## 18. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| First request is slow or times out | Render free instance waking up; retry after ~30 s |
| `Origin not allowed` (403) | Add the site to `CORS_ORIGINS` |
| "Riders near you" shows none | Riders only count while they have the pickup list or a ride open (last 10 min) |
| No care homes found | Public map servers are busy; results are cached and the search falls back automatically. Try again later or let the rider choose |
| Payments blocked | `RAZORPAY_MODE=test` with a live key (or the reverse) — use matching keys |
| Delivery rejected "too far" | Photo must be taken at the destination within 500 m; turn on precise location |
| Vite build error `html-inline-proxy … index.html?html-proxy` on Windows | Intermittent drive-letter case issue; run the build again |
| Gradle "Unsupported class file major version" | Use the Gradle wrapper in the repo (9.2) with Android Studio's JBR (set `JAVA_HOME` to it; the build script does) |
| "Rider accounts use the DWJD Rider app now" / "This app is for DWJD riders" | The account belongs in the other app: riders sign in to DWJD Rider, donors to DWJD or dwjd.online |
| Rider app's Google sign-in: "isn't a DWJD rider yet" | No rider account has that email: apply in the app, or sign in with the email the approval was sent to |

---

*Last updated: 12 December 2026.*
