import { BOOKING_STATUSES, SLOTS } from "./config.js";

// Every SQL statement lives here. They are prepared once and use ? placeholders,
// so user input is never concatenated into SQL (this prevents SQL injection).
export function createRepository(db, config) {
  const countTaken = db.prepare(
    "SELECT COUNT(*) AS n FROM bookings WHERE date = ? AND time_slot = ? AND status != 'cancelled'"
  );
  const takenByDate = db.prepare(
    "SELECT time_slot, COUNT(*) AS n FROM bookings WHERE date = ? AND status != 'cancelled' GROUP BY time_slot"
  );
  const insertBooking = db.prepare(
    `INSERT INTO bookings (name, email, phone, service, date, time_slot, notes)
     VALUES (@name, @email, @phone, @service, @date, @time, @notes)`
  );

  // A transaction makes "check the slot is free" and "insert" one indivisible step,
  // so two simultaneous requests cannot both take the last place.
  const createBookingTx = db.transaction((b) => {
    if (countTaken.get(b.date, b.time).n >= config.slotCapacity) return { full: true };
    const info = insertBooking.run(b);
    return { id: Number(info.lastInsertRowid) };
  });

  return {
    availability(date) {
      const taken = Object.fromEntries(takenByDate.all(date).map((r) => [r.time_slot, r.n]));
      return SLOTS.map((time) => ({ time, remaining: Math.max(0, config.slotCapacity - (taken[time] || 0)) }));
    },

    createBooking(b) {
      try {
        return createBookingTx(b);
      } catch (err) {
        if (String(err.code).startsWith("SQLITE_CONSTRAINT")) return { duplicate: true };
        throw err;
      }
    },

    listBookings({ status, upcoming } = {}) {
      const where = [];
      const args = [];
      if (BOOKING_STATUSES.includes(status)) { where.push("status = ?"); args.push(status); }
      if (upcoming) { where.push("date >= ?"); args.push(upcoming); }
      const sql = `SELECT id, name, email, phone, service, date, time_slot AS time, notes, status, created_at
                   FROM bookings ${where.length ? "WHERE " + where.join(" AND ") : ""}
                   ORDER BY date ASC, time_slot ASC, id ASC`;
      return db.prepare(sql).all(...args);
    },

    setBookingStatus(id, status) {
      return db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, id).changes > 0;
    },

    createMessage(m) {
      const info = db.prepare("INSERT INTO messages (name, email, message) VALUES (@name, @email, @message)").run(m);
      return Number(info.lastInsertRowid);
    },

    listMessages() {
      return db
        .prepare("SELECT id, name, email, message, is_read AS isRead, created_at FROM messages ORDER BY id DESC")
        .all()
        .map((m) => ({ ...m, isRead: Boolean(m.isRead) }));
    },

    setMessageRead(id, isRead) {
      return db.prepare("UPDATE messages SET is_read = ? WHERE id = ?").run(isRead ? 1 : 0, id).changes > 0;
    },

    summary(today) {
      const one = (sql, ...a) => db.prepare(sql).get(...a).n;
      return {
        pending: one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'pending'"),
        upcomingConfirmed: one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'confirmed' AND date >= ?", today),
        unreadMessages: one("SELECT COUNT(*) AS n FROM messages WHERE is_read = 0"),
      };
    },
  };
}
