import { useEffect, useState } from "react";
import { apiFetch } from "../api";

/** Loads the donor's in-progress pickup donation: undefined while loading, then the donation or null. */
export function useActiveDonation() {
  const [active, setActive] = useState(undefined);

  useEffect(() => {
    let alive = true;
    apiFetch("/donations/active")
      .then((data) => alive && setActive(data.donation || null))
      .catch(() => alive && setActive(null));
    return () => {
      alive = false;
    };
  }, []);

  return active;
}
