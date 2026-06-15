import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

// Render injects DATABASE_URL via the blueprint. Locally it can come from .env.
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error(
    "DATABASE_URL is not set. Add it to .env (local) or it will be injected by Render in production."
  );
}

// Render's managed Postgres requires SSL. Local dev usually does not.
const isProduction = process.env.NODE_ENV === "production";

export const pool = new Pool({
  connectionString,
  ssl: isProduction ? { rejectUnauthorized: false } : false,
});

// Create the schema on startup if it does not already exist.
export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notebooks (
      id          SERIAL PRIMARY KEY,
      name        TEXT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS notes (
      id          SERIAL PRIMARY KEY,
      notebook_id INTEGER REFERENCES notebooks(id) ON DELETE CASCADE,
      title       TEXT NOT NULL DEFAULT '',
      content     TEXT NOT NULL DEFAULT '',
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS notes_notebook_id_idx ON notes(notebook_id);
    CREATE INDEX IF NOT EXISTS notes_updated_at_idx  ON notes(updated_at DESC);
  `);

  // Seed a default notebook so the app is usable immediately.
  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM notebooks");
  if (rows[0].count === 0) {
    await pool.query("INSERT INTO notebooks (name) VALUES ($1)", ["내 노트북"]);
  }
}
