// In development the server runs on port 5000. When hosted, it serves the website itself.
export const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? "" : "http://localhost:5000")
).replace(/\/$/, "");

export const WASTE_TYPES = ["General Waste", "Recyclable Waste", "Organic Waste", "Bulky Waste"];

// Sends a request to the server and returns the JSON reply, or throws its message.
export async function api(path, { method = "GET", body, token } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "The request failed.");
  return data;
}

// True when a saved login token exists and has not expired.
// This only decides which screen to show. The server still checks every request.
export function hasSession(key) {
  try {
    const payload = sessionStorage.getItem(key).split(".")[1];
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return decoded.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}
