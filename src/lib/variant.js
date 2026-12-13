// Which app this build is. Set at build time with VITE_APP_VARIANT:
//   user  (default) the website dwjd.online and the DWJD Android app, for donors
//   rider           the DWJD Rider Android app
// scripts/build-apk.ps1 builds each Android app with its own setting.
export const APP_VARIANT = import.meta.env.VITE_APP_VARIANT === "rider" ? "rider" : "user";
export const IS_RIDER_APP = APP_VARIANT === "rider";
export const APP_NAME = IS_RIDER_APP ? "DWJD Rider" : "DWJD";
// Under the name on the sign-in screens. DWJD: Don't Waste, Just Donate.
export const APP_TAGLINE = IS_RIDER_APP ? "DON'T WASTE · JUST DELIVER" : "DON'T WASTE · JUST DONATE";

// The account type this app signs in. Each app only works with its own kind.
export const ACCOUNT_TYPE = IS_RIDER_APP ? "rider" : "user";

// Shown when someone signs in to the wrong app.
export const WRONG_APP_MESSAGE = IS_RIDER_APP
  ? "This app is for DWJD riders. Donors use the DWJD app or dwjd.online."
  : "Rider accounts use the DWJD Rider app now. Please sign in there.";

// This build's version (package.json "version", fixed at build time).
export const APP_VERSION = import.meta.env.VITE_APP_VERSION || "0.0.0";
