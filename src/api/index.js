// All backend calls live here. Set VITE_USE_MOCK=false and VITE_API_URL to use your real backend.
// The endpoint contract is documented in README.md.
import { createMock } from "./mock.js";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
const BASE = import.meta.env.VITE_API_URL || "/api";

// The session lives in the auth store (src/store/authStore.js), which plugs itself in here.
let auth = { getToken: () => null, onUnauthorized: () => {} };
export const configureAuth = (a) => { auth = { ...auth, ...a }; };
export const getToken = () => auth.getToken();

// Turns an HTTP failure into a sentence a member can act on, instead of a bare status code.
// A specific server message is kept; generic ones ("Forbidden", "Access Denied", ...) are replaced.
const GENERIC = /^(forbidden|access denied|unauthori[sz]ed|bad request|not found|internal server error|error|http \d+.*|\d{3}.*)?$/i;
const STATUS_TEXT = {
  400: "Some of the details you entered aren't valid. Please check and try again.",
  401: "Your session has ended. Please sign in again.",
  403: "You don't have permission to do that. If you think you should, contact an administrator.",
  404: "We couldn't find what you were looking for. It may have been removed.",
  408: "The server took too long to respond. Please try again.",
  409: "That conflicts with existing information (for example, the email may already be registered).",
  413: "That file is too large. Please choose a smaller one.",
  422: "Some of the details you entered aren't valid. Please check and try again.",
  429: "Too many attempts. Please wait a moment and try again.",
};
function friendlyError(status, serverMsg, path) {
  const msg = typeof serverMsg === "string" ? serverMsg.trim() : "";
  if (msg && !GENERIC.test(msg)) return msg;
  if (path.startsWith("/auth/login") && (status === 401 || status === 403)) return "Incorrect email or password.";
  if (STATUS_TEXT[status]) return STATUS_TEXT[status];
  if (status >= 500) return "The server ran into a problem. Please try again in a few minutes.";
  return "Something went wrong. Please try again.";
}

// Pass { public: true } for endpoints anyone may call: no token is sent, so a stale session can't break them.
async function req(path, { method = "GET", body, public: isPublic = false } = {}) {
  const t = isPublic ? null : getToken();
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(t ? { Authorization: "Bearer " + t } : {}) },
      body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    const e = new Error("Can't reach the server. Check your internet connection and try again.");
    e.status = 0;
    throw e;
  }
  let data = null;
  try { data = await res.json(); } catch {}
  // The backend wraps replies as { data, message, success } and can answer 200 with success: false.
  const wrapped = data && typeof data === "object" && "success" in data && "data" in data;
  if (!res.ok || (wrapped && data.success === false)) {
    if (res.status === 401 && t) auth.onUnauthorized();
    const e = new Error(friendlyError(res.status, data?.message, path));
    e.status = res.status;
    throw e;
  }
  return wrapped ? data.data : data;
}

// Backend roles -> the roles the UI uses (see ROLE in lib.js).
const ROLE_FROM_API = { SUPER_ADMIN: "super_admin", ADMIN: "admin", APPROVER_1: "officer", APPROVER_2: "officer", USER: "member" };
const toRole = (roles) => ROLE_FROM_API[[].concat(roles || [])[0]] || "member";

// The backend has no /auth/me, so the signed-in user is read from the JWT payload.
function userFromToken(token) {
  try {
    const p = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (p.exp && p.exp * 1000 < Date.now()) return null;
    return { id: p.userId, name: p.fullName || p.sub, email: p.sub, role: toRole(p.roles), apiRole: [].concat(p.roles || [])[0], status: "active", firstTimeLogin: !!p.isFirstTimeLogin };
  } catch { return null; }
}

const real = {
  async login({ email, password }) { // backend logs in by username (the email) and returns { accessToken, ... }
    const r = await req("/auth/login", { method: "POST", body: { username: email.trim(), password } });
    const user = userFromToken(r.accessToken);
    if (!user) throw new Error("The server sent an unreadable sign-in token.");
    return { token: r.accessToken, user: { ...user, name: [r.firstName, r.lastName].filter(Boolean).join(" ") || user.name, phone: r.userPhoneNumber } };
  },
  register: (f) => req("/auth/register", { method: "POST", body: f }), // -> { message }
  async me() {
    const u = userFromToken(getToken());
    if (!u) { const e = new Error("Please sign in again."); e.status = 401; throw e; }
    return u;
  },
  // ADMIN / SUPER_ADMIN: { firstname, lastname, email, phoneNumber, role }. The server emails a temporary password.
  addUser: (f) => req("/users", { method: "POST", body: f }),
  posts: () => req("/public/posts", { public: true }), // public, no token needed
  createPost: ({ image, ...f }) => { // multipart: title, body, category, eventDate, featured, image (file)
    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => v != null && fd.append(k, v));
    if (image) fd.append("image", image);
    return req("/posts", { method: "POST", body: fd });
  },
  updatePost: (id, patch) => req(`/posts/${id}`, { method: "PATCH", body: patch }),
  deletePost: (id) => req(`/posts/${id}`, { method: "DELETE" }),
  stats: () => req("/stats"), // finance totals, signed-in users only
  members: () => req("/members"), // [{ id, name, savings, guaranteed }]
  contributions: () => req("/contributions"),
  loans: () => req("/loans"),
  applyLoan: (b) => req("/loans", { method: "POST", body: b }),
  respondGuarantee: (id, accept) => req(`/loans/${id}/guarantee`, { method: "POST", body: { accept } }),
  decideLoan: (id, approve) => req(`/loans/${id}/decision`, { method: "POST", body: { approve } }),
  users: () => req("/admin/users"),
  updateUser: (id, patch) => req(`/admin/users/${id}`, { method: "PATCH", body: patch }),
  // Starts a payment (e.g. M-Pesa STK Push), then polls until it succeeds or fails.
  async pay(b) {
    const { id } = await req("/payments", { method: "POST", body: b });
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const p = await req("/payments/" + id);
      if (p.status === "success") return p;
      if (p.status === "failed") throw new Error(p.message || "Payment failed or was cancelled.");
    }
    throw new Error("We did not get a payment confirmation. Check your phone and try again.");
  },
};

const base = USE_MOCK ? createMock(getToken) : real;
export const api = base;
