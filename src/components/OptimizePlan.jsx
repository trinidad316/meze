import { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { optimizePlan } from "../api";
import { planLabel, applyChanges, dayOf } from "../plan";
import { styles } from "../styles";

export function OptimizePlan({ selections, budgets, onApply }) {
  const [result,  setResult]  = useState(null); // { summary, changes, forSelections }
  const [skipped, setSkipped] = useState({});   // { [key]: true } swaps the user turned off
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  const [showWhy, setShowWhy] = useState(false);

  async function run() {
    setLoading(true);
    setError(null);
    setSkipped({});
    setShowWhy(false);
    try {
      setResult({ ...(await optimizePlan(selections, budgets)), forSelections: selections });
    } catch (e) {
      setError(e.message || "Couldn't optimize the plan.");
    } finally {
      setLoading(false);
    }
  }

  // The result is only valid for the plan it was computed from.
  const stale    = result && result.forSelections !== selections;
  const accepted = result ? result.changes.filter(c => !skipped[c.key]) : [];
  const final    = result ? applyChanges(selections, accepted) : selections;

  const finalByDay = Object.entries(final).filter(([, m]) => m).reduce((acc, [key, meal]) => {
    (acc[dayOf(key)] ||= []).push([key, meal]);
    return acc;
  }, {});

  return (
    <View>
      {!result && !loading && (
        <>
          <Text style={styles.shopItem}>
            Looks at everything you've picked and suggests swaps that cut the number of different fresh ingredients
            and fix any once-a-day clashes.
          </Text>
          <View style={{ height: 12 }} />
        </>
      )}

      {loading && <ActivityIndicator size="small" color="#4a7a4a" style={{ marginVertical: 16 }} />}
      {error && <Text style={styles.shoppingError}>{error}</Text>}

      {!loading && (!result || stale || error) && (
        <TouchableOpacity style={styles.cartAction} onPress={run}>
          <Text style={styles.cartActionText}>{result ? "Re-check my plan" : "Find improvements"}</Text>
        </TouchableOpacity>
      )}

      {!loading && result && !stale && (
        <>
          {result.summary ? <Text style={styles.shopItem}>{result.summary}</Text> : null}

          {result.reasoning.length > 0 && (
            <>
              <TouchableOpacity onPress={() => setShowWhy(w => !w)} style={{ marginTop: 6 }}>
                <Text style={styles.cartActionText}>{showWhy ? "▲ Hide reasoning" : "▼ Show reasoning"}</Text>
              </TouchableOpacity>
              {showWhy && result.reasoning.map((r, i) => <Text key={i} style={styles.cartFor}>• {r}</Text>)}
            </>
          )}

          {result.changes.length === 0 && <Text style={[styles.shopItem, { marginTop: 12 }]}>Your plan is already tight. No swaps needed.</Text>}

          {result.changes.length > 0 && (
            <View style={styles.shopCat}>
              <Text style={[styles.shopCatLabel, { color: "#4a7a4a" }]}>SUGGESTED SWAPS (TAP TO SKIP)</Text>
              {result.changes.map(c => {
                const on = !skipped[c.key];
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={styles.cartRow}
                    onPress={() => setSkipped(s => ({ ...s, [c.key]: on }))}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.cartBox, on && styles.cartBoxOn]}>
                      {on && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cartItem, !on && styles.cartItemDone]}>
                        {planLabel(c.key)}: {c.from.name} → {c.to.name}
                      </Text>
                      {c.reason ? <Text style={styles.cartFor}>{c.reason}</Text> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={styles.shopCat}>
            <Text style={[styles.shopCatLabel, { color: "#6a5a3a" }]}>FINAL PLAN</Text>
            {Object.entries(finalByDay).map(([day, meals]) => (
              <View key={day} style={{ marginBottom: 6 }}>
                {meals.map(([key, meal]) => (
                  <Text key={key} style={styles.shopItem}>
                    • {planLabel(key)}: {meal.name}{accepted.some(c => c.key === key) ? "  (new)" : ""}
                  </Text>
                ))}
              </View>
            ))}
          </View>

          {accepted.length > 0 && (
            <TouchableOpacity style={[styles.cartAction, { marginTop: 12 }]} onPress={() => onApply(final)}>
              <Text style={styles.cartActionText}>Apply {accepted.length} swap{accepted.length > 1 ? "s" : ""} & update cart</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}
