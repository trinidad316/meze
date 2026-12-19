import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import { config } from "dotenv";
import Database from "better-sqlite3";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { existsSync, mkdirSync } from "fs";

config();

// ── DB setup ──
const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, "..", "data");
if (!existsSync(dataDir)) mkdirSync(dataDir);
const db = new Database(join(dataDir, "meze.db"));
db.pragma("journal_mode = WAL");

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
const getAllRatings  = db.prepare(`SELECT name, rating FROM meal_ratings`);
const getFavorites  = db.prepare(`SELECT name FROM meal_ratings WHERE rating = 5  ORDER BY rated_at DESC LIMIT 10`);
const getLiked      = db.prepare(`SELECT name FROM meal_ratings WHERE rating = 4  ORDER BY rated_at DESC LIMIT 20`);
const getDisliked   = db.prepare(`SELECT name FROM meal_ratings WHERE rating <= 2 ORDER BY rated_at DESC LIMIT 20`);
const getHistory    = db.prepare(
  `SELECT h.name, h.description, h.slot, h.day, h.selected_at, r.rating
   FROM meal_history h
   LEFT JOIN meal_ratings r ON r.name = h.name
   ORDER BY h.selected_at DESC LIMIT 200`
);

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

// History + liked/disliked + ratings map for seeding the app on load
app.get("/api/meals/history", (req, res) => {
  res.json({
    history:   getHistory.all(),
    favorites: getFavorites.all().map(r => r.name),
    liked:     getLiked.all().map(r => r.name),
    disliked:  getDisliked.all().map(r => r.name),
    ratings:   ratingsMap(),
  });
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

app.listen(3001, () => console.log("API proxy + DB running on http://localhost:3001"));
