import { API_URL, DB_URL, CLAUDE_MODEL } from "./constants";
import { systemPrompt, optionsPrompt, recipePrompt, shoppingPrompt, optimizePrompt } from "./prompts";
import { planLabel } from "./plan";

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

// Hands-on minutes as a positive integer, or null when the model didn't give a usable one.
const toMinutes = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null);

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

export async function fetchOptions(ratings, slotLabel, dayLabel, { exclude = [], planned = [], budget = null } = {}) {
  const options = await callClaude(500, systemPrompt(ratingLists(ratings)), optionsPrompt(slotLabel, dayLabel, { exclude, planned, budget }));
  if (!Array.isArray(options) || !options.length) {
    throw new ApiError("No suggestions came back. Please try again.");
  }
  // Ids derive from the name so they stay unique across "More options" calls.
  return options.filter(o => o?.name).map(o => ({ ...o, id: slugify(o.name), active_minutes: toMinutes(o.active_minutes) }));
}

const isRecipe = (r) => r && Array.isArray(r.ingredients) && Array.isArray(r.instructions);

async function cachedRecipe(mealName) {
  try {
    const { recipe } = await dbRequest(`/api/recipes?name=${encodeURIComponent(mealName)}`);
    return isRecipe(recipe) ? recipe : null;
  } catch {
    return null; // cache miss or server issue
  }
}

/** Recipes are cached in the DB by meal name; pass refresh to regenerate. */
export async function fetchRecipe(mealName, slotLabel, { refresh = false } = {}) {
  if (!refresh) {
    const cached = await cachedRecipe(mealName);
    if (cached) return cached;
  }

  const recipe = await callClaude(900, systemPrompt(), recipePrompt(mealName, slotLabel));
  if (!isRecipe(recipe)) throw new ApiError("The recipe came back incomplete. Please try again.");

  try {
    await dbRequest("/api/recipes", { method: "POST", body: { name: mealName, recipe } });
  } catch { /* caching is best-effort */ }
  return recipe;
}

const CART_CATEGORIES = ["produce", "protein", "dairy", "pantry"];

/** Stable across selection order: same set of meals, same signature. */
export function cartSignature(selections) {
  return Object.entries(selections)
    .filter(([, o]) => o)
    .map(([key, o]) => `${key}:${o.name}`)
    .sort()
    .join("|");
}

export async function loadCart() {
  try {
    const { cart } = await dbRequest("/api/cart");
    return cart;
  } catch {
    return null;
  }
}

export async function saveCart(cart) {
  try {
    await dbRequest("/api/cart", { method: "PUT", body: cart });
  } catch { /* the cart still works for this session */ }
}

export async function clearCart() {
  try {
    await dbRequest("/api/cart", { method: "DELETE" });
  } catch { /* non-critical */ }
}

// "for" arrives as meal numbers (1-based); also tolerate names.
const forNames = (refs, mealNames) => (Array.isArray(refs) ? refs : [])
  .map(r => (typeof r === "number" ? mealNames[r - 1] : r))
  .filter(Boolean);

// Accept items as strings or { item, for }; always return { item, for: [] }.
function normalizeList(raw, mealNames) {
  const list = {};
  for (const cat of CART_CATEGORIES) {
    const items = (Array.isArray(raw[cat]) ? raw[cat] : [])
      .map(i => (typeof i === "string" ? { item: i, for: [] } : { item: i?.item, for: forNames(i?.for, mealNames) }))
      .filter(i => i.item);
    if (items.length) list[cat] = items;
  }
  return list;
}

/** Builds the cart from the recipes you've cached, falling back to each meal's key ingredients. */
export async function fetchShoppingList(selections) {
  const picked = Object.entries(selections).filter(([, o]) => o);
  const meals = await Promise.all(picked.map(async ([key, o]) => {
    const recipe = await cachedRecipe(o.name);
    return {
      name: o.name,
      dinner: key.endsWith("_dinner") || key === "sunday_extended" || key === "sunday_lighter",
      ingredients: recipe ? recipe.ingredients : o.key_ingredients || [],
      fromRecipe: !!recipe,
    };
  }));

  const raw = await callClaude(2500, systemPrompt(), shoppingPrompt(meals));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ApiError("The shopping list came back malformed. Please try again.");
  }
  return normalizeList(raw, meals.map(m => m.name));
}

/** Asks Claude for swaps that reduce ingredient variety. Returns { summary, reasoning, changes: [{ key, from, to, reason }] }. */
export async function optimizePlan(selections, budgets = {}) {
  const plan = Object.entries(selections)
    .filter(([, o]) => o)
    .map(([key, o]) => ({ key, label: planLabel(key), name: o.name, key_ingredients: o.key_ingredients, active_minutes: o.active_minutes }));
  const raw = await callClaude(1000, systemPrompt(), optimizePrompt(plan, budgets));
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.changes)) {
    throw new ApiError("The optimizer's answer was malformed. Please try again.");
  }
  const changes = raw.changes
    .filter(c => selections[c?.key] && c.to?.name && c.to.name !== selections[c.key].name)
    .map(c => ({
      key: c.key,
      from: selections[c.key],
      to: { ...c.to, id: slugify(c.to.name), active_minutes: toMinutes(c.to.active_minutes), key_ingredients: c.to.key_ingredients || [] },
      reason: c.reason || "",
    }));
  const reasoning = (Array.isArray(raw.reasoning) ? raw.reasoning : [raw.reasoning]).filter(r => typeof r === "string" && r);
  return { summary: raw.summary || "", reasoning, changes };
}
