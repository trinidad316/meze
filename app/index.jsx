import { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SLOTS, DAYS } from "../src/constants";
import { loadPrefs, savePrefs } from "../src/storage";
import { fetchOptions, fetchMealHistory, logMealSelection, rateMeal } from "../src/api";
import { MealSlot } from "../src/components/MealSlot";
import { ShoppingList } from "../src/components/ShoppingList";
import { SundaySlots } from "../src/components/SundaySlots";
import { styles } from "../src/styles";

const EMPTY_SLOT = { options: [], loading: false, error: null };

// Moves a meal between the rating lists used to personalize prompts.
function applyRating(prefs, name, stars) {
  const without = (list) => (list || []).filter(n => n !== name);
  const next = { ...prefs, favorites: without(prefs.favorites), liked: without(prefs.liked), disliked: without(prefs.disliked) };
  if (stars === 5) next.favorites.push(name);
  else if (stars === 4) next.liked.push(name);
  else if (stars >= 1 && stars <= 2) next.disliked.push(name);
  return next;
}

export default function MealPlanner() {
  const [activeDay, setActiveDay] = useState(0);
  const [prefs,     setPrefs]     = useState({ selections: {}, favorites: [], liked: [], disliked: [] });
  // Option lists keyed like selections: "day0_breakfast", "sunday_extended", ...
  const [slotState, setSlotState] = useState({});
  const [ratings,   setRatings]   = useState({}); // { [mealName]: 1-5 }

  useEffect(() => {
    Promise.all([loadPrefs(), fetchMealHistory()]).then(([saved, db]) => {
      setPrefs({ ...saved, favorites: db.favorites, liked: db.liked, disliked: db.disliked });
      setRatings(db.ratings || {});
    });
  }, []);

  const getSlot = (key) => slotState[key] || EMPTY_SLOT;

  function patchSlot(key, update) {
    setSlotState(prev => ({ ...prev, [key]: update(prev[key] || EMPTY_SLOT) }));
  }

  async function updatePrefs(updated) {
    setPrefs(updated);
    await savePrefs(updated);
  }

  // ── Slot actions (days and Sunday share one path) ──

  async function handleLoad(key, label, dayLabel, more = false) {
    patchSlot(key, s => ({ ...s, loading: true, error: null }));
    try {
      const exclude = more ? getSlot(key).options.map(o => o.name) : [];
      const opts = await fetchOptions(prefs, label, dayLabel, exclude);
      patchSlot(key, s => ({ options: [...s.options, ...opts], loading: false, error: null }));
    } catch (e) {
      patchSlot(key, s => ({ ...s, loading: false, error: e.message }));
    }
  }

  async function handleSelect(key, opt, dayLabel, slotName = key) {
    await updatePrefs({ ...prefs, selections: { ...prefs.selections, [key]: opt } });
    logMealSelection(opt, slotName, dayLabel);
  }

  async function handleUnselect(key) {
    const { [key]: _removed, ...selections } = prefs.selections;
    await updatePrefs({ ...prefs, selections });
  }

  async function handleRate(name, stars) {
    const next = ratings[name] === stars ? 0 : stars; // tapping the same star clears it
    setRatings(r => ({ ...r, [name]: next || undefined }));
    rateMeal(name, next);
    await updatePrefs(applyRating(prefs, name, next));
  }

  async function handleReset() {
    setSlotState({});
    await updatePrefs({ ...prefs, selections: {} });
  }

  const isSunday = activeDay === 3;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>

        <View style={styles.header}>
          <Text style={styles.headerTitle}>Meze</Text>
          <Text style={styles.headerSub}>Meal Planner</Text>
          {Object.keys(prefs.selections).length > 0 && (
            <TouchableOpacity onPress={handleReset} style={styles.resetBtn}>
              <Text style={styles.resetBtnText}>Reset Week</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.tabs}>
          {DAYS.map((label, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.tab, activeDay === i && styles.tabActive]}
              onPress={() => setActiveDay(i)}
            >
              <Text style={[styles.tabText, activeDay === i && styles.tabTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ShoppingList selections={prefs.selections} />

        {isSunday ? (
          <SundaySlots
            slotState={slotState}
            selections={prefs.selections}
            ratings={ratings}
            onSelect={(key, opt) => handleSelect(key, opt, "Sunday")}
            onUnselect={handleUnselect}
            onLoad={(key, label) => handleLoad(key, label, "Sunday")}
            onMore={(key, label) => handleLoad(key, label, "Sunday", true)}
            onRate={handleRate}
          />
        ) : (
          SLOTS.map(slot => {
            const key = `day${activeDay}_${slot.key}`;
            return (
              <MealSlot
                key={slot.key}
                slot={slot.key}
                slotData={getSlot(key)}
                selected={prefs.selections[key]}
                ratings={ratings}
                onSelect={(opt) => handleSelect(key, opt, DAYS[activeDay], slot.key)}
                onUnselect={() => handleUnselect(key)}
                onRate={handleRate}
                onLoad={() => handleLoad(key, slot.label, DAYS[activeDay])}
                onMore={() => handleLoad(key, slot.label, DAYS[activeDay], true)}
              />
            );
          })
        )}

      </ScrollView>
    </SafeAreaView>
  );
}
