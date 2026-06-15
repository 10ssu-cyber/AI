import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { query, initDb } from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(express.json({ limit: "5mb" }));

// ---------- API: notebooks ----------

app.get("/api/notebooks", async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT nb.id, nb.name, nb.created_at,
              COUNT(n.id) AS note_count
         FROM notebooks nb
         LEFT JOIN notes n ON n.notebook_id = nb.id
         GROUP BY nb.id
         ORDER BY nb.created_at ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.post("/api/notebooks", async (req, res, next) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) return res.status(400).json({ error: "name is required" });
    const { rows } = await query(
      "INSERT INTO notebooks (name) VALUES ($1) RETURNING id, name, created_at",
      [name]
    );
    res.status(201).json({ ...rows[0], note_count: 0 });
  } catch (err) {
    next(err);
  }
});

app.put("/api/notebooks/:id", async (req, res, next) => {
  try {
    const name = (req.body.name || "").trim();
    if (!name) return res.status(400).json({ error: "name is required" });
    const { rows } = await query(
      "UPDATE notebooks SET name = $1 WHERE id = $2 RETURNING id, name, created_at",
      [name, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "not found" });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/notebooks/:id", async (req, res, next) => {
  try {
    // SQLite foreign-key cascade is off by default, so remove child notes first.
    await query("DELETE FROM notes WHERE notebook_id = $1", [req.params.id]);
    await query("DELETE FROM notebooks WHERE id = $1", [req.params.id]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- API: notes ----------

app.get("/api/notes", async (req, res, next) => {
  try {
    const { notebook_id, q } = req.query;
    const conditions = [];
    const params = [];

    if (notebook_id) {
      params.push(notebook_id);
      conditions.push(`notebook_id = $${params.length}`);
    }
    if (q && q.trim()) {
      params.push(`%${q.trim()}%`);
      conditions.push(`(title LIKE $${params.length} OR content LIKE $${params.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const { rows } = await query(
      `SELECT id, notebook_id, title, content, created_at, updated_at
         FROM notes
         ${where}
         ORDER BY updated_at DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.get("/api/notes/:id", async (req, res, next) => {
  try {
    const { rows } = await query("SELECT * FROM notes WHERE id = $1", [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: "not found" });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

app.post("/api/notes", async (req, res, next) => {
  try {
    const { notebook_id, title = "", content = "" } = req.body;
    if (!notebook_id) return res.status(400).json({ error: "notebook_id is required" });
    const { rows } = await query(
      `INSERT INTO notes (notebook_id, title, content)
         VALUES ($1, $2, $3)
         RETURNING *`,
      [notebook_id, title, content]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

app.put("/api/notes/:id", async (req, res, next) => {
  try {
    const { title, content, notebook_id } = req.body;
    const { rows } = await query(
      `UPDATE notes
          SET title       = COALESCE($1, title),
              content     = COALESCE($2, content),
              notebook_id = COALESCE($3, notebook_id),
              updated_at  = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = $4
        RETURNING *`,
      [title ?? null, content ?? null, notebook_id ?? null, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "not found" });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/notes/:id", async (req, res, next) => {
  try {
    await query("DELETE FROM notes WHERE id = $1", [req.params.id]);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// ---------- Static frontend (production build) ----------

const clientDist = path.join(__dirname, "client", "dist");
app.use(express.static(clientDist));

// SPA fallback: anything not matched above serves index.html.
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

// ---------- Error handler ----------

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "internal server error" });
});

const PORT = process.env.PORT || 3000;

initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
