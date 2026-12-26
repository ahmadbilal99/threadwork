# Threadwork API

Express + SQLite backend for the Threadwork site. It stores bookings and contact
messages, stops double-booking, and gives staff a protected admin API.

## Run locally

    cd server
    npm install
    cp .env.example .env      # then fill in ADMIN_PASSWORD and JWT_SECRET
    npm run dev               # http://localhost:4000
    npm test                  # automated tests, in-memory database

From the project root, `npm run server` starts it too. Start the React site in a second
terminal with `npm run dev`; Vite forwards /api to this server.

If `npm install` fails while building better-sqlite3 (it normally downloads a ready-made binary),
install the build tools and retry: `sudo apt install build-essential python3` (WSL/Ubuntu).

## Opening hours and timezone

Slots are defined in `src/config.js`. Monday to Friday all four slots can be booked, Saturday only
the first two (the site says 9am to 1pm), Sunday is closed. "Today" and "already passed" are judged in
`CLINIC_TIMEZONE` (default Asia/Karachi), because a hosting server usually runs in UTC.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | /api/health | none | Is the server up |
| GET | /api/availability?date=YYYY-MM-DD | none | Remaining places per time slot |
| POST | /api/bookings | none | Create a booking (validated, capacity-checked) |
| POST | /api/contact | none | Store a contact message |
| POST | /api/admin/login | password | Returns a JWT valid for 8 hours |
| GET | /api/admin/summary | JWT | Pending / upcoming / unread counts |
| GET | /api/admin/bookings?status=&upcoming=1 | JWT | List bookings |
| PATCH | /api/admin/bookings/:id | JWT | Set status: pending, confirmed, cancelled |
| GET | /api/admin/messages | JWT | List messages |
| PATCH | /api/admin/messages/:id | JWT | Mark read or unread |

Errors are JSON: `{ "error": "...", "fields": { ... }, "code": "SLOT_FULL" }`.
Status codes: 400 validation, 401 not logged in, 404 missing, 409 slot full or duplicate,
413 body too large, 429 rate limited, 503 admin not configured.

## Files

    src/index.js            starts the server, opens the DB, shuts down cleanly
    src/app.js              builds the Express app: security headers, CORS, JSON, rate limits, routes
    src/config.js           environment variables, time slots, statuses
    src/db.js               opens SQLite and creates the tables and indexes
    src/repository.js       every SQL statement (prepared, parameterised) and the booking transaction
    src/validate.js         server-side validation of all input
    src/middleware/auth.js  password check (constant time) and JWT verification
    src/routes/public.js    availability, bookings, contact
    src/routes/admin.js     login and the protected admin routes
    test/api.test.js        automated tests

## Deploying

The React site on Vercel is static; this API needs a host that runs Node.

1. Push the repo to GitHub (the `server/` folder is already inside it).
2. On Render (or Railway), create a Web Service from the repo. Root directory: `server`.
   Build command: `npm install`. Start command: `npm start`.
3. Set environment variables there: NODE_ENV=production, ADMIN_PASSWORD, JWT_SECRET (32+ random
   characters), CLIENT_ORIGIN (your Vercel URL, e.g. https://threadwork-ot.vercel.app), DB_PATH.
4. In Vercel, set VITE_API_URL to the API's public URL and redeploy the site.

**Important:** SQLite is a file. On hosts with an ephemeral disk (Render's free tier) the file is
erased on every restart or redeploy. Either attach a persistent disk and point DB_PATH at it
(for example /var/data/threadwork.db), or move to a hosted PostgreSQL database such as Neon or
Supabase. Only `src/db.js` and `src/repository.js` would change.

## Backups

SQLite is one file (plus -wal and -shm while running). Copy `data/threadwork.db` regularly, or
run `sqlite3 data/threadwork.db ".backup backup.db"` for a safe copy while the server is running.
