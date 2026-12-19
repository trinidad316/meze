import { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SLOTS } from "../constants";
import { styles, C } from "../styles";
import { RecipeView } from "./RecipeView";
import { MealJournal } from "./MealJournal";

function StarRating({ name, rating, onRate }) {
  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map(n => (
        <TouchableOpacity key={n} onPress={() => onRate(name, n)} hitSlop={6}>
          <Text style={[styles.star, rating >= n && styles.starFilled]}>★</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

export function MealSlot({
  slot, slotData, selected, ratings, onSelect, onUnselect, onRate, onLoad, onMore,
  contextLabel, defaultExpanded = false, budgetMinutes, meta: metaOverride,
}) {
  const meta    = metaOverride || SLOTS.find(s => s.key === slot);
  const [open, setOpen] = useState(defaultExpanded);
  const options = slotData?.options || [];
  const loading = slotData?.loading || false;
  const error   = slotData?.error;
  // A saved pick survives restarts but its option list doesn't, so always show it.
  const shown   = selected && !options.some(o => o.id === selected.id) ? [selected, ...options] : options;
  const hasOpts = shown.length > 0;

  function toggle() {
    if (!open && !hasOpts && !loading) onLoad();
    setOpen(o => !o);
  }

  const summary = selected ? selected.name
    : loading ? "Finding options…"
    : options.length ? `${options.length} options`
    : "+ Add";

  return (
    <View style={styles.slotCard}>
      <TouchableOpacity style={[styles.slotRow, { borderLeftColor: meta.color }]} onPress={toggle} activeOpacity={0.7}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.slotLabel, { color: meta.color }]}>{meta.label.toUpperCase()}</Text>
          <Text style={[styles.slotSummary, !selected && styles.slotSummaryEmpty]} numberOfLines={1}>
            {selected && <Text style={styles.slotCheck}>✓ </Text>}{summary}
          </Text>
        </View>
        {selected && (
          <TouchableOpacity onPress={onUnselect} hitSlop={8}>
            <Text style={styles.clearBtn}>✕ clear</Text>
          </TouchableOpacity>
        )}
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={C.textMuted} />
      </TouchableOpacity>

      {open && (
        <View>
          {error && <Text style={styles.recipeError}>{error}</Text>}

          {!hasOpts && !loading && (
            <TouchableOpacity style={styles.suggestBtn} onPress={onLoad}>
              <Text style={[styles.suggestBtnText, { color: meta.color }]}>+ Get suggestions</Text>
            </TouchableOpacity>
          )}

          {loading && !hasOpts && (
            <View style={styles.slotLoading}>
              <ActivityIndicator size="small" color={meta.color} />
            </View>
          )}

          {shown.map(opt => {
            const isSelected = selected?.id === opt.id;
            return (
              <View key={opt.id}>
                <TouchableOpacity
                  style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                  onPress={() => isSelected ? onUnselect() : onSelect(opt)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.checkbox, isSelected && styles.checkboxChecked]}>
                    {isSelected && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <View style={styles.optionText}>
                    <Text style={[styles.optionName, isSelected && styles.optionNameSelected]}>{opt.name}</Text>
                    <Text style={styles.optionDesc}>{opt.description}</Text>
                    {opt.active_minutes ? (
                      <Text style={[styles.optionTime, budgetMinutes && opt.active_minutes > budgetMinutes && styles.optionTimeOver]}>
                        ⏱ {opt.active_minutes} min{budgetMinutes && opt.active_minutes > budgetMinutes ? ` (over ${budgetMinutes})` : ""}
                      </Text>
                    ) : null}
                    {opt.keeps ? <Text style={styles.optionTime}>🧊 keeps {opt.keeps}</Text> : null}
                    <StarRating name={opt.name} rating={ratings?.[opt.name]} onRate={onRate} />
                  </View>
                </TouchableOpacity>
                {isSelected && <RecipeView mealName={opt.name} slotLabel={contextLabel || meta.label} />}
                {isSelected && <MealJournal mealName={opt.name} />}
              </View>
            );
          })}

          {hasOpts && (
            <TouchableOpacity style={styles.moreBtn} onPress={onMore} disabled={loading}>
              {loading
                ? <ActivityIndicator size="small" color={meta.color} />
                : <Text style={[styles.moreBtnText, { color: meta.color }]}>+ More options</Text>
              }
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}
