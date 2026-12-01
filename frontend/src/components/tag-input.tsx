import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, radius, space, ThemeColors } from "../theme";
import { useTheme, useThemedStyles } from "../theme-context";
import { TextField } from "./text-field";

type TagInputProps = {
  label: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  // Quick picks shown under the box. Tap one to add it.
  suggestions?: string[];
};

const MAX_LENGTH = 40;

// A list of short tags, like skills. Type one and press enter (or Add) to
// add it. Tap the x on a tag to remove it.
export function TagInput({ label, tags, onChange, placeholder, suggestions = [] }: TagInputProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [draft, setDraft] = useState("");

  const has = (tag: string) => tags.some((t) => t.toLowerCase() === tag.toLowerCase());

  const add = (raw: string) => {
    const tag = raw.trim().replace(/\s+/g, " ");
    if (tag && !has(tag)) onChange([...tags, tag]);
    setDraft("");
  };

  const remove = (tag: string) => onChange(tags.filter((t) => t !== tag));
  const unused = suggestions.filter((s) => !has(s));

  return (
    <View style={styles.wrap}>
      <View style={styles.inputRow}>
        <View style={styles.flex}>
          <TextField
            label={label}
            placeholder={placeholder}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => add(draft)}
            submitBehavior="submit"
            returnKeyType="done"
            maxLength={MAX_LENGTH}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add ${draft.trim() || label}`}
          onPress={() => add(draft)}
          disabled={!draft.trim()}
          style={({ pressed }) => [styles.addButton, !draft.trim() && styles.addDisabled, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={22} color={draft.trim() ? colors.onPrimary : colors.textDisabled} />
        </Pressable>
      </View>

      {tags.length > 0 ? (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <Pressable
              key={tag}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${tag}`}
              onPress={() => remove(tag)}
              hitSlop={4}
              style={({ pressed }) => [styles.tag, pressed && styles.pressed]}
            >
              <Text style={styles.tagLabel}>{tag}</Text>
              <Ionicons name="close" size={16} color={colors.background} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {unused.length > 0 ? (
        <View style={styles.tags}>
          {unused.map((s) => (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityLabel={`Add ${s}`}
              onPress={() => add(s)}
              style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
            >
              <Ionicons name="add" size={14} color={colors.textMuted} />
              <Text style={styles.suggestionLabel}>{s}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: space.sm },
    flex: { flex: 1 },
    pressed: { opacity: 0.8 },

    inputRow: { flexDirection: "row", alignItems: "flex-end", gap: space.sm },
    addButton: {
      width: 48,
      height: 48,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    addDisabled: { backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border },

    tags: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    tag: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 34,
      paddingLeft: 14,
      paddingRight: 10,
      borderRadius: radius.pill,
      backgroundColor: c.text,
    },
    tagLabel: { fontFamily: fonts.medium, fontSize: 14, color: c.background },

    suggestion: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      minHeight: 32,
      paddingHorizontal: 12,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.borderStrong,
    },
    suggestionLabel: { fontFamily: fonts.medium, fontSize: 13, color: c.textMuted },
  });
