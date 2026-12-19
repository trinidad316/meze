// Single source of truth for everything the model is told about the user.

export const PROFILE = `Mediterranean meal planning for someone with Sjögren's syndrome.
- All food must be moist, tender and easy to swallow. No dry or crumbly textures.
- Anti-inflammatory, high protein, gentle on the GI tract. Low spice, light dairy.
- Flavor-forward: lemon, garlic, olive oil, herbs, capers, olives.
- Lives alone: solo portions, and reuse ingredients across meals where possible.
- Proteins: chicken, salmon, eggs, turkey, legumes.
- Appliances: cast iron, sheet pan/oven, stovetop, blender, Cuisinart GR-6S Contact Griddler (smokeless grill, contact grill, panini press, full grill, full griddle, half grill/half griddle). No Instant Pot.`;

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

export function optionsPrompt(slotLabel, dayLabel, exclude = []) {
  const excludeNote = exclude.length ? `Exclude: ${exclude.join(", ")}.` : "";
  return `Give 3 ${slotLabel} options for ${dayLabel}. ${excludeNote}
Return ONLY a JSON array:
[{"name":"...","description":"1 appetizing sentence","key_ingredients":["2-3 fresh items to buy"]},...]`;
}

export function recipePrompt(mealName, slotLabel) {
  return `Full recipe for "${mealName}" (${slotLabel}, solo portion).
Return ONLY:
{"prep_time":"...","appliance":"...","ingredients":["..."],"instructions":["..."],"chef_tips":["..."],"sjogrens_note":"..."}`;
}

export function shoppingPrompt(mealNames) {
  return `I'm making these meals this week: ${mealNames.join(", ")}.
Give me a consolidated shopping list. Exclude pantry staples (olive oil, salt, pepper, dried herbs, vinegar, garlic — assume I have these). Include quantities for solo portions.
Return ONLY:
{"produce":["..."],"protein":["..."],"dairy":["..."],"pantry":["..."]}
Omit empty categories.`;
}
