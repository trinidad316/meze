// Single source of truth for the rules. Rendered on the Rules tab and
// folded into every prompt by src/prompts.js.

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
    "The first meal is early, so keep it light: easy to make (about 10 minutes) and small in volume",
    "Example: 3 soft-boiled runny eggs, toast, avocado (add olive oil or mash the avocado generously so the toast isn't dry)",
    "Exception: the Sunday special breakfast. More time and effort is welcome, and saucy one-pan dishes like shakshuka are ideal",
  ]},
  { title: "Dinner & leftovers", color: "#C17B5A", rules: [
    "Every dinner makes 2 portions and lasts 2 days",
    "It must reheat moist: braises, sauced dishes and stews over seared or crisp things",
    "No croutons, crispy edges or anything that dries out overnight",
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
  { name: "Sauerkraut & Cheese Sandwich", slot: "Breakfast", note: "Quick weekday breakfast, not for Sunday. Press it in the Griddler so the cheese melts; the sauerkraut keeps it moist." },
  { name: "Pan-Seared Chicken Thigh Caesar Wrap", slot: "Lunch", note: "Skip the croutons and warm the tortilla only until soft." },
];
