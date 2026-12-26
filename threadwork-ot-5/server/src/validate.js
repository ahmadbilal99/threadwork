import { SLOTS, openSlots } from "./config.js";

// Never trust the browser: every field is re-checked here even though the form
// already has HTML5 validation. Each function returns { value } or { errors }.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[0-9+()\-.\s]{7,20}$/;

const clean = (v) => (typeof v === "string" ? v.trim() : "");

// Today's date (YYYY-MM-DD) in the given IANA timezone, e.g. "Asia/Karachi".
export function localToday(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// True only for a real calendar date written as YYYY-MM-DD.
export function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function validateBooking(body, config, now = new Date()) {
  const b = body && typeof body === "object" ? body : {};
  const value = {
    name: clean(b.name),
    email: clean(b.email).toLowerCase(),
    phone: clean(b.phone),
    service: clean(b.service),
    date: clean(b.date),
    time: clean(b.time),
    notes: clean(b.notes),
  };
  const errors = {};

  if (value.name.length < 2 || value.name.length > 100) errors.name = "Please enter your full name.";
  if (!EMAIL.test(value.email) || value.email.length > 254) errors.email = "Please enter a valid email address.";
  if (!PHONE.test(value.phone)) errors.phone = "Please enter a valid phone number.";
  if (value.service.length < 2 || value.service.length > 120) errors.service = "Please choose a service.";
  if (!SLOTS.includes(value.time)) errors.time = "Please choose one of the available times.";
  if (value.notes.length > 1000) errors.notes = "Notes must be 1000 characters or fewer.";

  if (!isRealDate(value.date)) {
    errors.date = "Please choose a valid date.";
  } else {
    const today = localToday(config.timezone, now);
    if (value.date < today) errors.date = "That date has already passed.";
    else if (value.date > addDays(today, config.maxDaysAhead)) errors.date = "Please choose a date within the next six months.";
    else {
      const open = openSlots(value.date);
      if (open.length === 0) errors.date = "We are closed on Sundays.";
      else if (!errors.time && !open.includes(value.time)) errors.time = "That time isn't available on Saturdays. Please choose a morning or midday time.";
    }
  }

  return Object.keys(errors).length ? { errors } : { value };
}

export function validateContact(body) {
  const b = body && typeof body === "object" ? body : {};
  const value = { name: clean(b.name), email: clean(b.email).toLowerCase(), message: clean(b.message) };
  const errors = {};
  if (value.name.length < 2 || value.name.length > 100) errors.name = "Please enter your name.";
  if (!EMAIL.test(value.email) || value.email.length > 254) errors.email = "Please enter a valid email address.";
  if (value.message.length < 5 || value.message.length > 2000) errors.message = "Please write a message (5 to 2000 characters).";
  return Object.keys(errors).length ? { errors } : { value };
}
