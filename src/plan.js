import { DAYS, SLOTS } from "./constants";

const SPECIAL_TYPES = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", prep: "meal prep" };

/** "day1_lunch" -> "Day 2 lunch"; "special_dinner_extended" -> "Special dinner (extended)" */
export function planLabel(key) {
  if (key.startsWith("special_")) {
    const [, type, length] = key.split("_");
    return `Special ${SPECIAL_TYPES[type] || type}${length ? ` (${length})` : ""}`;
  }
  const [day, slot] = key.split("_");
  const slotLabel = SLOTS.find(s => s.key === slot)?.label.toLowerCase() || slot;
  return `${DAYS[Number(day.slice(3))]} ${slotLabel}`;
}

/** Groups keys by calendar day: "day0" ... "special". */
export const dayOf = (key) => key.split("_")[0];

/** Returns a new selections object with the given changes ({ key, to }) applied. */
export function applyChanges(selections, changes) {
  const next = { ...selections };
  changes.forEach(c => { next[c.key] = c.to; });
  return next;
}
