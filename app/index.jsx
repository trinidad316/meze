import { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SLOTS, DAYS } from "../src/constants";
import { loadPrefs, savePrefs } from "../src/storage";
import { fetchOptions, fetchRatings, logMealSelection, rateMeal } from "../src/api";
import { MealSlot } from "../src/components/MealSlot";
import { ShoppingList } from "../src/components/ShoppingList";
import { RulesView } from "../src/components/RulesView";
import { SundaySlots } from "../src/components/SundaySlots";
import { styles } from "../src/styles";

const TABS = [...DAYS, "Rules"];
const EMPTY_SLOT = { options: [], loading: false, error: null };

export default function MealPlanner() {
  const [activeDay, setActiveDay] = useState(0);
  const [prefs,     setPrefs]     = useState({ selections: {} });
  // Option lists keyed like selections: "day0_breakfast", "sunday_extended", ...
  const [slotState, setSlotState] = useState({});
  const [ratings,   setRatings]   = useState({}); // { [mealName]: 1-5 }

  useEffect(() => {
    Promise.all([loadPrefs(), fetchRatings()]).then(([saved, dbRatings]) => {
      setPrefs({ selections: saved.selections || {} });
      setRatings(dbRatings);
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
      const planned = Object.entries(prefs.selections)
        .filter(([k, o]) => o && k !== key)
        .map(([, o]) => ({ name: o.name, key_ingredients: o.key_ingredients }));
      const opts = await fetchOptions(ratings, label, dayLabel, exclude, planned);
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
    setRatings(({ [name]: _old, ...rest }) => (next ? { ...rest, [name]: next } : rest));
    rateMeal(name, next);
  }

  async function handleReset() {
    setSlotState({});
    await updatePrefs({ ...prefs, selections: {} });
  }

  const isRules  = activeDay === TABS.length - 1;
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
          {TABS.map((label, i) => (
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

        {!isRules && <ShoppingList selections={prefs.selections} />}

        {isRules ? (
          <RulesView />
        ) : isSunday ? (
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
