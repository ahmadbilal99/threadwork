import { Router } from "express";
import rateLimit from "express-rate-limit";
import { openSlots } from "../config.js";
import { isRealDate, validateBooking, validateContact } from "../validate.js";

const limiter = (max, windowMs, message) =>
  rateLimit({ windowMs, limit: max, standardHeaders: true, legacyHeaders: false, message: { error: message } });

export function publicRoutes(repo, config) {
  const r = Router();
  const createLimit = limiter(config.rateLimit.createMax, 60 * 60 * 1000, "Too many requests. Please try again later.");

  // GET /api/availability?date=2026-03-04  ->  which slots still have room
  r.get("/availability", (req, res) => {
    const date = String(req.query.date || "");
    if (!isRealDate(date)) return res.status(400).json({ error: "A valid date (YYYY-MM-DD) is required." });
    const open = openSlots(date);
    const slots = repo.availability(date).map((s) => (open.includes(s.time) ? s : { ...s, remaining: 0 }));
    res.json({ date, closed: open.length === 0, slots });
  });

  // POST /api/bookings
  r.post("/bookings", createLimit, (req, res) => {
    const { value, errors } = validateBooking(req.body, config);
    if (errors) return res.status(400).json({ error: "Please check the highlighted details.", fields: errors });

    const result = repo.createBooking(value);
    if (result.full) {
      return res.status(409).json({ code: "SLOT_FULL", error: "Sorry, that time has just been taken. Please choose another." });
    }
    if (result.duplicate) {
      return res.status(409).json({ code: "DUPLICATE", error: "You already have a booking for that date and time." });
    }
    res.status(201).json({ id: result.id, status: "pending" });
  });

  // POST /api/contact
  r.post("/contact", createLimit, (req, res) => {
    const { value, errors } = validateContact(req.body);
    if (errors) return res.status(400).json({ error: "Please check the highlighted details.", fields: errors });
    res.status(201).json({ id: repo.createMessage(value) });
  });

  return r;
}
