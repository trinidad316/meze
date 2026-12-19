import { RULE_GROUPS, STAPLES } from "./rules";

// Single source of truth for everything the model is told about the user.

export const PROFILE = [
  "Mediterranean meal planning for someone with Sjögren's syndrome.",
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

/** planned: [{ name, key_ingredients }] — meals already picked for the week. */
export function optionsPrompt(slotLabel, dayLabel, exclude = [], planned = []) {
  const excludeNote = exclude.length ? `Exclude: ${exclude.join(", ")}.` : "";
  const plannedNote = planned.length
    ? `Already in the cart this week: ${planned.map(m => `${m.name} (${(m.key_ingredients || []).join(", ")})`).join("; ")}. Prefer options that reuse these ingredients so little new needs buying.`
    : "";
  return `Give 3 ${slotLabel} options for ${dayLabel}. ${excludeNote} ${plannedNote}
Return ONLY a JSON array:
[{"name":"...","description":"1 appetizing sentence","key_ingredients":["2-3 fresh items to buy"]},...]`;
}

const isDinner = (label) => /dinner/i.test(label);

export function recipePrompt(mealName, slotLabel) {
  const portions = isDinner(slotLabel)
    ? "makes 2 portions to eat over 2 days; include a storage and reheating tip in chef_tips that keeps it moist"
    : "solo portion";
  return `Full recipe for "${mealName}" (${slotLabel}, ${portions}).
Return ONLY:
{"prep_time":"...","appliance":"...","ingredients":["..."],"instructions":["..."],"chef_tips":["..."],"sjogrens_note":"..."}`;
}

/**
 * meals: [{ name, dinner, ingredients, fromRecipe }]
 * fromRecipe meals carry their full recipe ingredients (already scaled); the rest
 * only have key ingredients, so quantities are estimated (dinners = 2 portions).
 */
export function shoppingPrompt(meals) {
  const lines = meals.map(m => {
    const how = m.fromRecipe
      ? "recipe ingredients, use quantities as written"
      : `key ingredients only, estimate quantities for ${m.dinner ? "2 portions" : "1 portion"}`;
    return `- ${m.name} (${how}): ${m.ingredients.join("; ") || "unknown, infer from the name"}`;
  });
  return `I'm making these meals this week:
${lines.join("\n")}
Build ONE consolidated shopping list: merge duplicate ingredients across meals and total their quantities. Exclude pantry staples (olive oil, salt, pepper, dried herbs, vinegar, garlic — assume I have these). Tag each item with the meals it's for.
Return ONLY:
{"produce":[{"item":"2 lb potatoes","for":["Meal name"]}],"protein":[...],"dairy":[...],"pantry":[...]}
Omit empty categories.`;
}
