export const PREFS_KEY    = "med_diet_prefs";
export const OPTIONS_KEY  = "meze_slot_options";
export const BUDGETS_KEY  = "meze_time_budgets";
export const DB_URL       = "http://localhost:3001";
export const API_URL      = `${DB_URL}/api/claude`;
export const CLAUDE_MODEL = "claude-sonnet-4-6";

export const SLOTS = [
  { key: "breakfast",  label: "Breakfast",        color: "#E8935A" },
  { key: "midmorning", label: "Mid-Morning Snack", color: "#7B9EA6" },
  { key: "lunch",      label: "Lunch",             color: "#6B9E6B" },
  { key: "afternoon",  label: "Afternoon Snack",   color: "#9B8B6E" },
  { key: "dinner",     label: "Dinner",            color: "#C17B5A" },
];

export const DAYS = ["Day 1", "Day 2", "Day 3", "Specials"];
