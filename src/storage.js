import AsyncStorage from "@react-native-async-storage/async-storage";
import { PREFS_KEY, BUDGETS_KEY } from "./constants";
import { DEFAULT_TIME_BUDGETS } from "./rules";

export async function loadPrefs() {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : { selections: {} };
  } catch { return { selections: {} }; }
}

export async function savePrefs(prefs) {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export async function loadBudgets() {
  try {
    const raw = await AsyncStorage.getItem(BUDGETS_KEY);
    return { ...DEFAULT_TIME_BUDGETS, ...(raw ? JSON.parse(raw) : {}) };
  } catch { return { ...DEFAULT_TIME_BUDGETS }; }
}

export async function saveBudgets(budgets) {
  try { await AsyncStorage.setItem(BUDGETS_KEY, JSON.stringify(budgets)); } catch { /* non-critical */ }
}
