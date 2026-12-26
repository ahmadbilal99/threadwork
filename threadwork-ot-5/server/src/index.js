import { loadConfig } from "./config.js";
import { openDb } from "./db.js";
import { createApp } from "./app.js";

const config = loadConfig();

if (!config.adminPassword || !config.jwtSecret) {
  console.warn("ADMIN_PASSWORD and JWT_SECRET are not set: the admin area is disabled.");
}
if (config.isProd && config.jwtSecret && config.jwtSecret.length < 32) {
  console.warn("JWT_SECRET should be at least 32 random characters in production.");
}

const db = openDb(config.dbPath);
const app = createApp({ db, config });

const server = app.listen(config.port, () => {
  console.log(`Threadwork API listening on http://localhost:${config.port}`);
});

// Close the database cleanly when the host stops the process.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => { db.close(); process.exit(0); }));
}
