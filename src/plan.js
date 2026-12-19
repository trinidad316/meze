import { DAYS, SLOTS } from "./constants";
import { ONCE_PER_DAY } from "./rules";

const SUNDAY_LABELS = {
  sunday_breakfast: "Sunday special breakfast",
  sunday_extended:  "Sunday extended dinner",
  sunday_lighter:   "Sunday lighter dinner",
};

/** "day1_lunch" -> "Day 2 lunch" */
export function planLabel(key) {
  if (SUNDAY_LABELS[key]) return SUNDAY_LABELS[key];
  const [day, slot] = key.split("_");
  const slotLabel = SLOTS.find(s => s.key === slot)?.label.toLowerCase() || slot;
  return `${DAYS[Number(day.slice(3))]} ${slotLabel}`;
}

/** Groups keys by calendar day: "day0" ... "sunday". */
export const dayOf = (key) => key.split("_")[0];

export function distinctIngredients(meals) {
  return new Set(meals.flatMap(m => (m.key_ingredients || []).map(i => i.toLowerCase().trim()))).size;
}

/** Number of (day, once-per-day ingredient) pairs that show up in 2+ meals the same day. */
export function onceConflicts(selections) {
  const byDay = {};
  Object.entries(selections).forEach(([key, meal]) => {
    if (!meal) return;
    const text = [meal.name, ...(meal.key_ingredients || [])].join(" ").toLowerCase();
    (byDay[dayOf(key)] ||= []).push(text);
  });
  let conflicts = 0;
  Object.values(byDay).forEach(texts => {
    ONCE_PER_DAY.forEach(word => {
      const stem = word.replace(/s$/, "");
      if (texts.filter(t => t.includes(stem)).length > 1) conflicts++;
    });
  });
  return conflicts;
}

/** Returns a new selections object with the given changes ({ key, to }) applied. */
export function applyChanges(selections, changes) {
  const next = { ...selections };
  changes.forEach(c => { next[c.key] = c.to; });
  return next;
}

export function planStats(selections) {
  return {
    meals: Object.values(selections).filter(Boolean).length,
    ingredients: distinctIngredients(Object.values(selections).filter(Boolean)),
    conflicts: onceConflicts(selections),
  };
}
