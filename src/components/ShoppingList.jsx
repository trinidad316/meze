import { useState, useEffect, useMemo, useRef } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { fetchShoppingList, cartSignature, loadCart, saveCart } from "../api";
import { styles } from "../styles";
import { Sheet } from "./Sheet";

const SHOP_CATEGORIES = [
  { key: "produce", label: "PRODUCE", color: "#4a7a4a" },
  { key: "protein", label: "PROTEIN", color: "#8a5a3a" },
  { key: "dairy",   label: "DAIRY",   color: "#4a6a8a" },
  { key: "pantry",  label: "PANTRY",  color: "#6a5a3a" },
];

const itemKey = (cat, item) => `${cat}:${item}`;

/** The cart popup. Mounted all the time so the saved cart loads once; `visible` opens it. */
export function ShoppingList({ selections, visible, onClose, buildToken }) {
  const [cart,    setCart]    = useState(null); // { signature, list, checked }
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  useEffect(() => { loadCart().then(setCart); }, []);

  // A changed token means "rebuild now" (e.g. after the plan optimizer applied swaps).
  const lastToken = useRef(buildToken);
  useEffect(() => {
    if (buildToken === lastToken.current) return;
    lastToken.current = buildToken;
    build();
  }, [buildToken]); // eslint-disable-line react-hooks/exhaustive-deps

  const signature = useMemo(() => cartSignature(selections), [selections]);
  const count     = Object.values(selections).filter(Boolean).length;
  const stale     = !!cart && cart.signature !== signature;
  const items     = cart ? SHOP_CATEGORIES.flatMap(c => (cart.list[c.key] || []).map(i => itemKey(c.key, i.item))) : [];
  const remaining = cart ? items.filter(k => !cart.checked[k]).length : 0;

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

  const subtitle = cart ? `${remaining} to buy` : `${count} meal${count === 1 ? "" : "s"}`;

  return (
    <Sheet visible={visible} onClose={onClose} title="Shopping List" subtitle={subtitle}>
      {count === 0 && <Text style={styles.shopItem}>Pick some meals first, then build your list.</Text>}

      {count > 0 && loading && <ActivityIndicator size="small" color="#4a7a4a" style={{ marginVertical: 12 }} />}

      {count > 0 && !loading && error && <Text style={styles.shoppingError}>{error}</Text>}

      {count > 0 && !loading && (!cart || error) && (
        <TouchableOpacity style={styles.cartAction} onPress={build}>
          <Text style={styles.cartActionText}>{error ? "Try again" : "Build shopping list"}</Text>
        </TouchableOpacity>
      )}

      {!loading && cart && (
        <>
          {count > 0 && (
            <View style={styles.cartNotice}>
              <Text style={styles.cartNoticeText}>
                {stale ? "Your meals changed since this list was built." : "Built from your selected meals and cached recipes."}
              </Text>
              <TouchableOpacity style={styles.cartAction} onPress={build}>
                <Text style={styles.cartActionText}>{stale ? "Rebuild" : "Refresh"}</Text>
              </TouchableOpacity>
            </View>
          )}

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
    </Sheet>
  );
}
