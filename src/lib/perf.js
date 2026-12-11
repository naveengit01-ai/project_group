// Decides once, at startup, whether to run the app in "lite" mode:
// phones, low-power devices, data saver, or a reduced-motion preference.
// Lite mode removes frosted-glass blur, stops endlessly looping movement and
// keeps simple fades, which is what makes scrolling smooth on phones.

function detectLite() {
  if (typeof window === "undefined") return false;
  const mq = (q) => window.matchMedia?.(q).matches;
  const nav = window.navigator || {};

  if (mq("(prefers-reduced-motion: reduce)")) return true;
  if (nav.connection?.saveData) return true;
  if (mq("(pointer: coarse)") && mq("(max-width: 1024px)")) return true; // phones and tablets
  if (mq("(max-width: 820px)")) return true;
  if (Number(nav.hardwareConcurrency) > 0 && nav.hardwareConcurrency <= 4) return true;
  if (Number(nav.deviceMemory) > 0 && nav.deviceMemory <= 4) return true;
  return false;
}

export const LITE_MODE = detectLite();

if (LITE_MODE && typeof document !== "undefined") {
  document.documentElement.classList.add("lite");
}
