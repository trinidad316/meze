import { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity } from "react-native";
import { fetchJournal, updateJournal } from "../api";
import { styles } from "../styles";

// SQLite timestamps are UTC without a zone marker
const formatDate = (ts) => new Date(`${ts.replace(" ", "T")}Z`).toLocaleDateString();

export function MealJournal({ mealName }) {
  const [journal, setJournal] = useState({ note: "", cooked: 0, last_cooked: null });
  const [note,    setNote]    = useState("");
  const [saved,   setSaved]   = useState(false);

  useEffect(() => {
    let live = true;
    fetchJournal(mealName).then(j => {
      if (!live) return;
      setJournal(j);
      setNote(j.note);
    });
    return () => { live = false; };
  }, [mealName]);

  async function cook(delta) {
    const j = await updateJournal(mealName, { cookedDelta: delta });
    if (j) setJournal(j);
  }

  async function saveNote() {
    if (note === journal.note) return;
    const j = await updateJournal(mealName, { note });
    if (!j) return;
    setJournal(j);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  const { cooked, last_cooked } = journal;

  return (
    <View style={styles.journalWrap}>
      <View style={styles.journalRow}>
        <Text style={styles.journalCount}>
          {cooked === 0 ? "Not cooked yet" : `Cooked ${cooked}×`}
          {last_cooked ? `  ·  last ${formatDate(last_cooked)}` : ""}
        </Text>
        {cooked > 0 && (
          <TouchableOpacity style={styles.journalBtn} onPress={() => cook(-1)}>
            <Text style={styles.journalBtnText}>−</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.journalBtn} onPress={() => cook(1)}>
          <Text style={styles.journalBtnText}>+ Cooked it</Text>
        </TouchableOpacity>
      </View>

      <TextInput
        style={styles.journalInput}
        multiline
        value={note}
        onChangeText={setNote}
        onBlur={saveNote}
        placeholder="Notes: what to change next time"
        placeholderTextColor="#aaa099"
      />
      {saved && <Text style={styles.journalSaved}>Saved</Text>}
    </View>
  );
}
