import { useState, useEffect } from "react";
import { View, Text, Image, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SLOTS, DAYS } from "../src/constants";
import { loadPrefs, savePrefs, loadBudgets, saveBudgets, loadOptions, saveOptions } from "../src/storage";
import { DEFAULT_TIME_BUDGETS } from "../src/rules";
import { fetchOptions, fetchRatings, logMealSelection, rateMeal, clearCart } from "../src/api";
import { MealSlot } from "../src/components/MealSlot";
import { ShoppingList } from "../src/components/ShoppingList";
import { IconButton } from "../src/components/IconButton";
import { RulesView } from "../src/components/RulesView";
import { Sheet } from "../src/components/Sheet";
import { OptimizePlan } from "../src/components/OptimizePlan";
import { SpecialsSlots } from "../src/components/SpecialsSlots";
import { styles } from "../src/styles";

const EMPTY_SLOT = { options: [], loading: false, error: null };

export default function MealPlanner() {
  const [activeDay, setActiveDay] = useState(0);
  const [prefs,     setPrefs]     = useState({ selections: {} });
  // Option lists keyed like selections: "day0_breakfast", "special_dinner", ...
  const [slotState, setSlotState] = useState({});
  const [optionsLoaded, setOptionsLoaded] = useState(false);
  const [ratings,   setRatings]   = useState({}); // { [mealName]: 1-5 }
  const [budgets,   setBudgets]   = useState(DEFAULT_TIME_BUDGETS); // max minutes per slot
  const [cartOpen,  setCartOpen]  = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [optimizeOpen, setOptimizeOpen] = useState(false);
  const [buildToken, setBuildToken] = useState(0);   // bump to rebuild the cart
  const [cartKey,   setCartKey]   = useState(0);     // bump to remount the cart after a reset
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    Promise.all([loadPrefs(), fetchRatings()]).then(([saved, dbRatings]) => {
      // drop picks from the old Sunday tab, which no longer exists
      const selections = Object.fromEntries(Object.entries(saved.selections || {}).filter(([k]) => !k.startsWith("sunday_")));
      setPrefs({ selections });
      setRatings(dbRatings);
    });
  }, []);

  useEffect(() => { loadBudgets().then(setBudgets); }, []);

  // Keep suggestions between sessions (the load finishes before we start saving, so it can't overwrite them with empty).
  useEffect(() => {
    loadOptions().then(saved => { setSlotState(prev => ({ ...saved, ...prev })); setOptionsLoaded(true); });
  }, []);
  useEffect(() => { if (optionsLoaded) saveOptions(slotState); }, [slotState, optionsLoaded]);

  function handleBudget(slotKey, minutes) {
    const next = { ...budgets, [slotKey]: minutes };
    setBudgets(next);
    saveBudgets(next);
  }

  const getSlot = (key) => slotState[key] || EMPTY_SLOT;

  function patchSlot(key, update) {
    setSlotState(prev => ({ ...prev, [key]: update(prev[key] || EMPTY_SLOT) }));
  }

  async function updatePrefs(updated) {
    setPrefs(updated);
    await savePrefs(updated);
  }

  // ── Slot actions (days and Specials share one path) ──

  async function handleLoad(key, label, dayLabel, more = false) {
    patchSlot(key, s => ({ ...s, loading: true, error: null }));
    try {
      const exclude = more ? getSlot(key).options.map(o => o.name) : [];
      const dayPrefix = key.slice(0, key.indexOf("_") + 1); // "day0_" or "special_"
      const planned = Object.entries(prefs.selections)
        .filter(([k, o]) => o && k !== key)
        .map(([k, o]) => ({ name: o.name, key_ingredients: o.key_ingredients, today: k.startsWith(dayPrefix) }));
      const budget = key.startsWith("day") ? budgets[key.split("_")[1]] : null; // Specials have no limit
      const opts = await fetchOptions(ratings, label, dayLabel, { exclude, planned, budget });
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

  // Applies optimizer swaps, then opens the cart and rebuilds it.
  async function handleOptimizeApply(selections) {
    setOptimizeOpen(false);
    const saving = updatePrefs({ ...prefs, selections });
    setCartOpen(true);
    setBuildToken(t => t + 1);
    await saving;
  }

  // First tap arms the reset (icon turns red); a second tap within 3s confirms.
  async function handleReset() {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    setConfirmReset(false);
    setSlotState({});
    await Promise.all([updatePrefs({ ...prefs, selections: {} }), clearCart()]);
    setCartKey(k => k + 1);
  }

  const mealCount = Object.values(prefs.selections).filter(Boolean).length;
  const isSpecials = activeDay === 3;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>

        <View style={styles.header}>
          <View style={styles.brand}>
            <Image source={require("../assets/fish_icon.png")} style={styles.brandLogo} resizeMode="contain" />
            <View>
              <Text style={styles.headerTitle}>Meze</Text>
              <Text style={styles.headerSub}>Meal Planner</Text>
            </View>
          </View>
          <View style={styles.headerIcons}>
            {mealCount > 0 && (
              <IconButton
                name={confirmReset ? "alert-circle-outline" : "refresh-outline"}
                label="Reset week"
                warn={confirmReset}
                onPress={handleReset}
              />
            )}
            {mealCount >= 2 && (
              <IconButton name="sparkles-outline" label="Optimize plan" onPress={() => setOptimizeOpen(true)} />
            )}
            <IconButton name="settings-outline" label="Rules" onPress={() => setRulesOpen(true)} />
            <IconButton name="cart-outline" label="Shopping list" badge={mealCount} onPress={() => setCartOpen(true)} />
          </View>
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


        {isSpecials ? (
          <SpecialsSlots
            slotState={slotState}
            selections={prefs.selections}
            ratings={ratings}
            onSelect={(key, opt) => handleSelect(key, opt, "Specials")}
            onUnselect={handleUnselect}
            onLoad={(key, label) => handleLoad(key, label, "the weekend")}
            onMore={(key, label) => handleLoad(key, label, "the weekend", true)}
            onRate={handleRate}
          />
        ) : (
          SLOTS.map(slot => {
            const key = `day${activeDay}_${slot.key}`;
            return (
              <MealSlot
                key={`${activeDay}_${slot.key}`}
                slot={slot.key}
                slotData={getSlot(key)}
                budgetMinutes={budgets[slot.key]}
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

      <ShoppingList key={cartKey} selections={prefs.selections} visible={cartOpen} onClose={() => setCartOpen(false)} buildToken={buildToken} />

      <Sheet visible={optimizeOpen} onClose={() => setOptimizeOpen(false)} title="Optimize plan">
        <OptimizePlan selections={prefs.selections} budgets={budgets} onApply={handleOptimizeApply} />
      </Sheet>

      <Sheet visible={rulesOpen} onClose={() => setRulesOpen(false)} title="Rules & Staples">
        <RulesView budgets={budgets} onChangeBudget={handleBudget} />
      </Sheet>
    </SafeAreaView>
  );
}
