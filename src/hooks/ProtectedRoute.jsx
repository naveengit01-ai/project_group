import { Navigate } from "react-router-dom";
import { getUser, isLoggedIn, logout } from "./useAuth";
import { IS_RIDER_APP } from "../lib/variant";

// Riders use the DWJD Rider app; donors (and admins) use DWJD and dwjd.online.
const belongsHere = (type) => (IS_RIDER_APP ? type === "rider" : type !== "rider");

export default function ProtectedRoute({ children }) {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }

  // A session from before the apps were split, or the other kind of account:
  // sign it out and say which app to use (Login shows the message).
  if (!belongsHere(getUser()?.user_type)) {
    logout();
    return <Navigate to="/login?wrong_app=1" replace />;
  }

  return children;
}
