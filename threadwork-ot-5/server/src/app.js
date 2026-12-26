import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { createRepository } from "./repository.js";
import { publicRoutes } from "./routes/public.js";
import { adminRoutes } from "./routes/admin.js";

export function createApp({ db, config }) {
  const app = express();
  const repo = createRepository(db, config);

  app.disable("x-powered-by");
  // Behind a host's proxy (Render, Railway) the real client IP is in X-Forwarded-For.
  if (config.isProd) app.set("trust proxy", 1);

  app.use(helmet());
  app.use(cors({ origin: config.clientOrigins, methods: ["GET", "POST", "PATCH"] }));
  app.use(express.json({ limit: "20kb" }));
  app.use(
    "/api",
    rateLimit({
      windowMs: 15 * 60 * 1000, limit: config.rateLimit.generalMax,
      standardHeaders: true, legacyHeaders: false,
      message: { error: "Too many requests. Please slow down." },
    })
  );

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/admin", adminRoutes(repo, config));
  app.use("/api", publicRoutes(repo, config));

  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found." }));

  // Central error handler: bad JSON gets a 400, everything else a safe 500.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Request body is not valid JSON." });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
    console.error(err);
    res.status(500).json({ error: "Something went wrong on our side." });
  });

  return app;
}
