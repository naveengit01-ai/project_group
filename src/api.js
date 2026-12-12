// ============================================
// BASE URL
// One place for the backend address. Override per environment with
// VITE_API_URL (Vercel project settings or a local .env file).
// ============================================

export const BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://back-end-project-group.onrender.com"
).replace(/\/$/, "");


// ============================================
// SESSION
// ============================================

export function getToken() {
  return localStorage.getItem("token");
}

export function authHeaders(extra = {}) {
  const token = getToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

function handleSessionExpired() {
  clearSession();
  if (!window.location.pathname.startsWith("/login")) {
    const next = encodeURIComponent(window.location.pathname);
    window.location.assign(`/login?expired=1&next=${next}`);
  }
}


// ============================================
// COMMON API RESPONSE HANDLER
// ============================================

async function handleResponse(res) {
  let result;

  try {
    result = await res.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!res.ok) {
    const error = new Error(
      result.message || result.status || "Something went wrong."
    );

    error.status = result.status;
    error.httpStatus = res.status;
    error.data = result;

    throw error;
  }

  return result;
}


// ============================================
// AUTHENTICATED REQUESTS
// apiFetch("/donations/active")
// apiFetch("/donate", { method: "POST", body: {...} })
// Sends the saved token, encodes JSON bodies, and signs the user out
// when the server says the session is no longer valid.
// ============================================

export async function apiFetch(path, options = {}) {
  const { body, headers = {}, auth = true, ...rest } = options;
  const isForm = body instanceof FormData;
  const token = getToken();

  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      Accept: "application/json",
      ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (res.status === 401 && auth && token) {
    handleSessionExpired();
  }

  return handleResponse(res);
}


// ============================================
// SIGNUP
// ============================================

export async function signup(data) {
  const isFormData = data instanceof FormData;

  const res = await fetch(`${BASE_URL}/signup`, {
    method: "POST",

    ...(isFormData
      ? {}
      : {
          headers: {
            "Content-Type": "application/json",
          },
        }),

    body: isFormData ? data : JSON.stringify(data),
  });

  return handleResponse(res);
}


// ============================================
// VERIFY OTP
// ============================================

export async function verifyOtp(data) {
  const res = await fetch(`${BASE_URL}/verify-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  return handleResponse(res);
}


// ============================================
// RESEND OTP
// ============================================

export async function resendOtp(data) {
  const res = await fetch(`${BASE_URL}/resend-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  return handleResponse(res);
}


// ============================================
// GOOGLE OAUTH - EXCHANGE LOGIN CODE
// POST /auth/google/exchange
// ============================================

// codeVerifier: only for sign-ins started in the Android app (lib/native.js).
export async function googleAuthExchange(code, codeVerifier) {
  if (!code || typeof code !== "string") {
    throw new Error("Google authentication code is missing.");
  }

  const res = await fetch(
    `${BASE_URL}/auth/google/exchange`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(codeVerifier ? { code, code_verifier: codeVerifier } : { code }),
    }
  );

  return handleResponse(res);
}


// ============================================
// RIDER APPLICATION
// POST /rider/request-account
// Uses the existing logged-in User account
// ============================================

export async function requestRiderAccount(data = {}) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("Please log in before requesting rider access.");
  }

  const res = await fetch(`${BASE_URL}/rider/request-account`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  return handleResponse(res);
}
