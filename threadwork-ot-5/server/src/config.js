import "dotenv/config";

// All settings come from environment variables (see .env.example).
// Nothing secret is written in the code.
export const SLOTS = [
  "Morning (8–11am)",
  "Midday (11am–2pm)",
  "Afternoon (2–5pm)",
  "Evening (5–6pm)",
];

// Opening hours: Mon-Fri 8am-6pm (all slots), Sat 9am-1pm (first two slots only), Sun closed.
export function openSlots(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  if (day === 0) return [];
  if (day === 6) return SLOTS.slice(0, 2);
  return SLOTS;
}

export const BOOKING_STATUSES = ["pending", "confirmed", "cancelled"];

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 4000,
    isProd: env.NODE_ENV === "production",
    clientOrigins: (env.CLIENT_ORIGIN || "http://localhost:5173")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    // "Today" and "already passed" are judged in the clinic's timezone, not the host server's.
    timezone: env.CLINIC_TIMEZONE || "Asia/Karachi",
    dbPath: env.DB_PATH || "./data/threadwork.db",
    adminPassword: env.ADMIN_PASSWORD || "",
    jwtSecret: env.JWT_SECRET || "",
    slotCapacity: Number(env.SLOT_CAPACITY) || 2, // bookings allowed per date + time slot
    maxDaysAhead: 180,
    rateLimit: { generalMax: 200, createMax: 10, loginMax: 5 },
  };
}
