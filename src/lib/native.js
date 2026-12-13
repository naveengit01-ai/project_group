// Android app glue (Capacitor). On the website nothing here runs.
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { APP_VARIANT, APP_VERSION, IS_RIDER_APP } from "./variant";
import { BASE_URL } from "../api";

export const isNativeApp = Capacitor.isNativePlatform();

// Google sign-in in the app ends by opening this link, which Android hands
// back to the app (intent filter in android/app/src/main/AndroidManifest.xml;
// the scheme is custom_url_scheme in each app's strings.xml). The backend
// sends it for the client named here (APP_RETURN_LINKS in its auth.routes.js).
const CLIENT = IS_RIDER_APP ? "rider-app" : "app";
const RETURN_LINK = IS_RIDER_APP ? "online.dwjd.rider://auth/callback" : "online.dwjd.app://auth/callback";
const VERIFIER_KEY = "dwjd_google_verifier";

const base64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/**
 * Google doesn't allow sign-in inside an app's web view, so the app signs in
 * in a browser tab. The one-time code it gets back is bound to a secret that
 * never leaves the app (PKCE), so another app that catches the return link
 * can't use the code.
 *
 * authUrl: the backend's /auth/google address. onClosed: runs when the
 * person closes the tab without finishing.
 */
export async function openGoogleSignIn(authUrl, onClosed) {
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  localStorage.setItem(VERIFIER_KEY, verifier);

  const url = new URL(authUrl);
  url.searchParams.set("client", CLIENT);
  url.searchParams.set("code_challenge", base64Url(new Uint8Array(digest)));

  const closed = await Browser.addListener("browserFinished", () => {
    closed.remove();
    onClosed?.();
  });
  try {
    await Browser.open({ url: url.toString() });
  } catch (error) {
    closed.remove();
    throw error;
  }
}

/** The app's secret for the Google sign-in that is finishing, read once. */
export function takeGoogleVerifier() {
  if (!isNativeApp) return undefined;
  const verifier = localStorage.getItem(VERIFIER_KEY);
  localStorage.removeItem(VERIFIER_KEY);
  return verifier || undefined;
}

/** Android back button and the sign-in return link. Runs once per page load. */
// Fired when the server says this version is too old (HTTP 426); the
// UpdatePrompt then shows "Update required".
export const UPDATE_REQUIRED_EVENT = "dwjd:update-required";

// Every request to the DWJD server says which app and version sent it, so the
// server can turn away versions whose time to update is over.
function tagServerRequests() {
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (!url.startsWith(BASE_URL)) return nativeFetch(input, init);

    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
    headers.set("X-DWJD-App", APP_VARIANT);
    headers.set("X-DWJD-App-Version", APP_VERSION);
    const response = await nativeFetch(input, { ...init, headers });

    if (response.status === 426) {
      response.clone().json()
        .then((data) => window.dispatchEvent(new CustomEvent(UPDATE_REQUIRED_EVENT, { detail: data })))
        .catch(() => window.dispatchEvent(new CustomEvent(UPDATE_REQUIRED_EVENT, { detail: {} })));
    }
    return response;
  };
}

export function initNativeApp() {
  if (!isNativeApp) return;

  tagServerRequests();

  // Back goes to the previous screen; on the first screen it leaves the app.
  App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else App.minimizeApp();
  });

  App.addListener("appUrlOpen", ({ url }) => {
    if (!url?.startsWith(RETURN_LINK)) return;
    Browser.close().catch(() => {});

    const query = url.includes("?") ? url.slice(url.indexOf("?")) : "";
    const failed = new URLSearchParams(query).has("google_error");
    window.location.replace(failed ? `/login${query}` : `/auth/callback${query}`);
  });
}
