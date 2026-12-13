import { Navigate } from "react-router-dom";
import { getUser } from "./useAuth";
import { useActiveDonation } from "./useActiveDonation";

/** Only riders can open rider screens. */
export function RiderOnly({ children }) {
  const user = getUser();
  if (user?.user_type !== "rider") return <Navigate to="/afterlogin" replace />;
  return children;
}

/** Only donors (not riders) can create donations. (Riders use the DWJD Rider app.) */
export function DonorOnly({ children }) {
  const user = getUser();
  if (user?.user_type === "rider") return <Navigate to="/afterlogin" replace />;
  return children;
}

/**
 * Pickup donation forms (food / clothes / other): a donor can have only one in
 * progress, so send them to the live tracker instead of a new form.
 */
export function NoActiveDonation({ children }) {
  const active = useActiveDonation();
  if (active === undefined) return null; // brief check; avoids flashing the form
  if (active) return <Navigate to={`/afterlogin/donate/track/${active._id}`} replace state={{ blocked: true }} />;
  return children;
}
