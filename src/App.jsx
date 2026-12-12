
import { Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense, useState } from "react";

// Authentication
import OpeningPage from "./Opening_page";
const Signup = lazy(() => import("./pages/Signup"));
const VerifyOtp = lazy(() => import("./pages/VerifyOtp"));
import Login from "./pages/Login";
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const BecomeRider = lazy(() => import("./BecomeRider"));

// Main
import Afterlogin from "./pages/Afterlogin";
const PromotionRequest = lazy(() => import("./PromotionRequest"));

// Navbar
import Home from "./pages/Navbar/Home";
const About = lazy(() => import("./pages/Navbar/About"));
const Contact = lazy(() => import("./pages/Navbar/Contact"));

// Profile
const Myprofile = lazy(() => import("./pages/Navbar/Profile/Myprofile"));
const Edit = lazy(() => import("./pages/Navbar/Profile/Edit"));

// Donate
const DonationsType = lazy(() => import("./pages/Navbar/Donate/Donations_Type"));
const Food = lazy(() => import("./pages/Navbar/Donate/Food"));
const Cloths = lazy(() => import("./pages/Navbar/Donate/Cloths"));
const MoneyDonate = lazy(() => import("./pages/Navbar/Donate/MoneyDonate"));
const Other = lazy(() => import("./pages/Navbar/Donate/Other"));
const MyRequests = lazy(() => import("./pages/Navbar/Donate/my_requests"));
const NearbyOrphanages = lazy(() => import("./pages/Navbar/Donate/Near_orphanages"));
const TrackDonation = lazy(() => import("./pages/Navbar/Donate/TrackDonation"));

// Pickup
const UsersRequests = lazy(() => import("./pages/Navbar/Pickup/Users_requests"));
const ActiveRide = lazy(() => import("./pages/Navbar/Pickup/ActiveRide"));
const MyRides = lazy(() => import("./pages/Navbar/Pickup/My_rides"));
import NetworkStatus, { PageLoader } from "./NetworkStatus";
import UpdatePrompt from "./components/UpdatePrompt";
// Public wishes page
const Wishes = lazy(() => import("./pages/Wishes"));
const Privacy = lazy(() => import("./pages/Privacy"));

// Auth
import ProtectedRoute from "./hooks/ProtectedRoute";
import GuestOnly from "./hooks/GuestOnly";
import { DonorOnly, NoActiveDonation, RiderOnly } from "./hooks/RoleGuards";

export default function App() {
  const [email, setEmail] = useState(null);

  return (
    <>
    <NetworkStatus />
    <UpdatePrompt />
    <Suspense fallback={<PageLoader full label="Loading…" />}>
    <Routes>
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

      {/* PRIVACY POLICY (public: linked from the Play Store listing) */}
      <Route path="/privacy" element={<Privacy />} />

      {/* PUBLIC OCCASION WISHES */}
      {/* No login is required to open this page. */}
      <Route
        path="/wishes/:token"
        element={<Wishes />}
      />

      {/* USER / RIDER DASHBOARD */}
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

        {/* PICKUP (riders) */}
        <Route path="pickup/requests" element={<RiderOnly><UsersRequests /></RiderOnly>} />
        <Route path="pickup/active" element={<RiderOnly><ActiveRide /></RiderOnly>} />
        <Route path="pickup/my-rides" element={<RiderOnly><MyRides /></RiderOnly>} />
        {/* Old multi-page ride flow now lives on the Active Ride screen */}
        <Route path="pickup/direction" element={<Navigate to="/afterlogin/pickup/active" replace />} />
        <Route path="pickup/verify" element={<Navigate to="/afterlogin/pickup/active" replace />} />
        <Route path="pickup/delivery" element={<Navigate to="/afterlogin/pickup/active" replace />} />
      </Route>

      {/* OTHER ROUTES */}
      <Route
        path="/become-rider"
        element={<BecomeRider />}
      />

      <Route
        path="/promotion-request"
        element={<PromotionRequest />}
      />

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
