import AsyncStorage from "@react-native-async-storage/async-storage";
import { PREFS_KEY } from "./constants";

export async function loadPrefs() {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : { selections: {} };
  } catch { return { selections: {} }; }
}

export async function savePrefs(prefs) {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}
