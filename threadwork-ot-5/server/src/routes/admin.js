import { Router } from "express";
import rateLimit from "express-rate-limit";
import { BOOKING_STATUSES } from "../config.js";
import { passwordMatches, requireAdmin, signToken } from "../middleware/auth.js";
import { localToday } from "../validate.js";

export function adminRoutes(repo, config) {
  const r = Router();
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: config.rateLimit.loginMax,
    standardHeaders: true, legacyHeaders: false,
    message: { error: "Too many login attempts. Please wait 15 minutes." },
  });

  r.post("/login", loginLimit, (req, res) => {
    if (!config.adminPassword || !config.jwtSecret) {
      return res.status(503).json({ error: "Admin access is not configured." });
    }
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!passwordMatches(password, config.adminPassword)) {
      return res.status(401).json({ error: "Incorrect password." });
    }
    res.json({ token: signToken(config), expiresIn: "8h" });
  });

  // Everything below this line needs a valid token.
  r.use(requireAdmin(config));

  r.get("/summary", (_req, res) => res.json(repo.summary(localToday(config.timezone))));

  r.get("/bookings", (req, res) => {
    const upcoming = req.query.upcoming === "1" ? localToday(config.timezone) : undefined;
    res.json({ bookings: repo.listBookings({ status: String(req.query.status || ""), upcoming }) });
  });

  r.patch("/bookings/:id", (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || !BOOKING_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${BOOKING_STATUSES.join(", ")}.` });
    }
    if (!repo.setBookingStatus(id, status)) return res.status(404).json({ error: "Booking not found." });
    res.json({ id, status });
  });

  r.get("/messages", (_req, res) => res.json({ messages: repo.listMessages() }));

  r.patch("/messages/:id", (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || typeof req.body?.isRead !== "boolean") {
      return res.status(400).json({ error: "isRead (true or false) is required." });
    }
    if (!repo.setMessageRead(id, req.body.isRead)) return res.status(404).json({ error: "Message not found." });
    res.json({ id, isRead: req.body.isRead });
  });

  return r;
}
