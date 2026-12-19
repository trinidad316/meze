// Single source of truth for the rules. Rendered on the Rules tab and
// folded into every prompt by src/prompts.js.

// Distinctive "star" ingredients: fine on different days, but not twice on the same day.
export const ONCE_PER_DAY = ["eggs", "avocado", "salmon", "sauerkraut"];

// Default max hands-on minutes per weekday slot. Editable in the Rules popup; Specials have no limit.
export const DEFAULT_TIME_BUDGETS = { breakfast: 30, midmorning: 20, lunch: 30, afternoon: 20, dinner: 75 };

export const RULE_GROUPS = [
  { title: "Texture", color: "#7B9EA6", rules: [
    "Everything moist, tender and easy to swallow (Sjögren's)",
    "No dry or crumbly textures",
  ]},
  { title: "Diet", color: "#6B9E6B", rules: [
    "Anti-inflammatory Mediterranean, high protein",
    "Gentle on the GI tract",
    "Low spice, light dairy",
  ]},
  { title: "Flavor", color: "#E8935A", rules: [
    "Bold and flavor-forward: lemon, garlic, olive oil, herbs, capers, olives",
    "Tangy fermented foods like sauerkraut are welcome",
  ]},
  { title: "Breakfast", color: "#E8935A", rules: [
    "The first meal is early, so keep it light, easy to make and small in volume",
    "Example: 3 soft-boiled runny eggs, toast, avocado (add olive oil or mash the avocado generously so the toast isn't dry)",
    "Exception: Specials. More time and effort is welcome, and saucy one-pan dishes like shakshuka are ideal",
  ]},
  { title: "Dinner & leftovers", color: "#C17B5A", rules: [
    "Every dinner makes 2 portions and lasts 2 days",
    "It must reheat moist: braises, sauced dishes and stews over seared or crisp things",
    "No croutons, crispy edges or anything that dries out overnight",
  ]},
  { title: "Variety & waste", color: "#6B9E6B", rules: [
    `Use at most once per day (repeating them on other days is fine): ${ONCE_PER_DAY.join(", ")}`,
    "Neutral staples like chicken, rice, potatoes, lemon, garlic, herbs and leafy greens are fine to repeat any time",
    "Keep the week to few distinct fresh ingredients: reuse them across different dishes, never the same dish twice",
    "Use perishables (fish, herbs, avocado, berries) early in the week; save hardy or shelf-stable ingredients (eggs, cabbage, sauerkraut, canned legumes, carrots) for later days",
  ]},
  { title: "Specials & meal prep", color: "#7B9EA6", rules: [
    "Specials (breakfast, lunch or dinner) are weekend projects: they take clearly more time and care than everyday meals and have no time limit",
    "Meal prep: homemade versions of staples (hummus, tahini sauce, broth, pickles, dressings) are welcome, even if they take a while; say how long they keep",
  ]},
  { title: "Portions", color: "#9B8B6E", rules: [
    "Lives alone: reuse ingredients across meals",
    "Other meals are solo portions",
  ]},
  { title: "Proteins", color: "#C17B5A", rules: [
    "Chicken, salmon, eggs, turkey, legumes",
  ]},
  { title: "Appliances", color: "#7B9EA6", rules: [
    "Cast iron skillet and cast iron pot (Dutch oven style, for braises), sheet pan/oven, stovetop, blender",
    "Cuisinart GR-6S Contact Griddler (smokeless grill, contact grill, panini press, full grill, full griddle, half grill/half griddle)",
    "No Instant Pot",
  ]},
];

// Meals already enjoyed: inspiration for suggestions, not a fixed menu.
export const STAPLES = [
  { name: "Soy-Ginger Broiled Salmon Bowls", slot: "Dinner", note: "Broiler, rice, cucumber pickle, avocado. Best fresh: salmon dries when reheated." },
  { name: "Creamy Chicken & Penne", slot: "Dinner", note: "One pan, zucchini and tomatoes in a bone broth cream sauce. Reheats well; heavier on dairy." },
  { name: "Cast Iron Braised Chicken Thighs", slot: "Dinner", note: "Ginger, cinnamon, potatoes. Ideal leftovers; needs an overnight dry brine." },
  { name: "Soft-Boiled Eggs, Toast & Avocado", slot: "Breakfast", note: "3 runny eggs. The model for a light, quick first meal." },
  { name: "Sauerkraut & Cheese Sandwich", slot: "Breakfast", note: "Quick weekday breakfast, not for Specials. Press it in the Griddler so the cheese melts; the sauerkraut keeps it moist." },
  { name: "Pan-Seared Chicken Thigh Caesar Wrap", slot: "Lunch", note: "Skip the croutons and warm the tortilla only until soft." },
];
