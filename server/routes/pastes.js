import { Router } from "express";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { pool } from "../db.js";

const router = Router();

const EXPIRIES = new Set([600, 3600, 86400]);
const MAX_CIPHERTEXT_BYTES = 100_016; // 100,000-byte payload + 16-byte GCM tag
const ID_RE = /^[A-Za-z0-9_-]{12}$/;

const limit = (max) =>
  rateLimit({
    windowMs: 60_000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "too many requests, try again in a minute" },
  });
const createLimit = limit(30);
const readLimit = limit(120);

const notFound = (res) => res.status(404).json({ error: "not found" });

function b64urlBytes(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return -1;
  const bytes = Buffer.from(value, "base64url");
  return bytes.toString("base64url") === value ? bytes.length : -1;
}

function validate({ ciphertext, iv, expiresInSeconds, burn }) {
  const size = b64urlBytes(ciphertext);
  if (size <= 16 || size > MAX_CIPHERTEXT_BYTES) return "bad ciphertext";
  if (b64urlBytes(iv) !== 12) return "bad iv";
  if (!EXPIRIES.has(expiresInSeconds)) return "bad expiry";
  if (typeof burn !== "boolean") return "bad burn flag";
  return null;
}

router.post("/", createLimit, async (req, res) => {
  const body = req.body ?? {};
  const problem = validate(body);
  if (problem) return res.status(400).json({ error: problem });

  const id = crypto.randomBytes(9).toString("base64url");
  await pool.query(
    `INSERT INTO pastes (id, ciphertext, iv, burn, expires_at)
     VALUES ($1, $2, $3, $4, now() + $5::int * interval '1 second')`,
    [id, body.ciphertext, body.iv, body.burn, body.expiresInSeconds]
  );
  return res.status(201).json({ id });
});

router.get("/:id/meta", readLimit, async (req, res) => {
  if (!ID_RE.test(req.params.id)) return notFound(res);
  const { rows } = await pool.query("SELECT burn FROM pastes WHERE id = $1 AND expires_at > now()", [
    req.params.id,
  ]);
  return rows[0] ? res.json({ burn: rows[0].burn }) : notFound(res);
});

// POST, not GET: opening can delete the paste, and link previewers send GETs freely.
router.post("/:id/open", readLimit, async (req, res) => {
  const { id } = req.params;
  if (!ID_RE.test(id)) return notFound(res);

  let { rows } = await pool.query(
    "DELETE FROM pastes WHERE id = $1 AND burn AND expires_at > now() RETURNING ciphertext, iv",
    [id]
  );
  if (!rows[0]) {
    ({ rows } = await pool.query(
      "SELECT ciphertext, iv FROM pastes WHERE id = $1 AND NOT burn AND expires_at > now()",
      [id]
    ));
  }
  return rows[0] ? res.json(rows[0]) : notFound(res);
});

export default router;
