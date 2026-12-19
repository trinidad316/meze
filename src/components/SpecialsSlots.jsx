import { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { styles } from "../styles";
import { MealSlot } from "./MealSlot";

const TYPES = [
  { key: "breakfast", toggle: "Breakfast",  label: "Special Breakfast", color: "#E8935A", hint: "; saucy one-pan dishes like shakshuka are great" },
  { key: "lunch",     toggle: "Lunch",      label: "Special Lunch",     color: "#6B9E6B", hint: "" },
  { key: "dinner",    toggle: "Dinner",     label: "Special Dinner",    color: "#C17B5A", hint: "" },
  { key: "prep",      toggle: "Meal Prep",  label: "Meal Prep",         color: "#7B9EA6", hint: "" },
];

const LENGTHS = [
  { key: "extended", toggle: "Extended (~3h)", name: "Extended", desc: "~3h, relaxed weekend cooking; slow or multi-step methods welcome" },
  { key: "medium",   toggle: "Medium (~1h)",   name: "Medium",   desc: "~1h" },
];

const PREP_PROMPT = "Meal Prep: from-scratch staples to make ahead instead of buying them premade (hummus, tahini sauce, bone broth, pickles, dressings, marinated legumes). It's fine if they take a while";

function Toggle({ options, value, onChange }) {
  return (
    <View style={styles.toggleRow}>
      {options.map(o => (
        <TouchableOpacity
          key={o.key}
          onPress={() => onChange(o.key)}
          style={[styles.toggleBtn, value === o.key && styles.toggleBtnActive]}
        >
          <Text style={[styles.toggleText, value === o.key && styles.toggleTextActive]}>{o.toggle}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function SpecialsSlots({ slotState, selections, ratings, onSelect, onUnselect, onLoad, onMore, onRate }) {
  const [typeKey,   setTypeKey]   = useState("breakfast");
  const [lengthKey, setLengthKey] = useState("extended");
  const type   = TYPES.find(t => t.key === typeKey);
  const length = LENGTHS.find(l => l.key === lengthKey);
  const isPrep = type.key === "prep";

  // One slot per combination: special_dinner_extended, special_lunch_medium, special_prep
  const key     = isPrep ? "special_prep" : `special_${type.key}_${length.key}`;
  const label   = isPrep ? PREP_PROMPT : `${length.name} ${type.label} (${length.desc}${type.hint})`;
  const slotDat = slotState[key] || { options: [], loading: false, error: null };

  return (
    <View>
      <Toggle options={TYPES} value={typeKey} onChange={setTypeKey} />
      {!isPrep && <Toggle options={LENGTHS} value={lengthKey} onChange={setLengthKey} />}

      <MealSlot
        key={key}
        defaultExpanded
        meta={{ label: isPrep ? type.label : `${length.name} ${type.label}`, color: type.color }}
        contextLabel={label}
        slotData={slotDat}
        selected={selections[key]}
        ratings={ratings}
        onSelect={(opt) => onSelect(key, opt)}
        onUnselect={() => onUnselect(key)}
        onLoad={() => onLoad(key, label)}
        onMore={() => onMore(key, label)}
        onRate={onRate}
      />
    </View>
  );
}
