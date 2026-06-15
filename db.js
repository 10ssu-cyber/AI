import { createClient } from "@libsql/client";
import dotenv from "dotenv";

dotenv.config();

// Turso (libSQL) connection. Both local dev and production point at the same
// remote Turso database, so data stays in sync everywhere.
//   TURSO_DATABASE_URL  -> libsql://<your-db>.turso.io
//   TURSO_AUTH_TOKEN    -> token from `turso db tokens create <db>`
const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url) {
  console.error(
    "TURSO_DATABASE_URL is not set. Add it (and TURSO_AUTH_TOKEN) to .env / Render env vars."
  );
}

export const client = createClient({ url, authToken });

// pg-compatible helper: translates `$1, $2, ...` placeholders into libSQL's
// positional `?` (duplicating a value when the same `$n` is referenced more
// than once) and returns a pg-like `{ rows }` shape so callers stay simple.
export async function query(sql, params = []) {
  const args = [];
  const converted = sql.replace(/\$(\d+)/g, (_, n) => {
    args.push(params[Number(n) - 1]);
    return "?";
  });
  const res = await client.execute({ sql: converted, args });
  return { rows: res.rows };
}

// Create the schema on startup if it does not already exist.
export async function initDb() {
  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS notebooks (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    CREATE TABLE IF NOT EXISTS notes (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      notebook_id INTEGER REFERENCES notebooks(id) ON DELETE CASCADE,
      title       TEXT NOT NULL DEFAULT '',
      content     TEXT NOT NULL DEFAULT '',
      created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );

    CREATE INDEX IF NOT EXISTS notes_notebook_id_idx ON notes(notebook_id);
    CREATE INDEX IF NOT EXISTS notes_updated_at_idx  ON notes(updated_at DESC);
  `);

  // Seed a default notebook so the app is usable immediately.
  const { rows } = await query("SELECT COUNT(*) AS count FROM notebooks");
  if (Number(rows[0].count) === 0) {
    await query("INSERT INTO notebooks (name) VALUES ($1)", ["내 노트북"]);
  }
}
