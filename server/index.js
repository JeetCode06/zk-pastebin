import express from "express";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { pool } from "./db.js";
import pastes from "./routes/pastes.js";

const dist = path.join(import.meta.dirname, "../client/dist");
const indexHtml = path.join(dist, "index.html");

await pool.query(fs.readFileSync(path.join(import.meta.dirname, "schema.sql"), "utf8"));

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // Render's proxy, so the rate limiter sees real client IPs
app.use(helmet());

app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api", express.json({ limit: "200kb" }));
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/pastes", pastes);
app.use("/api", (_req, res) => res.status(404).json({ error: "not found" }));

if (fs.existsSync(indexHtml)) {
  app.use(express.static(dist));
  app.get("/{*splat}", (_req, res) => res.sendFile(indexHtml));
}

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: error.message });
  console.error(error);
  return res.status(500).json({ error: "server error" });
});

const removeExpired = () =>
  pool.query("DELETE FROM pastes WHERE expires_at <= now()").catch((error) => console.error("cleanup failed:", error.message));
removeExpired();
setInterval(removeExpired, 5 * 60 * 1000);

const port = process.env.PORT || 3000;
app.listen(port, (error) => {
  if (error) throw error;
  console.log(`server on ${port}`);
});
