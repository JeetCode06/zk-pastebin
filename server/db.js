import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ path: new URL(".env", import.meta.url), quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to server/.env (see .env.example).");
}

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10_000,
});

// Neon drops idle connections when it sleeps; without this listener that crashes the process.
pool.on("error", (error) => console.error("database connection error:", error.message));
