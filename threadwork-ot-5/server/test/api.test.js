import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { loadConfig, SLOTS } from "../src/config.js";
import { openDb } from "../src/db.js";
import { createApp } from "../src/app.js";
import { localToday } from "../src/validate.js";

let server, base, db;
const config = {
  ...loadConfig({}),
  adminPassword: "correct horse battery",
  jwtSecret: "test-secret-test-secret-test-secret",
  slotCapacity: 2,
  rateLimit: { generalMax: 10000, createMax: 10000, loginMax: 10000 },
};

// next calendar date (strictly in the future) that falls on the given weekday (0=Sun)
function nextWeekday(day) {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  while (d.getDay() !== day) d.setDate(d.getDate() + 1);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const WED = nextWeekday(3);
const SUN = nextWeekday(0);
const SAT = nextWeekday(6);

const booking = (over = {}) => ({
  name: "Test Person", email: "test@example.com", phone: "519-555-0100",
  service: "Pediatric Occupational Therapy", date: WED, time: SLOTS[0], notes: "", ...over,
});

const call = async (path, { method = "GET", body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
};

before(async () => {
  db = openDb(":memory:");
  const app = createApp({ db, config });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://localhost:${server.address().port}`;
});
after(() => { server.close(); db.close(); });

test("health check", async () => {
  const r = await call("/api/health");
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
});

test("booking: rejects invalid input with field errors", async () => {
  const r = await call("/api/bookings", { method: "POST", body: booking({ name: "", email: "nope", time: "Midnight" }) });
  assert.equal(r.status, 400);
  assert.ok(r.data.fields.name && r.data.fields.email && r.data.fields.time);
});

test("booking: rejects past dates and Sundays", async () => {
  const past = await call("/api/bookings", { method: "POST", body: booking({ date: "2020-01-01" }) });
  assert.equal(past.status, 400);
  assert.ok(past.data.fields.date);
  const sun = await call("/api/bookings", { method: "POST", body: booking({ date: SUN }) });
  assert.equal(sun.status, 400);
  assert.match(sun.data.fields.date, /Sunday/);
});

test("Saturday: only the morning and midday slots can be booked", async () => {
  const late = await call("/api/bookings", { method: "POST", body: booking({ date: SAT, time: SLOTS[2], email: "sat@example.com" }) });
  assert.equal(late.status, 400);
  assert.match(late.data.fields.time, /Saturdays/);
  const avail = await call(`/api/availability?date=${SAT}`);
  assert.equal(avail.data.closed, false);
  assert.deepEqual(avail.data.slots.map((s) => s.remaining > 0), [true, true, false, false]);
  const ok = await call("/api/bookings", { method: "POST", body: booking({ date: SAT, time: SLOTS[0], email: "sat@example.com" }) });
  assert.equal(ok.status, 201);
});

test("today is judged in the clinic's timezone, not the server's", () => {
  // 20:00 UTC on 25 Dec is already 01:00 on 26 Dec in Lahore (UTC+5)
  const instant = new Date("2026-12-25T20:00:00Z");
  assert.equal(localToday("UTC", instant), "2026-12-25");
  assert.equal(localToday("Asia/Karachi", instant), "2026-12-26");
});

test("booking: malformed JSON gets a 400, not a crash", async () => {
  const r = await call("/api/bookings", { method: "POST", body: "{not json" });
  assert.equal(r.status, 400);
});

test("booking: creates, then availability goes down", async () => {
  const before = await call(`/api/availability?date=${WED}`);
  assert.equal(before.data.slots[0].remaining, 2);
  const r = await call("/api/bookings", { method: "POST", body: booking() });
  assert.equal(r.status, 201);
  assert.equal(r.data.status, "pending");
  const after = await call(`/api/availability?date=${WED}`);
  assert.equal(after.data.slots[0].remaining, 1);
});

test("booking: same person cannot book the same slot twice", async () => {
  const r = await call("/api/bookings", { method: "POST", body: booking() });
  assert.equal(r.status, 409);
  assert.equal(r.data.code, "DUPLICATE");
});

test("booking: a full slot returns 409 SLOT_FULL", async () => {
  const second = await call("/api/bookings", { method: "POST", body: booking({ email: "b@example.com" }) });
  assert.equal(second.status, 201);
  const third = await call("/api/bookings", { method: "POST", body: booking({ email: "c@example.com" }) });
  assert.equal(third.status, 409);
  assert.equal(third.data.code, "SLOT_FULL");
});

test("availability: Sunday is closed; bad date is a 400", async () => {
  const sun = await call(`/api/availability?date=${SUN}`);
  assert.equal(sun.data.closed, true);
  assert.ok(sun.data.slots.every((s) => s.remaining === 0));
  assert.equal((await call("/api/availability?date=2026-13-45")).status, 400);
});

test("SQL injection text is stored as plain text, not executed", async () => {
  const r = await call("/api/bookings", {
    method: "POST",
    body: booking({ name: "Robert'); DROP TABLE bookings;--", email: "bobby@example.com", time: SLOTS[1] }),
  });
  assert.equal(r.status, 201);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM bookings").get().n >= 3, true);
});

test("contact: validates and stores a message", async () => {
  assert.equal((await call("/api/contact", { method: "POST", body: { name: "A", email: "x", message: "" } })).status, 400);
  const r = await call("/api/contact", { method: "POST", body: { name: "Sam", email: "sam@example.com", message: "Do you treat hand injuries?" } });
  assert.equal(r.status, 201);
});

test("admin: endpoints need a token", async () => {
  assert.equal((await call("/api/admin/bookings")).status, 401);
  assert.equal((await call("/api/admin/bookings", { token: "garbage" })).status, 401);
});

test("admin: wrong password rejected, right password works end to end", async () => {
  const bad = await call("/api/admin/login", { method: "POST", body: { password: "wrong" } });
  assert.equal(bad.status, 401);

  const ok = await call("/api/admin/login", { method: "POST", body: { password: config.adminPassword } });
  assert.equal(ok.status, 200);
  const token = ok.data.token;

  const list = await call("/api/admin/bookings", { token });
  assert.equal(list.status, 200);
  assert.ok(list.data.bookings.length >= 3);
  const id = list.data.bookings[0].id;

  const patch = await call(`/api/admin/bookings/${id}`, { method: "PATCH", token, body: { status: "confirmed" } });
  assert.equal(patch.status, 200);
  assert.equal((await call(`/api/admin/bookings/${id}`, { method: "PATCH", token, body: { status: "banana" } })).status, 400);
  assert.equal((await call("/api/admin/bookings/99999", { method: "PATCH", token, body: { status: "confirmed" } })).status, 404);

  // cancelling frees the slot again
  const wed = list.data.bookings.filter((b) => b.date === WED && b.time === SLOTS[0]);
  await call(`/api/admin/bookings/${wed[0].id}`, { method: "PATCH", token, body: { status: "cancelled" } });
  const avail = await call(`/api/availability?date=${WED}`);
  assert.equal(avail.data.slots[0].remaining, 1);

  const msgs = await call("/api/admin/messages", { token });
  assert.equal(msgs.data.messages.length, 1);
  await call(`/api/admin/messages/${msgs.data.messages[0].id}`, { method: "PATCH", token, body: { isRead: true } });

  const sum = await call("/api/admin/summary", { token });
  assert.equal(sum.data.unreadMessages, 0);
  assert.ok(sum.data.pending >= 1);
});

test("unknown API route returns JSON 404", async () => {
  const r = await call("/api/nothing-here");
  assert.equal(r.status, 404);
});
