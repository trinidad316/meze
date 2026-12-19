import { API_URL, DB_URL, CLAUDE_MODEL } from "./constants";
import { systemPrompt, optionsPrompt, recipePrompt, shoppingPrompt } from "./prompts";

export class ApiError extends Error {}

const RETRYABLE = new Set([429, 500, 502, 503, 529]);
const MAX_ATTEMPTS = 2;

// ── Helpers ──

function parseJson(text) {
  const cleaned = text.replace(/```json|```/g, "").trim();
  try { return JSON.parse(cleaned); } catch { /* fall through to extraction */ }
  const match = cleaned.match(/[\[{][\s\S]*[\]}]/);
  if (match) { try { return JSON.parse(match[0]); } catch { /* fall through */ } }
  throw new ApiError("Got an unreadable response. Please try again.");
}

async function callClaude(maxTokens, system, content) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let res;
    try {
      res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: maxTokens,
          system,
          messages: [{ role: "user", content }],
        }),
      });
    } catch {
      lastError = new ApiError("Can't reach the Meze server. Is it running?");
      continue;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      const msg = data.error?.message || data.error || `Request failed (${res.status}).`;
      lastError = new ApiError(typeof msg === "string" ? msg : "Request failed.");
      if (RETRYABLE.has(res.status)) continue;
      throw lastError;
    }
    if (data.stop_reason === "max_tokens") {
      throw new ApiError("The response was cut off. Please try again.");
    }
    const text = (data.content || []).map(b => b.text || "").join("");
    return parseJson(text);
  }
  throw lastError;
}

async function dbRequest(path, { method = "GET", body } = {}) {
  const res = await fetch(`${DB_URL}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new ApiError(`Server error (${res.status}).`);
  return res.json();
}

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ── Meal history / ratings (non-critical: failures never block the UI) ──

export async function fetchRatings() {
  try {
    const { ratings } = await dbRequest("/api/meals/history"); // { name: stars }, oldest first
    return ratings || {};
  } catch {
    return {};
  }
}

// Derive the prompt's favorites / liked / disliked lists from the ratings map.
function ratingLists(ratings) {
  const names = (test) => Object.keys(ratings).filter(n => test(ratings[n]));
  return {
    favorites: names(r => r === 5),
    liked:     names(r => r === 4),
    disliked:  names(r => r >= 1 && r <= 2),
  };
}

export async function logMealSelection(meal, slot, day) {
  try {
    await dbRequest("/api/meals/select", {
      method: "POST",
      body: { name: meal.name, description: meal.description, slot, day },
    });
  } catch { /* non-critical */ }
}

export async function rateMeal(name, rating) {
  try {
    await dbRequest("/api/meals/rate", { method: "POST", body: { name, rating } });
  } catch { /* non-critical */ }
}

// ── Meal journal: notes + cooked counter (non-critical) ──

const EMPTY_JOURNAL = { note: "", cooked: 0, last_cooked: null };

export async function fetchJournal(name) {
  try {
    return await dbRequest(`/api/journal?name=${encodeURIComponent(name)}`);
  } catch {
    return EMPTY_JOURNAL;
  }
}

/** changes: { note?: string, cookedDelta?: -1 | 1 }. Returns the saved journal, or null on failure. */
export async function updateJournal(name, changes) {
  try {
    return await dbRequest("/api/journal", { method: "POST", body: { name, ...changes } });
  } catch {
    return null;
  }
}

// ── Claude-backed calls ──

export async function fetchOptions(ratings, slotLabel, dayLabel, exclude = []) {
  const options = await callClaude(500, systemPrompt(ratingLists(ratings)), optionsPrompt(slotLabel, dayLabel, exclude));
  if (!Array.isArray(options) || !options.length) {
    throw new ApiError("No suggestions came back. Please try again.");
  }
  // Ids derive from the name so they stay unique across "More options" calls.
  return options.filter(o => o?.name).map(o => ({ ...o, id: slugify(o.name) }));
}

const isRecipe = (r) => r && Array.isArray(r.ingredients) && Array.isArray(r.instructions);

/** Recipes are cached in the DB by meal name; pass refresh to regenerate. */
export async function fetchRecipe(mealName, slotLabel, { refresh = false } = {}) {
  const query = `?name=${encodeURIComponent(mealName)}`;
  if (!refresh) {
    try {
      const { recipe } = await dbRequest(`/api/recipes${query}`);
      if (isRecipe(recipe)) return recipe;
    } catch { /* cache miss or server issue: generate instead */ }
  }

  const recipe = await callClaude(900, systemPrompt(), recipePrompt(mealName, slotLabel));
  if (!isRecipe(recipe)) throw new ApiError("The recipe came back incomplete. Please try again.");

  try {
    await dbRequest("/api/recipes", { method: "POST", body: { name: mealName, recipe } });
  } catch { /* caching is best-effort */ }
  return recipe;
}

export async function fetchShoppingList(selections) {
  const meals = Object.entries(selections)
    .filter(([, o]) => o)
    .map(([key, o]) => ({ name: o.name, dinner: key.endsWith("_dinner") || key === "sunday_extended" || key === "sunday_lighter" }));
  const list = await callClaude(600, systemPrompt(), shoppingPrompt(meals));
  if (!list || typeof list !== "object" || Array.isArray(list)) {
    throw new ApiError("The shopping list came back malformed. Please try again.");
  }
  return list;
}
