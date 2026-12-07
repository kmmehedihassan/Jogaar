/**
 * HTTP client for the Jogaar server (see server/app.js for the endpoints).
 * Used when REACT_APP_API_URL is set, e.g. "/api" or "http://localhost:4000/api".
 */
import { ApiError } from "./errors";

const API_URL = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");

// Free hosting plans (e.g. Render) put the server to sleep when it's idle; the first
// request then takes a while. Requests slower than this tell the app to show a notice.
const SLOW_MS = 2500;
let slowCount = 0;
const announceSlow = () => window.dispatchEvent(new CustomEvent("jogaar:slow", { detail: slowCount > 0 }));

async function request(path, { method = "GET", token, body } = {}) {
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    slowCount += 1;
    announceSlow();
  }, SLOW_MS);
  try {
    return await send(path, { method, token, body });
  } finally {
    clearTimeout(timer);
    if (slow) {
      slowCount -= 1;
      announceSlow();
    }
  }
}

async function send(path, { method, token, body }) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (_) {
    throw new ApiError("Can't reach the server. Check your connection and try again.", null, 0);
  }
  let data = null;
  if (res.status !== 204) {
    try {
      data = await res.json();
    } catch (_) {}
  }
  if (!res.ok) {
    throw new ApiError(
      (data && data.error) || `Something went wrong (${res.status}).`,
      (data && data.field) || null,
      res.status
    );
  }
  return data;
}

const enc = encodeURIComponent;

export const register = (data) => request("/auth/register", { method: "POST", body: data });
export const login = (data) => request("/auth/login", { method: "POST", body: data });
export const logout = (token) => request("/auth/logout", { method: "POST", token }).catch(() => {});
export const getCurrentUser = (token) => request("/auth/me", { token });
export const updateProfile = (token, data) => request("/auth/me", { method: "PATCH", token, body: data });
export const changePassword = (token, data) => request("/auth/password", { method: "POST", token, body: data });

export const listCampaigns = () => request("/campaigns");
export const getCampaign = (id, token) =>
  request(`/campaigns/${enc(id)}`, { token }).catch((err) => {
    if (err.status === 404) return null;
    throw err;
  });
export const createCampaign = (token, data) => request("/campaigns", { method: "POST", token, body: data });
export const updateCampaign = (token, id, data) =>
  request(`/campaigns/${enc(id)}`, { method: "PATCH", token, body: data });
export const deleteCampaign = (token, id) => request(`/campaigns/${enc(id)}`, { method: "DELETE", token });
export const postUpdate = (token, id, data) =>
  request(`/campaigns/${enc(id)}/updates`, { method: "POST", token, body: data });
export const pledge = (token, id, data) =>
  request(`/campaigns/${enc(id)}/pledges`, { method: "POST", token, body: data });
export const addComment = (token, id, body) =>
  request(`/campaigns/${enc(id)}/comments`, { method: "POST", token, body: { body } });
export const deleteComment = (token, commentId) =>
  request(`/comments/${enc(commentId)}`, { method: "DELETE", token });

export const getSavedIds = (token) => request("/me/saved", { token });
export const toggleSaved = (token, id) => request(`/me/saved/${enc(id)}`, { method: "POST", token });
export const getDashboard = (token) => request("/me/dashboard", { token });

export const getNotifications = (token) => request("/me/notifications", { token });
export const markNotificationsRead = (token) => request("/me/notifications/read", { method: "POST", token });
export const report = (token, data) => request("/reports", { method: "POST", token, body: data });
export const getAdminOverview = (token) => request("/admin/overview", { token });
export const adminUpdateCampaign = (token, id, data) =>
  request(`/admin/campaigns/${enc(id)}`, { method: "PATCH", token, body: data });
export const resolveReport = (token, id, action) =>
  request(`/admin/reports/${enc(id)}/resolve`, { method: "POST", token, body: { action } });

let configPromise = null;
/** Which checkout the server uses ("sslcommerz" or "demo"). Fetched once per page load. */
export const getPaymentConfig = () => {
  if (!configPromise) {
    configPromise = request("/config").catch((err) => {
      configPromise = null;
      throw err;
    });
  }
  return configPromise;
};
export const startCheckout = (token, id, data) =>
  request(`/campaigns/${enc(id)}/checkout`, { method: "POST", token, body: data });

export function resetLocalData() {}
