import { useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { styles } from "../styles";
import { MealSlot } from "./MealSlot";

const MODES = [
  { key: "breakfast", toggle: "Special Breakfast", slot: "breakfast",
    label: "Sunday Special Breakfast (relaxed weekend breakfast, can take longer; saucy one-pan dishes like shakshuka)" },
  { key: "extended", toggle: "Extended (~3h)", slot: "dinner", label: "Extended Sunday Dinner (~3h)" },
  { key: "lighter",  toggle: "Lighter",        slot: "dinner", label: "Lighter Sunday Dinner" },
];

export function SundaySlots({ slotState, selections, ratings, onSelect, onUnselect, onLoad, onMore, onRate }) {
  const [modeKey, setModeKey] = useState("breakfast");
  const mode    = MODES.find(m => m.key === modeKey);
  const key     = `sunday_${mode.key}`;
  const slotDat = slotState[key] || { options: [], loading: false, error: null };

  return (
    <View>
      <View style={styles.toggleRow}>
        {MODES.map(m => (
          <TouchableOpacity
            key={m.key}
            onPress={() => setModeKey(m.key)}
            style={[styles.toggleBtn, modeKey === m.key && styles.toggleBtnActive]}
          >
            <Text style={[styles.toggleText, modeKey === m.key && styles.toggleTextActive]}>
              {m.toggle}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <MealSlot
        key={key}
        defaultExpanded
        slot={mode.slot}
        contextLabel={mode.label}
        slotData={slotDat}
        selected={selections[key]}
        ratings={ratings}
        onSelect={(opt) => onSelect(key, opt)}
        onUnselect={() => onUnselect(key)}
        onLoad={() => onLoad(key, mode.label)}
        onMore={() => onMore(key, mode.label)}
        onRate={onRate}
      />
    </View>
  );
}
