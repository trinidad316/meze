import { useState, useEffect, useMemo } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { fetchShoppingList, cartSignature, loadCart, saveCart } from "../api";
import { styles } from "../styles";

const SHOP_CATEGORIES = [
  { key: "produce", label: "PRODUCE", color: "#4a7a4a" },
  { key: "protein", label: "PROTEIN", color: "#8a5a3a" },
  { key: "dairy",   label: "DAIRY",   color: "#4a6a8a" },
  { key: "pantry",  label: "PANTRY",  color: "#6a5a3a" },
];

const itemKey = (cat, item) => `${cat}:${item}`;

export function ShoppingList({ selections }) {
  const [cart,     setCart]     = useState(null); // { signature, list, checked }
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => { loadCart().then(setCart); }, []);

  const signature = useMemo(() => cartSignature(selections), [selections]);
  const count     = Object.values(selections).filter(Boolean).length;
  if (count === 0) return null;

  const stale = !!cart && cart.signature !== signature;
  const items = cart ? SHOP_CATEGORIES.flatMap(c => (cart.list[c.key] || []).map(i => itemKey(c.key, i.item))) : [];
  const remaining = items.filter(k => !cart.checked[k]).length;

  async function build() {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchShoppingList(selections);
      // keep check marks for items that survive the rebuild
      const kept = {};
      SHOP_CATEGORIES.forEach(c => (list[c.key] || []).forEach(i => {
        const k = itemKey(c.key, i.item);
        if (cart?.checked[k]) kept[k] = true;
      }));
      const next = { signature, list, checked: kept };
      setCart(next);
      saveCart(next);
    } catch (e) {
      setError(e.message || "Couldn't build list.");
    } finally {
      setLoading(false);
    }
  }

  function toggle(key) {
    const checked = { ...cart.checked };
    if (checked[key]) delete checked[key]; else checked[key] = true;
    const next = { ...cart, checked };
    setCart(next);
    saveCart(next);
  }

  const badge = loading ? "building…" : !cart ? `${count} meal${count > 1 ? "s" : ""}` : `${remaining} to buy`;

  return (
    <View style={styles.shoppingCard}>
      <TouchableOpacity onPress={() => setExpanded(e => !e)} style={styles.cartHeader}>
        <Text style={styles.cartTitle}>Shopping List</Text>
        <Text style={styles.cartBadge}>{badge}</Text>
        <Text style={styles.cartChevron}>{expanded ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.cartBody}>
          {loading && <ActivityIndicator size="small" color="#4a7a4a" style={{ marginVertical: 12 }} />}

          {!loading && error && <Text style={styles.shoppingError}>{error}</Text>}

          {!loading && (!cart || error) && (
            <TouchableOpacity style={styles.cartAction} onPress={build}>
              <Text style={styles.cartActionText}>{error ? "Try again" : "Build shopping list"}</Text>
            </TouchableOpacity>
          )}

          {!loading && cart && (
            <>
              <View style={styles.cartNotice}>
                <Text style={styles.cartNoticeText}>
                  {stale ? "Your meals changed since this list was built." : "Built from your selected meals and cached recipes."}
                </Text>
                <TouchableOpacity style={styles.cartAction} onPress={build}>
                  <Text style={styles.cartActionText}>{stale ? "Rebuild" : "Refresh"}</Text>
                </TouchableOpacity>
              </View>

              {items.length === 0 && <Text style={styles.shopItem}>Nothing to buy.</Text>}

              {SHOP_CATEGORIES.filter(c => cart.list[c.key]?.length).map(cat => (
                <View key={cat.key} style={styles.shopCat}>
                  <Text style={[styles.shopCatLabel, { color: cat.color }]}>{cat.label}</Text>
                  {cart.list[cat.key].map((entry, i) => {
                    const key  = itemKey(cat.key, entry.item);
                    const done = !!cart.checked[key];
                    return (
                      <TouchableOpacity key={i} style={styles.cartRow} onPress={() => toggle(key)} activeOpacity={0.7}>
                        <View style={[styles.cartBox, done && styles.cartBoxOn]}>
                          {done && <Text style={styles.checkmark}>✓</Text>}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cartItem, done && styles.cartItemDone]}>{entry.item}</Text>
                          {entry.for?.length > 0 && <Text style={styles.cartFor}>for {entry.for.join(", ")}</Text>}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </>
          )}
        </View>
      )}
    </View>
  );
}
