import { RULE_GROUPS, STAPLES, ONCE_PER_DAY } from "./rules";

// Single source of truth for everything the model is told about the user.

export const PROFILE = [
  "Mediterranean meal planning.",
  ...RULE_GROUPS.flatMap(g => g.rules.map(r => `- ${g.title}: ${r}`)),
  `Meals they already enjoy (inspiration only, vary beyond these): ${STAPLES.map(s => s.name).join("; ")}.`,
].join("\n");

const JSON_ONLY = "Return ONLY valid JSON, no markdown.";

const list = (items) => (items || []).slice(-10).join(", ") || "none yet";

/** System prompt shared by every call. Pass ratings to personalize suggestions. */
export function systemPrompt({ favorites, liked, disliked } = {}) {
  const hasRatings = favorites || liked || disliked;
  const ratings = hasRatings
    ? `
USER FAVORITES (5★ — suggest often): ${list(favorites)}
USER LIKED (4★ — good options): ${list(liked)}
USER DISLIKED (1-2★ — avoid these and similar): ${list(disliked)}`
    : "";
  return `${PROFILE}${ratings}\n${JSON_ONLY}`;
}

const describe = (meals) => meals.map(m => `${m.name} (${(m.key_ingredients || []).join(", ")})`).join("; ");

/** planned: [{ name, key_ingredients, today }] — meals already picked this week. */
export function optionsPrompt(slotLabel, dayLabel, { exclude = [], planned = [], budget = null } = {}) {
  const skip = [...exclude, ...planned.map(m => m.name)];
  const excludeNote = skip.length ? `Exclude: ${skip.join(", ")}.` : "";
  const today = planned.filter(m => m.today);
  const week  = planned.filter(m => !m.today);
  // Which once-per-day ingredients are already used today (matches "egg" in "eggs", etc.)
  const text = today.map(m => [m.name, ...(m.key_ingredients || [])].join(" ").toLowerCase()).join(" ");
  const used = ONCE_PER_DAY.filter(w => text.includes(w.replace(/s$/, "")));
  const todayNote = today.length
    ? `Already planned today: ${describe(today)}.${used.length ? ` Already used today, so do NOT use again: ${used.join(", ")}.` : ""}`
    : "";
  const weekNote = week.length
    ? `Planned on other days: ${describe(week)}. Prefer reusing these ingredients in a different dish so little new needs buying.`
    : "";
  const prep = isPrep(slotLabel);
  const budgetNote = budget ? `Each option must take ${budget} minutes or less of hands-on time.` : "";
  return `Give 3 ${slotLabel} options for ${dayLabel}. ${budgetNote} ${excludeNote} ${todayNote} ${weekNote}
Return ONLY a JSON array:
${prep
    ? `[{"name":"...","description":"under 20 words: what it is and which planned meals it helps","active_minutes":20,"keeps":"e.g. 5 days refrigerated","key_ingredients":["2-3 fresh items to buy"]},...]
active_minutes = realistic hands-on minutes for the whole batch. Suggest homemade versions of staples that are usually store-bought, matched to the planned meals where possible.`
    : `[{"name":"...","description":"plain and specific, under 15 words, no flowery adjectives","active_minutes":15,"key_ingredients":["2-3 fresh items to buy"]},...]
active_minutes = realistic hands-on minutes to make it (integer; for dinners, the 2-portion batch).`}`;
}

const isDinner = (label) => /dinner/i.test(label);
const isPrep   = (label) => /meal prep/i.test(label);

export function recipePrompt(mealName, slotLabel) {
  const portions = isPrep(slotLabel)
    ? "a make-ahead batch; include in chef_tips how long it keeps, how to store it and how to use it"
    : isDinner(slotLabel)
    ? "makes 2 portions to eat over 2 days; include a storage and reheating tip in chef_tips that keeps it moist"
    : "solo portion";
  return `Full recipe for "${mealName}" (${slotLabel}, ${portions}).
Return ONLY:
{"prep_time":"...","appliance":"...","ingredients":["..."],"instructions":["..."],"chef_tips":["..."],"lesson":"...","fun_fact":"..."}
chef_tips = 3-5 practical technique and ingredient tips, each written as \"Short headline — one-sentence detail\". lesson = 1-2 sentences teaching one cooking skill or principle behind this dish and why it works. fun_fact = 1-2 sentences on the dish, an ingredient or its origin. Don't mention health conditions.`;
}

/**
 * meals: [{ name, dinner, ingredients, fromRecipe }]
 * fromRecipe meals carry their full recipe ingredients (already scaled); the rest
 * only have key ingredients, so quantities are estimated (dinners = 2 portions).
 */
export function shoppingPrompt(meals) {
  const lines = meals.map((m, i) => {
    const how = m.fromRecipe
      ? "recipe ingredients, use quantities as written"
      : `key ingredients only, estimate quantities for ${m.dinner ? "2 portions" : "1 portion"}`;
    return `${i + 1}. ${m.name} (${how}): ${m.ingredients.join("; ") || "unknown, infer from the name"}`;
  });
  return `I'm making these meals this week:
${lines.join("\n")}
Build ONE consolidated shopping list: merge duplicate ingredients across meals and total their quantities. Exclude pantry staples (olive oil, salt, pepper, dried herbs, vinegar, garlic — assume I have these). Tag each item with the numbers of the meals it's for.
Return ONLY:
{"produce":[{"item":"2 lb potatoes","for":[1,3]}],"protein":[...],"dairy":[...],"pantry":[...]}
Use meal NUMBERS in "for", never names. Keep item text short. Omit empty categories.`;
}

/** plan: [{ key, label, name, key_ingredients, active_minutes }]; budgets: { slotKey: maxMinutes } */
export function optimizePrompt(plan, budgets = {}) {
  const lines = plan.map(m => `- ${m.key} [${m.label}]: ${m.name} (${(m.key_ingredients || []).join(", ")}${m.active_minutes ? `, ${m.active_minutes} min` : ""})`);
  const limits = Object.entries(budgets).map(([slot, min]) => `${slot} ${min}`).join(", ");
  return `Here is my planned week (slot key [when]: meal (key ingredients)):
${lines.join("\n")}
Time limits (hands-on minutes, weekdays only; Specials have no limit): ${limits}. Also swap any weekday meal that is over its limit.
Goal: cut the number of distinct fresh ingredients, and fix any once-per-day ingredient (${ONCE_PER_DAY.join(", ")}) used in two meals on the same day. Swap a meal only when it clearly helps; keep good meals as they are. A replacement must fit its slot (breakfast light and quick, dinners make 2 portions and reheat moist, Specials as labeled), must not repeat any planned dish, and should reuse ingredients already in the plan.
Return ONLY:
{"summary":"ONE short sentence, the verdict only","reasoning":["up to 3 short final notes on what you checked"],"changes":[{"key":"day1_lunch","to":{"name":"...","description":"plain and specific, under 15 words","active_minutes":15,"key_ingredients":["2-3 fresh items"]},"reason":"short"}]}
Use an empty changes array if the plan is already tight. Do your thinking before answering: summary and reasoning must be clean and final, with no second-guessing or self-corrections.`;
}
