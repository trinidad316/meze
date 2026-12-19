import { View, Text, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { styles, C } from "../styles";

export function IconButton({ name, onPress, badge, warn, label }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.iconBtn, warn && styles.iconBtnWarn]}
      accessibilityLabel={label}
      hitSlop={6}
    >
      <Ionicons name={name} size={18} color={warn ? "#cc3333" : C.textSecondary} />
      {badge > 0 && (
        <View style={styles.iconBadge}>
          <Text style={styles.iconBadgeText}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
