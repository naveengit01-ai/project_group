import { Navigate } from "react-router-dom";
import { isLoggedIn } from "./useAuth";

/**
 * Pages for signed-out visitors (landing, login). Checks the session on every
 * render, so it is correct right after logout: deciding this once in App's render
 * left a stale "logged in" answer and caused a /login <-> /afterlogin redirect loop.
 */
export default function GuestOnly({ children }) {
  if (isLoggedIn()) return <Navigate to="/afterlogin" replace />;
  return children;
}
