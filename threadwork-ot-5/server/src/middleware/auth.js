import crypto from "node:crypto";
import jwt from "jsonwebtoken";

// Compare two strings in constant time so response timing cannot reveal how many
// leading characters of the password were correct.
export function passwordMatches(input, expected) {
  const a = crypto.createHash("sha256").update(String(input)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

export const signToken = (config) => jwt.sign({ role: "admin" }, config.jwtSecret, { expiresIn: "8h" });

export function requireAdmin(config) {
  return (req, res, next) => {
    if (!config.jwtSecret) return res.status(503).json({ error: "Admin access is not configured." });
    const header = req.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      if (payload.role !== "admin") throw new Error("wrong role");
      next();
    } catch {
      res.status(401).json({ error: "Please log in again." });
    }
  };
}
