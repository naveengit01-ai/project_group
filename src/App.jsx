
import { Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, useState } from "react";
import { IS_RIDER_APP } from "./lib/variant";

// One codebase, two apps (lib/variant.js): the website dwjd.online and the
// DWJD app for donors, and the DWJD Rider app. Each build has only its own
// screens: the other app's are left out of it.
// (lazy() only wraps a loader, hence /* @__PURE__ */: an unused screen drops out.)

// Authentication
import OpeningPage from "./Opening_page";
const Signup = /* @__PURE__ */ lazy(() => import("./pages/Signup"));
const VerifyOtp = /* @__PURE__ */ lazy(() => import("./pages/VerifyOtp"));
import Login from "./pages/Login";
const AuthCallback = /* @__PURE__ */ lazy(() => import("./pages/AuthCallback"));
const BecomeRider = /* @__PURE__ */ lazy(() => import("./BecomeRider"));

// Main
import Afterlogin from "./pages/Afterlogin";
const PromotionRequest = /* @__PURE__ */ lazy(() => import("./PromotionRequest"));

// Navbar
import Home from "./pages/Navbar/Home";
const About = /* @__PURE__ */ lazy(() => import("./pages/Navbar/About"));
const Contact = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Contact"));

// Profile
const Myprofile = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Profile/Myprofile"));
const Edit = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Profile/Edit"));

// Donate
const DonationsType = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/Donations_Type"));
const Food = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/Food"));
const Cloths = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/Cloths"));
const MoneyDonate = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/MoneyDonate"));
const Other = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/Other"));
const MyRequests = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/my_requests"));
const NearbyOrphanages = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/Near_orphanages"));
const TrackDonation = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Donate/TrackDonation"));

// Pickup
const UsersRequests = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Pickup/Users_requests"));
const ActiveRide = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Pickup/ActiveRide"));
const MyRides = /* @__PURE__ */ lazy(() => import("./pages/Navbar/Pickup/My_rides"));
import NetworkStatus, { PageLoader } from "./NetworkStatus";
import UpdatePrompt from "./components/UpdatePrompt";
// Public wishes page
const Wishes = /* @__PURE__ */ lazy(() => import("./pages/Wishes"));
const Privacy = /* @__PURE__ */ lazy(() => import("./pages/Privacy"));

// Auth
import ProtectedRoute from "./hooks/ProtectedRoute";
import GuestOnly from "./hooks/GuestOnly";
import RootRedirect from "./hooks/RootRedirect";
import { DonorOnly, NoActiveDonation, RiderOnly } from "./hooks/RoleGuards";

export default function App() {
  const [email, setEmail] = useState(null);

  return (
    <>
    <NetworkStatus />
    <UpdatePrompt />
    <Suspense fallback={<PageLoader full label="Loading…" />}>
    <Routes>
      {IS_RIDER_APP ? (
        <>
          {/* ---------- DWJD RIDER APP ---------- */}

          {/* ROOT: the rider's pickups, or sign in */}
          <Route path="/" element={<RootRedirect />} />

          {/* AUTHENTICATION */}
          <Route
            path="/login"
            element={<GuestOnly><Login /></GuestOnly>}
          />

          {/* New riders apply here; an admin approves them. */}
          <Route
            path="/become-rider"
            element={<GuestOnly><BecomeRider /></GuestOnly>}
          />

          <Route
            path="/verify-otp"
            element={<VerifyOtp email={email} />}
          />

          <Route
            path="/auth/callback"
            element={<AuthCallback />}
          />

          {/* PRIVACY POLICY (public) */}
          <Route path="/privacy" element={<Privacy />} />

          {/* RIDER WORKSPACE */}
          <Route
            path="/afterlogin"
            element={
              <ProtectedRoute>
                <Afterlogin />
              </ProtectedRoute>
            }
          >
            {/* HOME is the pickup list (Afterlogin sends it there) */}
            <Route index element={<Navigate to="pickup/requests" replace />} />

            {/* NAVBAR */}
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />

            {/* PROFILE */}
            <Route path="profile" element={<Myprofile />} />
            <Route path="profile/edit" element={<Edit />} />

            {/* PICKUP */}
            <Route path="pickup/requests" element={<RiderOnly><UsersRequests /></RiderOnly>} />
            <Route path="pickup/active" element={<RiderOnly><ActiveRide /></RiderOnly>} />
            <Route path="pickup/my-rides" element={<RiderOnly><MyRides /></RiderOnly>} />
            {/* Old multi-page ride flow now lives on the Active Ride screen */}
            <Route path="pickup/direction" element={<Navigate to="/afterlogin/pickup/active" replace />} />
            <Route path="pickup/verify" element={<Navigate to="/afterlogin/pickup/active" replace />} />
            <Route path="pickup/delivery" element={<Navigate to="/afterlogin/pickup/active" replace />} />
          </Route>
        </>
      ) : (
        <>
          {/* ---------- DWJD.ONLINE AND THE DWJD APP (donors) ---------- */}

          {/* ROOT */}
          <Route
            path="/"
            element={<GuestOnly><OpeningPage /></GuestOnly>}
          />

          {/* AUTHENTICATION */}
          <Route
            path="/signup"
            element={<Signup setEmail={setEmail} />}
          />

          <Route
            path="/verify-otp"
            element={<VerifyOtp email={email} />}
          />

          <Route
            path="/login"
            element={<GuestOnly><Login /></GuestOnly>}
          />

          <Route
            path="/auth/callback"
            element={<AuthCallback />}
          />

          {/* Anyone can apply to ride; once an admin approves, the email links
              the DWJD Rider app. */}
          <Route
            path="/become-rider"
            element={<GuestOnly><BecomeRider /></GuestOnly>}
          />

          {/* PRIVACY POLICY (public: linked from the Play Store listing) */}
          <Route path="/privacy" element={<Privacy />} />

          {/* PUBLIC OCCASION WISHES */}
          {/* No login is required to open this page. */}
          <Route
            path="/wishes/:token"
            element={<Wishes />}
          />

          {/* USER DASHBOARD */}
          <Route
            path="/afterlogin"
            element={
              <ProtectedRoute>
                <Afterlogin />
              </ProtectedRoute>
            }
          >
            {/* HOME */}
            <Route index element={<Home />} />

            {/* NAVBAR */}
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />

            {/* PROFILE */}
            <Route path="profile" element={<Myprofile />} />
            <Route path="profile/edit" element={<Edit />} />

            {/* DONATE */}
            <Route path="donate" element={<DonorOnly><DonationsType /></DonorOnly>} />
            <Route path="donate/food" element={<DonorOnly><NoActiveDonation><Food /></NoActiveDonation></DonorOnly>} />
            <Route path="donate/clothes" element={<DonorOnly><NoActiveDonation><Cloths /></NoActiveDonation></DonorOnly>} />
            <Route path="donate/money" element={<DonorOnly><MoneyDonate /></DonorOnly>} />
            <Route path="donate/other" element={<DonorOnly><NoActiveDonation><Other /></NoActiveDonation></DonorOnly>} />
            <Route path="donate/request" element={<DonorOnly><MyRequests /></DonorOnly>} />
            <Route path="donate/track/:id" element={<DonorOnly><TrackDonation /></DonorOnly>} />
            <Route
              path="donate/nearorphanages"
              element={<NearbyOrphanages />}
            />
          </Route>

          {/* OTHER ROUTES */}
          <Route
            path="/promotion-request"
            element={<PromotionRequest />}
          />
        </>
      )}

      {/* FALLBACK */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
    </Suspense>
    </>
  );
}
