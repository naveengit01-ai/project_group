import { io } from "socket.io-client";
import { BASE_URL, getToken } from "../api";

// One shared Socket.IO connection for the whole app. It is created on first use
// and re-created when the logged-in token changes.
let socket = null;
let socketToken = null;

export function getSocket() {
  const token = getToken();
  if (!token) return null;

  if (socket && socketToken === token) return socket;

  if (socket) socket.disconnect();
  socketToken = token;
  socket = io(BASE_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
  });
  return socket;
}

export function closeSocket() {
  if (socket) socket.disconnect();
  socket = null;
  socketToken = null;
}

/** Emit with an acknowledgement, resolving to the server's reply (or a timeout error). */
export function emitWithAck(event, payload, timeoutMs = 8000) {
  const s = getSocket();
  if (!s) return Promise.resolve({ ok: false, message: "Not signed in." });
  return new Promise((resolve) => {
    s.timeout(timeoutMs).emit(event, payload, (err, reply) => {
      resolve(err ? { ok: false, message: "Realtime server did not respond." } : reply || { ok: true });
    });
  });
}
