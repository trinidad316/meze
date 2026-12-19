import { View, Text, TouchableOpacity } from "react-native";
import { RULE_GROUPS, STAPLES } from "../rules";
import { SLOTS } from "../constants";
import { styles } from "../styles";

const STEP = 5, MIN = 5, MAX = 180;

export function RulesView({ budgets, onChangeBudget }) {
  return (
    <View>
      <View style={styles.slotCard}>
        <View style={[styles.slotHeader, { borderLeftColor: "#E8935A" }]}>
          <Text style={[styles.slotLabel, { color: "#E8935A" }]}>TIME LIMITS (HANDS-ON)</Text>
        </View>
        {SLOTS.map(slot => (
          <View key={slot.key} style={styles.budgetRow}>
            <Text style={[styles.budgetLabel, { color: slot.color }]}>{slot.label}</Text>
            <TouchableOpacity style={styles.budgetBtn} onPress={() => onChangeBudget(slot.key, Math.max(MIN, budgets[slot.key] - STEP))}>
              <Text style={styles.budgetBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.budgetValue}>{budgets[slot.key]} min</Text>
            <TouchableOpacity style={styles.budgetBtn} onPress={() => onChangeBudget(slot.key, Math.min(MAX, budgets[slot.key] + STEP))}>
              <Text style={styles.budgetBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        ))}
        <Text style={styles.budgetNote}>Applies to new suggestions on Day 1-3. Specials have no limit.</Text>
      </View>

      <View style={styles.slotCard}>
        {RULE_GROUPS.map((group, i) => (
          <View key={group.title} style={[styles.ruleGroup, i === 0 && { borderTopWidth: 0 }]}>
            <Text style={[styles.recipeLabel, { color: group.color, marginTop: 0 }]}>{group.title.toUpperCase()}</Text>
            {group.rules.map((rule, j) => <Text key={j} style={styles.ruleItem}>• {rule}</Text>)}
          </View>
        ))}
      </View>

      <View style={styles.slotCard}>
        <View style={[styles.slotHeader, { borderLeftColor: "#6B9E6B" }]}>
          <Text style={[styles.slotLabel, { color: "#6B9E6B" }]}>STAPLES</Text>
        </View>
        {STAPLES.map(staple => (
          <View key={staple.name} style={styles.ruleGroup}>
            <Text style={styles.stapleName}>{staple.name}</Text>
            <Text style={styles.stapleSlot}>{staple.slot.toUpperCase()}</Text>
            <Text style={styles.stapleNote}>{staple.note}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
