import { DAYS, SLOTS } from "./constants";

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

/** Returns a new selections object with the given changes ({ key, to }) applied. */
export function applyChanges(selections, changes) {
  const next = { ...selections };
  changes.forEach(c => { next[c.key] = c.to; });
  return next;
}
