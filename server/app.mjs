import express from "express";
import cors from "cors";
import { DatabaseSync } from "node:sqlite";
import { dirname } from "path";
import { mkdirSync } from "fs";

/** The Meze API: Claude proxy plus the SQLite-backed routes. Shared by `pnpm dev` and the packaged app. */
export function createApp({ dbPath }) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS meal_history (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL,
      description TEXT,
      slot        TEXT,
      day         TEXT,
      selected_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS meal_ratings (
      name     TEXT PRIMARY KEY,
      rating   INTEGER NOT NULL,
      rated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recipes (
      name       TEXT PRIMARY KEY,
      recipe     TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS shopping_cart (
      id   INTEGER PRIMARY KEY CHECK (id = 1),
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_journal (
      name        TEXT PRIMARY KEY,
      note        TEXT NOT NULL DEFAULT '',
      cooked      INTEGER NOT NULL DEFAULT 0,
      last_cooked DATETIME
    );
  `);

  const insertHistory = db.prepare(
    `INSERT INTO meal_history (name, description, slot, day) VALUES (@name, @description, @slot, @day)`
  );
  const upsertRating  = db.prepare(
    `INSERT INTO meal_ratings (name, rating) VALUES (@name, @rating)
     ON CONFLICT(name) DO UPDATE SET rating=excluded.rating, rated_at=CURRENT_TIMESTAMP`
  );
  const deleteRating  = db.prepare(`DELETE FROM meal_ratings WHERE name = @name`);
  const getRecipe     = db.prepare(`SELECT recipe FROM recipes WHERE name = @name`);
  const upsertRecipe  = db.prepare(
    `INSERT INTO recipes (name, recipe) VALUES (@name, @recipe)
     ON CONFLICT(name) DO UPDATE SET recipe=excluded.recipe, created_at=CURRENT_TIMESTAMP`
  );
  // Oldest first, so the map's key order is chronological
  const getJournal    = db.prepare(`SELECT note, cooked, last_cooked FROM meal_journal WHERE name = @name`);
  const upsertNote    = db.prepare(
    `INSERT INTO meal_journal (name, note) VALUES (@name, @note)
     ON CONFLICT(name) DO UPDATE SET note=excluded.note`
  );
  const bumpCooked    = db.prepare(
    `INSERT INTO meal_journal (name, cooked, last_cooked) VALUES (@name, MAX(0, @delta), CURRENT_TIMESTAMP)
     ON CONFLICT(name) DO UPDATE SET cooked = MAX(0, cooked + @delta),
       last_cooked = CASE WHEN @delta > 0 THEN CURRENT_TIMESTAMP ELSE last_cooked END`
  );
  const getCart       = db.prepare(`SELECT data FROM shopping_cart WHERE id = 1`);
  const saveCart      = db.prepare(
    `INSERT INTO shopping_cart (id, data) VALUES (1, @data)
     ON CONFLICT(id) DO UPDATE SET data=excluded.data`
  );
  const deleteCart    = db.prepare(`DELETE FROM shopping_cart`);
  const getAllRatings = db.prepare(`SELECT name, rating FROM meal_ratings ORDER BY rated_at ASC`);

  // ── Express ──
  const app = express();
  app.use(cors());
  app.use(express.json());

  const ratingsMap = () =>
    Object.fromEntries(getAllRatings.all().map(r => [r.name, r.rating]));

  // Recipe cache keys are case/whitespace-insensitive meal names
  const recipeKey = (name) => String(name || "").trim().toLowerCase();

  // Anthropic proxy
  app.post("/api/claude", async (req, res) => {
    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: "ANTHROPIC_API_KEY is not set in .env" });
    }
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(req.body),
      });
      res.status(r.status).json(await r.json());
    } catch (e) {
      res.status(502).json({ error: e.message });
    }
  });

  // Log a meal selection
  app.post("/api/meals/select", (req, res) => {
    const { name, description, slot, day } = req.body;
    if (!name) return res.status(400).json({ error: "name required" });
    insertHistory.run({ name, description: description || "", slot: slot || "", day: day || "" });
    res.json({ ok: true });
  });

  // Rate a meal: rating = 1-5 stars, or 0 to remove
  app.post("/api/meals/rate", (req, res) => {
    const { name, rating } = req.body;
    if (!name || !Number.isInteger(rating) || rating < 0 || rating > 5) {
      return res.status(400).json({ error: "name and rating (0-5) required" });
    }
    if (rating === 0) deleteRating.run({ name });
    else upsertRating.run({ name, rating });
    res.json({ ok: true });
  });

  // Ratings map { name: stars }, oldest first, for seeding the app on load
  app.get("/api/meals/history", (req, res) => {
    res.json({ ratings: ratingsMap() });
  });

  // Recipe cache
  app.get("/api/recipes", (req, res) => {
    const row = getRecipe.get({ name: recipeKey(req.query.name) });
    res.json({ recipe: row ? JSON.parse(row.recipe) : null });
  });

  app.post("/api/recipes", (req, res) => {
    const { name, recipe } = req.body;
    if (!name || !recipe) return res.status(400).json({ error: "name and recipe required" });
    upsertRecipe.run({ name: recipeKey(name), recipe: JSON.stringify(recipe) });
    res.json({ ok: true });
  });

  // Per-meal journal: notes and a "cooked it" counter
  const journalFor = (name) => getJournal.get({ name }) || { note: "", cooked: 0, last_cooked: null };

  app.get("/api/journal", (req, res) => {
    res.json(journalFor(recipeKey(req.query.name)));
  });

  app.post("/api/journal", (req, res) => {
    const { name, note, cookedDelta } = req.body;
    const key = recipeKey(name);
    if (!key) return res.status(400).json({ error: "name required" });
    if (note !== undefined) upsertNote.run({ name: key, note: String(note) });
    if (cookedDelta !== undefined) {
      if (!Number.isInteger(cookedDelta) || Math.abs(cookedDelta) > 1) {
        return res.status(400).json({ error: "cookedDelta must be -1, 0 or 1" });
      }
      bumpCooked.run({ name: key, delta: cookedDelta });
    }
    res.json(journalFor(key));
  });

  // Shopping cart: one saved list { signature, list, checked }
  app.get("/api/cart", (req, res) => {
    const row = getCart.get();
    res.json({ cart: row ? JSON.parse(row.data) : null });
  });

  app.put("/api/cart", (req, res) => {
    const { signature, list, checked } = req.body;
    if (typeof signature !== "string" || !list || typeof list !== "object") {
      return res.status(400).json({ error: "signature and list required" });
    }
    saveCart.run({ data: JSON.stringify({ signature, list, checked: checked || {} }) });
    res.json({ ok: true });
  });

  app.delete("/api/cart", (req, res) => {
    deleteCart.run();
    res.json({ ok: true });
  });

  return app;
}

export function startServer({ dbPath, port = 3001 }) {
  return createApp({ dbPath }).listen(port, () => console.log(`Meze API + DB running on http://localhost:${port}`));
}
