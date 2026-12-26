import { API_CONFIGURED, apiFetch } from "./client.js";

const ROUTES = { booking: "/api/bookings", contact: "/api/contact" };

// Sends the contact or booking form to the backend and returns its JSON reply.
// A production build without VITE_API_URL runs in demo mode: nothing is sent.
export async function submitForm(type, data) {
  if (!API_CONFIGURED) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    console.info("[demo mode] no API configured, form not sent:", { type, ...data });
    return { simulated: true };
  }
  return apiFetch(ROUTES[type], { method: "POST", body: data });
}

export function getAvailability(date) {
  return apiFetch(`/api/availability?date=${encodeURIComponent(date)}`);
}
