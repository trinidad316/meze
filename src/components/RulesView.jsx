import { View, Text } from "react-native";
import { RULE_GROUPS, STAPLES } from "../rules";
import { styles } from "../styles";

export function RulesView() {
  return (
    <View>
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
