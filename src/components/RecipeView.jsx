import { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { fetchRecipe } from "../api";
import { styles } from "../styles";

// Tips arrive as "Headline — detail"; bold the headline when there is one.
function ChefTip({ n, tip }) {
  const [head, ...rest] = tip.split(/\s+[—–]\s+/);
  const detail = rest.join(" — ");
  return (
    <View style={styles.tipRow}>
      <View style={styles.tipNum}><Text style={styles.tipNumText}>{n}</Text></View>
      <Text style={styles.tipText}>
        {detail ? <Text style={styles.tipHead}>{head}. </Text> : null}
        {detail || head}
      </Text>
    </View>
  );
}

export function RecipeView({ mealName, slotLabel }) {
  const [recipe,   setRecipe]   = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [expanded, setExpanded] = useState(false);

  async function load(refresh = false) {
    if (recipe && !recipe.error && !refresh) { setExpanded(e => !e); return; }
    setLoading(true);
    setExpanded(true);
    try {
      setRecipe(await fetchRecipe(mealName, slotLabel, { refresh }));
    } catch (e) {
      setRecipe({ error: e.message || "Couldn't load recipe." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.recipeWrap}>
      <TouchableOpacity onPress={() => load()} style={styles.recipeBtn}>
        {loading
          ? <ActivityIndicator size="small" color="#7B9EA6" />
          : <Text style={styles.recipeBtnText}>{expanded ? "▲ Hide recipe" : "▼ Get recipe"}</Text>
        }
      </TouchableOpacity>

      {expanded && recipe && !recipe.error && (
        <View style={styles.recipeBody}>
          <Text style={styles.recipeMeta}>⏱ {recipe.prep_time}  ·  🍳 {recipe.appliance}</Text>

          <Text style={styles.recipeLabel}>INGREDIENTS</Text>
          {recipe.ingredients?.map((x, i) => <Text key={i} style={styles.recipeItem}>• {x}</Text>)}

          <Text style={styles.recipeLabel}>INSTRUCTIONS</Text>
          {recipe.instructions?.map((x, i) => <Text key={i} style={styles.recipeItem}>{i + 1}. {x}</Text>)}

          {recipe.chef_tips?.length > 0 && <>
            <Text style={styles.recipeLabel}>CHEF TIPS</Text>
            {recipe.chef_tips.map((tip, i) => <ChefTip key={i} n={i + 1} tip={tip} />)}
          </>}

          {recipe.lesson && (
            <View style={styles.lessonBox}>
              <Text style={styles.recipeLabel}>COOKING LESSON</Text>
              <Text style={styles.recipeItem}>{recipe.lesson}</Text>
            </View>
          )}

          {recipe.fun_fact && (
            <View style={styles.funBox}>
              <Text style={styles.recipeLabel}>FUN FACT</Text>
              <Text style={styles.recipeItem}>{recipe.fun_fact}</Text>
            </View>
          )}

          <TouchableOpacity onPress={() => load(true)} disabled={loading}>
            <Text style={styles.recipeLabel}>↻ NEW RECIPE</Text>
          </TouchableOpacity>
        </View>
      )}

      {expanded && recipe?.error && <Text style={styles.recipeError}>{recipe.error}</Text>}
    </View>
  );
}
